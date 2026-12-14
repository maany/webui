import type { AssistantRelayConfig } from '@/lib/core/port/secondary/assistant-config-gateway-output-port';
import { ANTHROPIC_API_VERSION } from './provider-kinds';

/**
 * For the OpenAI platform, which rejects max_tokens on current models: sends the limit as max_completion_tokens
 * (an explicit max_completion_tokens wins). A body that is not a JSON object passes unchanged.
 */
export function withMaxCompletionTokens(body: string): string {
    let parsed: unknown;
    try {
        parsed = JSON.parse(body);
    } catch {
        return body;
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed) || !Object.prototype.hasOwnProperty.call(parsed, 'max_tokens')) {
        return body;
    }
    const { max_tokens: maxTokens, ...rest } = parsed as Record<string, unknown>;
    return JSON.stringify(Object.prototype.hasOwnProperty.call(rest, 'max_completion_tokens') ? rest : { ...rest, max_completion_tokens: maxTokens });
}

/**
 * Operator base URL + allow-listed subpath. Query string and hash of the base URL are dropped and
 * trailing slashes of its path are normalised; the subpath never comes from the request.
 */
export function buildUpstreamUrl(baseURL: string, subpath: string): string | undefined {
    try {
        const base = new URL(baseURL);
        if (base.protocol !== 'http:' && base.protocol !== 'https:') return undefined;
        return `${base.origin}${base.pathname.replace(/\/+$/, '')}/${subpath}`;
    } catch {
        return undefined;
    }
}

/** Headers for an upstream call to the operator model: accept, optional JSON content type and the operator key. */
export function buildUpstreamHeaders(relay: Pick<AssistantRelayConfig, 'kind' | 'apiKey'>, accept: string, hasJsonBody: boolean): Headers {
    const headers = new Headers({ accept });
    if (hasJsonBody) headers.set('content-type', 'application/json');
    if (relay.kind === 'anthropic') {
        headers.set('anthropic-version', ANTHROPIC_API_VERSION);
        if (relay.apiKey) headers.set('x-api-key', relay.apiKey);
    } else if (relay.apiKey) {
        headers.set('authorization', `Bearer ${relay.apiKey}`);
    }
    return headers;
}
