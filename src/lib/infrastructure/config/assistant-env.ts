import { optionalString } from './env-schema-helpers';

/** Every operator variable of spec section 5.2, plus ASSISTANT_TELEMETRY_USER_SALT (server-only). */
export const ASSISTANT_ENV_KEYS = [
    'ASSISTANT_WRITE_POLICY_CAP',
    'ASSISTANT_HIGH_RISK_POLICY_CAP',
    'ASSISTANT_ALLOW_BYOK',
    'ASSISTANT_ALLOWED_PROVIDER_KINDS',
    'ASSISTANT_DEFAULT_PROVIDER_KIND',
    'ASSISTANT_DEFAULT_BASE_URL',
    'ASSISTANT_DEFAULT_API_KEY',
    'ASSISTANT_DEFAULT_MODEL',
    'ASSISTANT_DEFAULT_MODEL_LABEL',
    'ASSISTANT_DEFAULT_CONTEXT_WINDOW',
    'ASSISTANT_SKILLS_DIR',
    'ASSISTANT_TELEMETRY_OTLP_ENDPOINT',
    'ASSISTANT_TELEMETRY_OTLP_HEADERS',
    'ASSISTANT_TELEMETRY_ALLOW_USER_SINKS',
    'ASSISTANT_TELEMETRY_CONTENT_CAP',
    'ASSISTANT_TELEMETRY_HASH_USER',
    'ASSISTANT_TELEMETRY_USER_SALT',
    'ASSISTANT_PRICES_JSON',
    'ASSISTANT_RELAY_RATE_LIMIT',
    'ASSISTANT_LLM_UPSTREAM_TIMEOUT_MS',
    'ASSISTANT_LLM_UPSTREAM_MAX_MS',
    'ASSISTANT_LLM_MAX_CONCURRENT_STREAMS',
    'ASSISTANT_SCOPE_MODE',
    'ASSISTANT_SCOPE_EXTRA_TOPICS',
    'ASSISTANT_SCOPE_MODEL',
    'ASSISTANT_MAX_TOOL_CALLS',
    'ASSISTANT_ALLOWED_ACCOUNTS',
] as const;

export type AssistantEnvKey = (typeof ASSISTANT_ENV_KEYS)[number];
export type AssistantEnv = Partial<Record<AssistantEnvKey, string>>;

/**
 * The Rucio bot variables as raw strings. They are parsed by the assistant config gateway, where an
 * invalid value falls back to its default instead of failing the server start.
 */
export const assistantEnvShape = Object.fromEntries(ASSISTANT_ENV_KEYS.map(key => [key, optionalString])) as Record<
    AssistantEnvKey,
    typeof optionalString
>;
