import { ASSISTANT_FLAGS, isAssistantAccountAllowed, withAssistantAccess } from '@/lib/core/services/assistant-access';
import { FEATURE_REGISTRY, type FeatureFlagMap, type FeatureKey } from '@/lib/core/entity/feature-config';

const allOn = (): FeatureFlagMap => Object.fromEntries((Object.keys(FEATURE_REGISTRY) as FeatureKey[]).map(key => [key, true])) as FeatureFlagMap;

describe('isAssistantAccountAllowed', () => {
    it('allows every account when the list is empty', () => {
        expect(isAssistantAccountAllowed([], 'jdoe', 'def')).toBe(true);
    });

    it('matches a bare account in any VO', () => {
        expect(isAssistantAccountAllowed(['jdoe'], 'jdoe', 'def')).toBe(true);
        expect(isAssistantAccountAllowed(['jdoe'], 'jdoe', 'atl')).toBe(true);
    });

    it('matches account@vo only in that VO', () => {
        expect(isAssistantAccountAllowed(['jdoe@atl'], 'jdoe', 'atl')).toBe(true);
        expect(isAssistantAccountAllowed(['jdoe@atl'], 'jdoe', 'def')).toBe(false);
    });

    it('refuses accounts that are not listed', () => {
        expect(isAssistantAccountAllowed(['root', 'jdoe@atl'], 'alice', 'def')).toBe(false);
    });

    it('ignores case on both sides', () => {
        expect(isAssistantAccountAllowed(['JDoe@DEF'], 'jdoe', 'def')).toBe(true);
        expect(isAssistantAccountAllowed(['jdoe'], 'JDOE', 'def')).toBe(true);
    });

    it('never matches an empty account', () => {
        expect(isAssistantAccountAllowed(['jdoe'], '', 'def')).toBe(false);
    });
});

describe('withAssistantAccess', () => {
    it('keeps the flags as they are for an allowed account', () => {
        const flags = allOn();
        expect(withAssistantAccess(flags, true)).toBe(flags);
    });

    it('turns every Rucio bot flag off, and nothing else, for an account that is not allowed', () => {
        const flags = allOn();
        const result = withAssistantAccess(flags, false);
        for (const key of Object.keys(FEATURE_REGISTRY) as FeatureKey[]) {
            expect(result[key]).toBe(!(ASSISTANT_FLAGS as readonly string[]).includes(key));
        }
        expect(flags.assistant).toBe(true);
    });

    it('covers every flag of the assistant subtree', () => {
        const subtree = (Object.keys(FEATURE_REGISTRY) as FeatureKey[]).filter(key => key === 'assistant' || key.startsWith('assistant.'));
        expect([...ASSISTANT_FLAGS].sort()).toEqual(subtree.sort());
    });
});
