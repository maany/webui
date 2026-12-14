import fs from 'fs';
import path from 'path';
import { NextRequest } from 'next/server';

// jsdom doesn't ship Response.json, which NextResponse.json relies on.
if (typeof (global.Response as { json?: unknown }).json !== 'function') {
    (global.Response as unknown as { json: (data: unknown, init?: ResponseInit) => Response }).json = function jsonPolyfill(
        data: unknown,
        init?: ResponseInit,
    ): Response {
        return new Response(JSON.stringify(data), { ...init, headers: { 'content-type': 'application/json' } });
    };
}

import { auth } from '@/lib/infrastructure/auth/auth';

type Method = 'POST' | 'PUT' | 'DELETE';
type RouteModule = Partial<Record<Method, (request: NextRequest, ...rest: unknown[]) => Promise<Response>>>;

const RULES_CREATE = ['FEATURE_RULES_CREATE', 'FEATURE_RULES'];
const RULES_APPROVE = ['FEATURE_RULES_APPROVE', 'FEATURE_RULES'];
const DIDS_MUTATE = ['FEATURE_DIDS_MUTATE'];
const ACCOUNTS_CORE = ['FEATURE_ACCOUNTS_MANAGE_CORE', 'FEATURE_ACCOUNTS_MANAGE', 'FEATURE_ACCOUNTS'];
const ACCOUNTS_IDENTITIES = ['FEATURE_ACCOUNTS_MANAGE_IDENTITIES', 'FEATURE_ACCOUNTS_MANAGE', 'FEATURE_ACCOUNTS'];
const ACCOUNTS_ATTRIBUTES = ['FEATURE_ACCOUNTS_MANAGE_ATTRIBUTES', 'FEATURE_ACCOUNTS_MANAGE', 'FEATURE_ACCOUNTS'];
const ACCOUNTS_QUOTAS = ['FEATURE_ACCOUNTS_MANAGE_QUOTAS', 'FEATURE_ACCOUNTS_MANAGE', 'FEATURE_ACCOUNTS'];

/** Every route that writes to Rucio, with the variables that switch it off: its own flag first, then its parents. */
const WRITE_ROUTES: { name: string; method: Method; offBy: string[]; load: () => RouteModule }[] = [
    { name: 'create-rule', method: 'POST', offBy: RULES_CREATE, load: () => require('@/app/api/feature/create-rule/route') },
    { name: 'update-rule', method: 'PUT', offBy: RULES_APPROVE, load: () => require('@/app/api/feature/update-rule/route') },
    { name: 'add-did', method: 'POST', offBy: DIDS_MUTATE, load: () => require('@/app/api/feature/add-did/route') },
    { name: 'attach-dids', method: 'POST', offBy: DIDS_MUTATE, load: () => require('@/app/api/feature/attach-dids/route') },
    { name: 'set-did-status', method: 'PUT', offBy: DIDS_MUTATE, load: () => require('@/app/api/feature/set-did-status/route') },
    { name: 'create-account', method: 'POST', offBy: ACCOUNTS_CORE, load: () => require('@/app/api/feature/create-account/route') },
    { name: 'update-account', method: 'PUT', offBy: ACCOUNTS_CORE, load: () => require('@/app/api/feature/update-account/route') },
    { name: 'delete-account', method: 'DELETE', offBy: ACCOUNTS_CORE, load: () => require('@/app/api/feature/delete-account/route') },
    {
        name: 'add-account-identity',
        method: 'POST',
        offBy: ACCOUNTS_IDENTITIES,
        load: () => require('@/app/api/feature/add-account-identity/route'),
    },
    {
        name: 'delete-account-identity',
        method: 'DELETE',
        offBy: ACCOUNTS_IDENTITIES,
        load: () => require('@/app/api/feature/delete-account-identity/route'),
    },
    {
        name: 'add-account-attribute',
        method: 'POST',
        offBy: ACCOUNTS_ATTRIBUTES,
        load: () => require('@/app/api/feature/add-account-attribute/route'),
    },
    {
        name: 'update-account-attribute',
        method: 'PUT',
        offBy: ACCOUNTS_ATTRIBUTES,
        load: () => require('@/app/api/feature/update-account-attribute/route'),
    },
    {
        name: 'delete-account-attribute',
        method: 'DELETE',
        offBy: ACCOUNTS_ATTRIBUTES,
        load: () => require('@/app/api/feature/delete-account-attribute/route'),
    },
    { name: 'set-account-limit', method: 'PUT', offBy: ACCOUNTS_QUOTAS, load: () => require('@/app/api/feature/set-account-limit/route') },
    {
        name: 'delete-account-limit',
        method: 'DELETE',
        offBy: ACCOUNTS_QUOTAS,
        load: () => require('@/app/api/feature/delete-account-limit/route'),
    },
];

/** Routes with a write method that are not in WRITE_ROUTES, and why. */
const NOT_GATED = {
    // Reads quotas; POST only carries the request body.
    'list-account-rse-quotas': 'read over POST',
    // Has no feature flag yet, so a deployment cannot switch it off on the server.
    'declare-bad-replicas': 'no flag',
};

const ALL_FLAGS = Array.from(new Set(WRITE_ROUTES.flatMap(route => route.offBy)));
const FEATURE_DIR = path.join(process.cwd(), 'src/app/api/feature');
const routeSource = (name: string) => fs.readFileSync(path.join(FEATURE_DIR, name, 'route.ts'), 'utf8');
const request = (name: string, method: Method) =>
    new NextRequest(`http://localhost/api/feature/${name}?account=jdoe`, {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
    });

describe('write routes and their feature flags', () => {
    beforeEach(() => {
        (auth as unknown as jest.Mock).mockResolvedValue(null);
    });

    afterEach(() => {
        ALL_FLAGS.forEach(key => {
            delete process.env[key];
        });
    });

    it('lists every route under /api/feature that has a write method', () => {
        const withWriteMethod = fs
            .readdirSync(FEATURE_DIR)
            .filter(name => fs.existsSync(path.join(FEATURE_DIR, name, 'route.ts')))
            .filter(name => /export (const|async function) (POST|PUT|DELETE|PATCH)\b/.test(routeSource(name)));
        expect(withWriteMethod.sort()).toEqual([...WRITE_ROUTES.map(route => route.name), ...Object.keys(NOT_GATED)].sort());
    });

    it('still has no flag on declare-bad-replicas; give it one and move it to WRITE_ROUTES', () => {
        expect(routeSource('declare-bad-replicas')).not.toContain('withFeature');
    });

    describe.each(WRITE_ROUTES)('$method /api/feature/$name', ({ name, method, offBy, load }) => {
        const handler = () => {
            const route = load()[method];
            if (!route) throw new Error(`${name} has no ${method} handler`);
            return route;
        };

        it('passes the flag check with the default flags', async () => {
            const res = await handler()(request(name, method));
            expect(res.status).not.toBe(404);
        });

        it.each(offBy)('answers 404 with %s=false', async key => {
            process.env[key] = 'false';
            const res = await handler()(request(name, method));
            expect(res.status).toBe(404);
            await expect(res.json()).resolves.toEqual({ error: 'Not found' });
        });
    });
});
