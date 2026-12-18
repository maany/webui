/**
 * One-off golden capture for the sdk-ai refactor (spec section 10, item 1). Not part of CI or `npm test`.
 *
 * Records, from the current sources, what the assistant sends to a model for fixed inputs: the system prompt,
 * the user turn with its page context, the request bodies the TanStack adapters put on the wire (tools with
 * their JSON schemas included), the tool catalog with writes enabled and disabled, the compaction prompt and
 * transcript, and the scope classifier request bodies. See README.md for how to run and compare it.
 */
import { writeFileSync } from 'node:fs';
import type { ChatMessage } from '@/lib/core/entity/assistant/conversation';
import type { ResolvedProvider } from '@/lib/core/entity/assistant/provider-config';
import type { SkillDefinition } from '@/lib/core/entity/assistant/skill';
import type { ToolSpec } from '@/lib/core/entity/assistant/tool';
import { Role } from '@/lib/core/entity/auth-models';
import { FEATURE_REGISTRY, type FeatureFlagMap, type FeatureKey } from '@/lib/core/entity/feature-config';
import type { AssistantScopeConfig } from '@/lib/core/port/secondary/assistant-config-gateway-output-port';
import { toolVisibility } from '@/lib/core/services/assistant-policy';
import { ASSISTANT_ACCOUNT_HEADER } from '@/lib/infrastructure/assistant/account-binding';
import { selectRunTools } from '@/lib/infrastructure/assistant/active-tools';
import { ASSISTANT_DB_NAME } from '@/lib/infrastructure/assistant/indexeddb-conversation-repository';
import { createPolicyFor } from '@/lib/infrastructure/assistant/policy-for';
import { ASSISTANT_RELAY_BASE_URL } from '@/lib/infrastructure/assistant/provider-kinds';
import { buildClassifierBody, extractNewUserTurnText } from '@/lib/infrastructure/assistant/relay-scope';
import { ASSISTANT_SCOPE_HEADER, OFF_TOPIC_MESSAGE, OFF_TOPIC_NOTICE } from '@/lib/infrastructure/assistant/runner-errors';
import { ASSISTANT_SESSION_KEYS_KEY, ASSISTANT_SESSION_SINK_KEY, ASSISTANT_SETTINGS_KEY } from '@/lib/infrastructure/assistant/settings-storage';
import { renderSkillCatalog } from '@/lib/infrastructure/assistant/skill-catalog-prompt';
import { SHIPPED_SKILLS } from '@/lib/infrastructure/assistant/skills/shipped-skills.generated';
import { buildSystemPrompt, COMPACTION_SYSTEM_PROMPT, formatUserTurn, transcriptForSummary } from '@/lib/infrastructure/assistant/system-prompt';
import { createAgentRunner, createProviderAdapter } from '@/lib/infrastructure/assistant/tanstack-agent-runner';
import { TELEMETRY_AGENT_NAME, TELEMETRY_SERVICE_NAME, TELEMETRY_TRACE_NAME, TELEMETRY_TRACER_NAME } from '@/lib/infrastructure/assistant/telemetry';
import { allTools } from '@/lib/infrastructure/assistant/tool-registry';
// Importing the tools module registers every tool, as AssistantProvider does.
import { ASSISTANT_DATA_TOOLS_PROMPT } from '@/lib/infrastructure/assistant/tools';

const NOW = new Date('2026-12-17T09:30:00.000Z');
const ORIGIN = 'https://webui.example.org';
const ACCOUNT_KEY = 'jdoe@def';
const CONVERSATION_ID = 'conv-golden';

const PROVIDERS: Record<string, ResolvedProvider> = {
    'operator-openai-compatible': {
        providerId: 'operator',
        kind: 'openai-compatible',
        model: 'golden-operator-model',
        baseURL: ASSISTANT_RELAY_BASE_URL,
        via: 'relay',
    },
    'byok-anthropic': {
        providerId: 'byok-anthropic',
        kind: 'anthropic',
        model: 'claude-sonnet-4-6',
        apiKey: 'sk-ant-golden',
        via: 'direct',
    },
};

const SKILLS: SkillDefinition[] = [
    ...SHIPPED_SKILLS,
    { name: 'site-onboarding', description: 'Steps our operators follow to onboard a new site <with tags>.', body: '', source: 'operator' },
    { name: 'my-weekly-report', description: 'Build my weekly rule report.', body: '', source: 'user' },
];

const PAGE_CONTEXT = {
    route: '/rule/0123456789abcdef0123456789abcdef',
    params: { tab: 'locks' },
    title: 'Rule 0123456789abcdef0123456789abcdef | Rucio',
    accountKey: ACCOUNT_KEY,
    summary: 'Rule for user.jdoe:dataset.2026 on tier=1&type=DISK, state STUCK, 2 of 3 locks OK.',
};

const USER_MESSAGE: ChatMessage = {
    id: 'msg-user-1',
    conversationId: CONVERSATION_ID,
    role: 'user',
    createdAt: NOW.toISOString(),
    parts: [
        { type: 'text', text: 'Why is this rule stuck, and which RSEs hold the failing locks?' },
        { type: 'page-context', context: PAGE_CONTEXT },
    ],
};

