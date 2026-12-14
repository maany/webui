import 'reflect-metadata';
import { NextRequest } from 'next/server';
import appContainer from '@/lib/infrastructure/ioc/container-config';
import GATEWAYS from '@/lib/infrastructure/ioc/ioc-symbols-gateway';
import type FeatureConfigGatewayOutputPort from '@/lib/core/port/secondary/feature-config-gateway-output-port';
import type AssistantConfigGatewayOutputPort from '@/lib/core/port/secondary/assistant-config-gateway-output-port';
import { getSession, getSessionUser } from '@/lib/infrastructure/auth/nextauth-session-utils';
import { relayTelemetry, telemetryRelayRateLimiter } from '@/lib/infrastructure/assistant/telemetry-relay';
import { isAssistantAllowedForSession } from '@/lib/infrastructure/assistant/assistant-access';

/**
 * POST /api/assistant/telemetry
 * Body: OTLP/HTTP JSON trace export from the browser (only when the user opted in to sharing).
 * Forwards to ASSISTANT_TELEMETRY_OTLP_ENDPOINT with ASSISTANT_TELEMETRY_OTLP_HEADERS, hashing user ids when asked.
 */
export async function POST(request: NextRequest) {
    const assistantConfig = appContainer.get<AssistantConfigGatewayOutputPort>(GATEWAYS.ASSISTANT_CONFIG);
    return relayTelemetry(request, {
        assistantEnabled: async () =>
            (await appContainer.get<FeatureConfigGatewayOutputPort>(GATEWAYS.FEATURE_CONFIG).isEnabled('assistant')) &&
            (await isAssistantAllowedForSession()),
        session: async () => {
            const user = await getSessionUser();
            if (!user || !user.isLoggedIn) {
                return undefined;
            }
            const accountKey = `${user.rucioAccount}@${user.rucioVO}`;
            const accountKeys = new Set<string>([accountKey]);
            const session = await getSession();
            for (const other of session?.allUsers ?? []) {
                // Defensive: only complete account@vo keys; a bare '@' would rewrite every '@' in the export.
                if (other && typeof other.rucioAccount === 'string' && other.rucioAccount && typeof other.rucioVO === 'string' && other.rucioVO) {
                    accountKeys.add(`${other.rucioAccount}@${other.rucioVO}`);
                }
            }
            return { rateLimitKey: `${user.rucioIdentity}|${accountKey}`, accountKey, accountKeys: Array.from(accountKeys) };
        },
        upstream: async () => (assistantConfig.getTelemetryRelayConfig ? assistantConfig.getTelemetryRelayConfig() : undefined),
        rateLimit: async (rateLimitKey, limitPerMinute) => telemetryRelayRateLimiter.hit(rateLimitKey, limitPerMinute),
        fetchImpl: (input, init) => fetch(input, init),
    });
}
