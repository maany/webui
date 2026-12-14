import 'server-only';
import { notFound } from 'next/navigation';
import type { SessionUser } from '@/lib/core/entity/auth-models';
import type { FeatureFlagMap } from '@/lib/core/entity/feature-config';
import type AssistantConfigGatewayOutputPort from '@/lib/core/port/secondary/assistant-config-gateway-output-port';
import { isAssistantAccountAllowed, withAssistantAccess } from '@/lib/core/services/assistant-access';
import { getSessionUser } from '@/lib/infrastructure/auth/nextauth-session-utils';
import { requireFeature } from '@/lib/infrastructure/feature-flags/require-feature';
import appContainer from '@/lib/infrastructure/ioc/container-config';
import GATEWAYS from '@/lib/infrastructure/ioc/ioc-symbols-gateway';

/** Whether this signed-in account may use Rucio bot (ASSISTANT_ALLOWED_ACCOUNTS). Without a session only an empty list allows. */
export async function isAssistantAllowedFor(user: SessionUser | undefined): Promise<boolean> {
    const allowed = await appContainer.get<AssistantConfigGatewayOutputPort>(GATEWAYS.ASSISTANT_CONFIG).getAllowedAccounts();
    if (allowed.length === 0) return true;
    if (!user || !user.isLoggedIn) return false;
    return isAssistantAccountAllowed(allowed, user.rucioAccount, user.rucioVO);
}

/** Same as {@link isAssistantAllowedFor} for the active account of the current session. */
export async function isAssistantAllowedForSession(): Promise<boolean> {
    return isAssistantAllowedFor(await getSessionUser());
}

/** Feature flags for the current session: every Rucio bot flag is off for an account that may not use it. */
export async function withSessionAssistantAccess(flags: FeatureFlagMap): Promise<FeatureFlagMap> {
    if (!flags.assistant) return flags;
    return withAssistantAccess(flags, await isAssistantAllowedForSession());
}

/** For Rucio bot pages: not found while the flag is off or the account may not use Rucio bot. */
export async function requireAssistantAccess(): Promise<void> {
    await requireFeature('assistant');
    if (!(await isAssistantAllowedForSession())) notFound();
}
