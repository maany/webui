/**
 * Everything that names the product or its domain. The app passes one AssistantIdentity to the session, storage,
 * telemetry and server helpers; sdk-ai itself never hard-codes a product name, storage key, header or topic.
 * The defaults below are neutral so sdk-ai and its tests read naturally without an app.
 */

export interface AssistantTelemetryIdentity {
    /** OpenTelemetry resource service.name. */
    serviceName: string;
    tracerName: string;
    /** gen_ai.agent.name on agent spans. */
    agentName: string;
    /** Trace name shown in Langfuse. */
    traceName: string;
    /** Langfuse trace tags. */
    tags: readonly string[];
    /** Prefix of the app-specific span attributes, including the trailing dot. */
    attributePrefix: string;
}

export interface AssistantExportIdentity {
    /** `format` field of an exported conversation file. */
    format: string;
    /** File name prefix of an exported conversation. */
    filePrefix: string;
    /** Speaker label of assistant messages in an export. */
    assistantLabel: string;
}

/** User-facing sentences that name the product or the domain. P1 adds the remaining entries listed in spec section 4.1. */
export interface AssistantCopy {
    /** Shown when the relay refuses an off-topic request (block mode). */
    offTopicMessage: string;
    /** Shown under the reply when the relay flags an off-topic request but still answers (warn mode). */
    offTopicNotice: string;
    /** Notice added when the step limit ends a turn. */
    stepLimitNotice: string;
}

export interface AssistantIdentity {
    /** Product name used in copy, for example in error messages. */
    name: string;
    /** localStorage keys. */
    settingsKey: string;
    sessionKeysKey: string;
    sessionSinkKey: string;
    panelKey: string;
    /** IndexedDB database name for conversations. */
    dbName: string;
    /** Request header carrying the account a relay call is bound to. */
    accountHeader: string;
    /** Response header the relay sets when it flags a turn as off topic. */
    scopeHeader: string;
    telemetry: AssistantTelemetryIdentity;
    /** Headers scrubbed from telemetry on top of the generic list (authorization, cookies, API keys). */
    scrubHeaders: readonly string[];
    export: AssistantExportIdentity;
    copy: AssistantCopy;
    /** What the scope classifier counts as on topic, as one phrase. */
    topics: string;
}

export const DEFAULT_ASSISTANT_IDENTITY: AssistantIdentity = {
    name: 'Assistant',
    settingsKey: 'assistant_settings',
    sessionKeysKey: 'assistant_session_keys',
    sessionSinkKey: 'assistant_session_sink',
    panelKey: 'assistant_panel',
    dbName: 'assistant',
    accountHeader: 'x-assistant-account',
    scopeHeader: 'x-assistant-scope',
    telemetry: {
        serviceName: 'assistant',
        tracerName: 'assistant',
        agentName: 'Assistant',
        traceName: 'Assistant turn',
        tags: [],
        attributePrefix: 'assistant.',
    },
    scrubHeaders: [],
    export: {
        format: 'assistant-conversation',
        filePrefix: 'assistant',
        assistantLabel: 'Assistant',
    },
    copy: {
        offTopicMessage: 'This looks unrelated to what the assistant can help with.',
        offTopicNotice: 'This looks unrelated to what the assistant is meant for.',
        stepLimitNotice: 'Step limit reached. Press Continue to let the assistant keep working.',
    },
    topics: 'the topics this assistant is configured for',
};
