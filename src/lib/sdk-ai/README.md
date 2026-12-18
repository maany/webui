# sdk-ai

A framework-agnostic assistant engine: conversations, the agent loop, tool policy and approvals, data handles, skills, knowledge search, storage, telemetry and the relay cores. It knows nothing about the app that uses it. The app injects its name, storage keys, copy, topics, tools, page actions, prompts and skills through `AssistantIdentity` (`identity.ts`) and the ports in `ports/`.

Import it as `@/lib/sdk-ai/...`. Tests live in `test/sdk-ai/` and run with `npm run test:sdk-ai`.

## Folders

| Folder | Contents |
| --- | --- |
| `entities/` | Conversation, message parts, tool spec, tool error, data handle, events, usage, settings, provider config, skill, page context, assistant config |
| `ports/` | Conversation repository, data handle store, knowledge index, page action registry, skill source, config source |
| `policy/` | Tool policy resolution, operator caps, policy reasons, retention, secret-key detection |
| `agent/` | Runner, tool adapter, tool-call guard, messages, compaction, approvals, tool registry, executors, prompt assembly, model catalog, export |
| `session/` | `AssistantSession`: snapshot and subscribe API over one conversation view |
| `tools/` | Generic tools: find_tools, run_sql, refresh_handle, activate_skill, search_docs, navigate, read_current_page, page_action |
| `data/` | SQL guard and support, row cap, CSV, row normaliser, Arrow rows, data handle store logic |
| `knowledge/` | Docs index format and metadata, knowledge index |
| `skills/` | SKILL.md parser, activation, skill source, user skills |
| `storage/` | Settings and panel storage, in-memory conversation repository |
| `telemetry/` | Event to span mapper, scrubber, attributes, sinks, OTLP headers, test export |
| `browser/` | Browser-only adapters: DuckDB-wasm, IndexedDB, noop data handle store |
| `server/` | Node-only code: LLM relay and telemetry relay cores, rate limiter, scope check, user hash, operator skills loader |

## Boundary rules

Enforced by the `no-restricted-imports` override for `src/lib/sdk-ai/**` in `eslint.config.mjs`.

1. Nothing in `sdk-ai` imports from `@/lib/core`, `@/lib/infrastructure`, `@/lib/sdk`, `@/component-library` or `@/app`.
2. Nothing in `sdk-ai` imports `next`, `next/*`, `react`, `react-dom` or `server-only`. React bindings stay in the app.
3. `browser/` and `server/` never import each other, so neither bundle pulls in the other.
4. Outside `sdk-ai`, only `src/app/api/**` and `src/lib/infrastructure/**` import `@/lib/sdk-ai/server/*`.
5. No string in `sdk-ai` names the app or its domain. Names, copy, storage keys and topics come from `AssistantIdentity`.
6. No module-level mutable state. Registries are instances created by the app.

## Allowed third-party imports

| Package | Where |
| --- | --- |
| `zod`, `minisearch` | anywhere |
| `@tanstack/ai`, `@tanstack/ai-client`, `@tanstack/ai-openai`, `@tanstack/ai-anthropic` | anywhere |
| `@opentelemetry/*` | anywhere |
| `@duckdb/duckdb-wasm`, `idb` | `browser/` only |
| Node `crypto`, `fs`, `path` | `server/` only |

Anything else needs a note in the PR that adds it.
