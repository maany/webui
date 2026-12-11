import type { FeatureFlagMap } from '@/lib/core/entity/feature-config';

/** The Rucio bot flags. All of them are off for an account outside ASSISTANT_ALLOWED_ACCOUNTS. */
export const ASSISTANT_FLAGS = ['assistant', 'assistant.write', 'assistant.bad_replicas'] as const;

/**
 * Whether an account may use Rucio bot. An empty list allows every account. An entry is either
 * `account` (any VO) or `account@vo` (that VO only), compared without case.
 */
export function isAssistantAccountAllowed(allowed: readonly string[], account: string, vo: string): boolean {
    if (allowed.length === 0) return true;
    if (!account) return false;
    const name = account.toLowerCase();
    const key = `${name}@${vo.toLowerCase()}`;
    return allowed.some(entry => {
        const normalised = entry.toLowerCase();
        return normalised === name || normalised === key;
    });
}

/** The flags as they apply to one account: unchanged when it may use Rucio bot, every Rucio bot flag off otherwise. */
export function withAssistantAccess(flags: FeatureFlagMap, allowed: boolean): FeatureFlagMap {
    if (allowed) return flags;
    const restricted = { ...flags };
    for (const key of ASSISTANT_FLAGS) restricted[key] = false;
    return restricted;
}