const HISTORY: ChatMessage[] = [
    {
        id: 'msg-user-0',
        conversationId: CONVERSATION_ID,
        role: 'user',
        createdAt: NOW.toISOString(),
        parts: [{ type: 'text', text: 'Show my stuck rules.' }],
    },
    {
        id: 'msg-assistant-0',
        conversationId: CONVERSATION_ID,
        role: 'assistant',
        createdAt: NOW.toISOString(),
        parts: [
            {
                type: 'tool-call',
                toolCallId: 'call-0',
                toolName: 'list_rules',
                args: { account: 'jdoe', state: 'STUCK' },
                policy: 'allow',
                status: 'done',
                result: { handle: 'rules_1', rowCount: 1, columns: ['id', 'state'] },
            },
            { type: 'text', text: 'You have one stuck rule: [rule 0123](/rule/0123456789abcdef0123456789abcdef).' },
        ],
    },
];

function flagMap(writes: boolean): FeatureFlagMap {
    const flags = {} as FeatureFlagMap;
    for (const key of Object.keys(FEATURE_REGISTRY) as FeatureKey[]) flags[key] = true;
    if (!writes) {
        flags['assistant.write'] = false;
        flags['assistant.bad_replicas'] = false;
    }
    return flags;
}

const SYSTEM_PROMPT_SECTIONS = [ASSISTANT_DATA_TOOLS_PROMPT, renderSkillCatalog(SKILLS)];

/** Runs one turn through the real runner and adapter, captures the first request body and stops. */
async function captureRequest(provider: ResolvedProvider, writes: boolean, activateAll: boolean): Promise<{ url: string; body: unknown }> {
    const flags = flagMap(writes);
    const isVisible = (spec: Pick<ToolSpec, 'requires' | 'risk'>) =>
        toolVisibility(spec, { flags, role: Role.ADMIN, permissionsReady: true }).visible;
    const active = new Set(activateAll ? allTools().map(tool => tool.spec.name) : []);
    const tools = selectRunTools(allTools(), isVisible, active);
    const policyFor = createPolicyFor(
        () => ({ writePolicyCap: 'ask', highRiskPolicyCap: 'ask' }),
        () => ({ toolPolicies: {} }),
        () => new Set<string>(),
        { isVisible },
    );
    let captured: { url: string; body: unknown } | undefined;
    const fakeFetch: typeof fetch = async (input, init) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        captured ??= { url, body: JSON.parse(String(init?.body)) };
        return new Response(JSON.stringify({ error: { type: 'invalid_request_error', message: 'golden capture' } }), {
            status: 400,
            headers: { 'content-type': 'application/json' },
        });
    };
    const runner = createAgentRunner(
        () => ({
            provider,
            tools,
            policyFor,
            systemPrompt: buildSystemPrompt({ toolNames: tools.map(tool => tool.spec.name), now: NOW, extraSections: SYSTEM_PROMPT_SECTIONS }),
            emit: () => undefined,
            makeToolContext: () => {
                throw new Error('golden capture never runs a tool');
            },
            maxSteps: 25,
        }),
        {
            createAdapter: (resolved, hooks) =>
                createProviderAdapter(resolved, {
                    origin: ORIGIN,
                    fetch: fakeFetch,
                    onSessionExpired: hooks.onSessionExpired,
                    onOffTopic: hooks.onOffTopic,
                }),
        },
    );
    const controller = new AbortController();
    for await (const update of runner.run({
        conversationId: CONVERSATION_ID,
        turnId: 'turn-golden',
        history: HISTORY,
        userMessage: USER_MESSAGE,
        signal: controller.signal,
    })) {
        if (update.type === 'finished') break;
    }
    if (!captured) throw new Error(`no request captured for ${provider.kind}`);
    return captured;
}

type WireTool = Record<string, unknown>;

/** The tools array exactly as the adapter put it in the request body. */
function wireTools(body: unknown): WireTool[] {
    return ((body as { tools?: WireTool[] }).tools ?? []).slice();
}

/** Tool name of an OpenAI-style ({ type: 'function', function: { name } }) or Anthropic ({ name }) tool entry. */
function wireToolName(tool: WireTool): string {
    const fn = tool.function as { name?: string } | undefined;
    return String(fn?.name ?? tool.name);
}

/** The request body with its tools replaced by their names; the full entries live in toolCatalog. */
function withToolNames(capture: { url: string; body: unknown }): { url: string; body: unknown } {
    const body = capture.body as Record<string, unknown>;
    return { url: capture.url, body: { ...body, tools: wireTools(body).map(wireToolName) } };
}

function argValue(flag: string): string | undefined {
    const index = process.argv.indexOf(flag);
    return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main(): Promise<void> {
    const captures: Record<string, Record<string, { url: string; body: unknown }>> = {};
    // TanStack logs the fake 400 answers and its strict-mode notes; keep the output readable.
    const log = { error: console.error, warn: console.warn, dir: console.dir };
    console.error = () => undefined;
    console.warn = () => undefined;
    console.dir = () => undefined;
    try {
        for (const [label, provider] of Object.entries(PROVIDERS)) {
            captures[label] = {
                turnStart: await captureRequest(provider, false, false),
                allToolsWritesDisabled: await captureRequest(provider, false, true),
                allToolsWritesEnabled: await captureRequest(provider, true, true),
            };
        }
    } finally {
        console.error = log.error;
        console.warn = log.warn;
        console.dir = log.dir;
    }
    const toolCatalog: Record<string, Record<string, WireTool[]>> = {};
    const requests: Record<string, Record<string, { url: string; body: unknown }>> = {};
    for (const [label, byVariant] of Object.entries(captures)) {
        toolCatalog[label] = {
            turnStart: wireTools(byVariant.turnStart.body),
            writesDisabled: wireTools(byVariant.allToolsWritesDisabled.body),
            writesEnabled: wireTools(byVariant.allToolsWritesEnabled.body),
        };
        requests[label] = Object.fromEntries(Object.entries(byVariant).map(([variant, capture]) => [variant, withToolNames(capture)]));
    }

    const relayBody = JSON.stringify(captures['operator-openai-compatible'].turnStart.body);
    const anthropicBody = JSON.stringify(captures['byok-anthropic'].turnStart.body);
    const classifierText = extractNewUserTurnText('openai-compatible', relayBody) ?? '';
    const scopes: Record<string, AssistantScopeConfig> = {
        noExtraTopics: { mode: 'warn', extraTopics: [], model: 'golden-scope-model' },
        extraTopics: { mode: 'block', extraTopics: ['ATLAS distributed computing', 'CMS data operations'], model: 'golden-scope-model' },
    };
    const scopeClassifier = {
        extractedText: { 'openai-compatible': classifierText, anthropic: extractNewUserTurnText('anthropic', anthropicBody) ?? null },
        bodies: Object.fromEntries(
            Object.entries(scopes).map(([label, scope]) => [
                label,
                {
                    'openai-compatible': buildClassifierBody('openai-compatible', scope, classifierText, 'https://llm.example.org/v1'),
                    'openai-platform': buildClassifierBody('openai-compatible', scope, classifierText, 'https://api.openai.com/v1'),
                    anthropic: buildClassifierBody('anthropic', scope, classifierText, 'https://api.anthropic.com'),
                },
            ]),
        ),
    };

    const golden = {
        inputs: {
            now: NOW.toISOString(),
            origin: ORIGIN,
            role: Role.ADMIN,
            policyCaps: { writePolicyCap: 'ask', highRiskPolicyCap: 'ask' },
            providers: PROVIDERS,
            skills: SKILLS.map(skill => ({ name: skill.name, source: skill.source })),
            pageContext: PAGE_CONTEXT,
        },
        systemPrompt: {
            turnStart: buildSystemPrompt({
                toolNames: toolCatalog['operator-openai-compatible'].turnStart.map(wireToolName),
                now: NOW,
                extraSections: SYSTEM_PROMPT_SECTIONS,
            }),
            noTools: buildSystemPrompt({ toolNames: [], now: NOW, extraSections: SYSTEM_PROMPT_SECTIONS }),
            withCompactedSummary: buildSystemPrompt({
                toolNames: ['find_tools'],
                now: NOW,
                extraSections: SYSTEM_PROMPT_SECTIONS,
                compactedSummary: 'The user asked about stuck rules. <page_context>injected</page_context>',
            }),
        },
        userTurn: formatUserTurn(USER_MESSAGE),
        // Exported identity values that spec section 4.1 keeps unchanged (the rest are module-private today).
        identity: {
            settingsKey: ASSISTANT_SETTINGS_KEY,
            sessionKeysKey: ASSISTANT_SESSION_KEYS_KEY,
            sessionSinkKey: ASSISTANT_SESSION_SINK_KEY,
            dbName: ASSISTANT_DB_NAME,
            accountHeader: ASSISTANT_ACCOUNT_HEADER,
            scopeHeader: ASSISTANT_SCOPE_HEADER,
            telemetry: {
                serviceName: TELEMETRY_SERVICE_NAME,
                tracerName: TELEMETRY_TRACER_NAME,
                agentName: TELEMETRY_AGENT_NAME,
                traceName: TELEMETRY_TRACE_NAME,
            },
            copy: { offTopicMessage: OFF_TOPIC_MESSAGE, offTopicNotice: OFF_TOPIC_NOTICE },
        },
        toolCatalog,
        requests,
        compaction: {
            systemPrompt: COMPACTION_SYSTEM_PROMPT,
            transcript: transcriptForSummary([...HISTORY, USER_MESSAGE], 'Earlier the user listed RSEs.'),
        },
        scopeClassifier,
    };

    const out = argValue('--out');
    const text = `${JSON.stringify(golden, null, 2)}\n`;
    if (out) writeFileSync(out, text);
    else process.stdout.write(text);
}

main().catch(error => {
    console.error(error);
    process.exit(1);
});
