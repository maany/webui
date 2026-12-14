<div align="center">

<img src="public/rucio-logo.svg" alt="Rucio" width="220" />

# Rucio WebUI

**The next-generation web interface for the [Rucio](https://rucio.cern.ch/) scientific data management system.**

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3-38bdf8?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Storybook](https://img.shields.io/badge/Storybook-10-ff4785?logo=storybook&logoColor=white)](https://storybook.js.org/)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#notes-for-contributors)

</div>

---

## Overview

The Rucio WebUI is the new generation of the web interface used for over a decade by Rucio communities. It is built for **scalability, maintainability, and a great user experience**, following a clean **hexagonal architecture** that keeps domain logic independent of the fast-moving JavaScript ecosystem.

Powered by **TypeScript**, **React 19**, and **Next.js 16**, the project layers a custom streaming SDK on top of the Rucio server so that large datasets flow into the UI responsively.

## Key Features

- **Streaming SDK** — A purpose-built SDK streams NDJSON data from the Rucio server directly into page components, processed off the main thread via Comlink web workers.
- **Strictly Typed** — End-to-end TypeScript with generics for code integrity and a fast developer feedback loop.
- **Hexagonal Architecture** — Domain entities, use cases, and ports are isolated from infrastructure adapters, keeping the core framework-agnostic.
- **Multiple Auth Methods** — UserPass, OIDC (OpenID Connect), and x509 certificate authentication.
- **Accessible & Responsive** — Designed and tested for accessibility (`jest-axe`) and usability across devices.
- **Component Library** — A reusable component library (atoms → features → pages) built with TailwindCSS and developed in Storybook.
- **Feature Toggles** — Dynamic toggles to enable or disable functionality per deployment.
- **Thoroughly Tested** — Unit, component, gateway, hook, API, and end-to-end (Playwright) test suites.

## Tech Stack

| Layer     | Technology                                                 |
| --------- | ---------------------------------------------------------- |
| Framework | Next.js 16 (App Router), React 19                          |
| Language  | TypeScript 5.7                                             |
| Styling   | TailwindCSS, Radix UI, class-variance-authority            |
| Data      | Custom streaming SDK, React Query, Comlink workers         |
| DI        | InversifyJS                                                |
| Auth      | NextAuth v5, iron-session                                  |
| Tooling   | Storybook 10, Jest, React Testing Library, Playwright, MSW |

## Architecture

The codebase follows a clean hexagonal architecture:

```text
src/
├── app/                    Next.js App Router pages, layouts and API routes
│   └── (rucio)/            Main app routes — dashboard, DIDs, RSEs, rules, subscriptions
├── lib/
│   ├── core/              Domain layer
│   │   ├── entity/        Domain models (Account, DID, RSE, Rule, Subscription, …)
│   │   ├── use-case/      Business logic
│   │   └── port/          Repository interfaces
│   ├── infrastructure/    Adapters
│   │   ├── data/          Repository implementations (Rucio server comms)
│   │   ├── auth/          UserPass / OIDC / x509 implementations
│   │   └── hooks/         React data-fetching hooks
│   └── sdk/               Streaming SDK (NDJSON, typed Rucio operations)
└── component-library/     Reusable UI — atoms, features, pages
```

![Clean Architecture Workflow](https://snipboard.io/2s0eDc.jpg)

See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) for the design system documentation.

## Getting Started

### Prerequisites

- **Node.js** 20+ and npm
- Access to a Rucio server (for full functionality)

### Installation

```bash
git clone https://github.com/rucio/webui.git
cd webui
npm install
```

### Configuration

The WebUI is configured entirely through environment variables, read when the server starts. Nothing is baked in by `next build`, so one build (or container image) can be deployed anywhere by changing its environment and restarting it.

For local development, copy `.env.development.local.template` to `.env.development.local` and adjust it. In production, set the variables in the process environment or in a `.env` file next to the app.

All variables are validated with Zod in [`src/lib/infrastructure/config/env.server.ts`](src/lib/infrastructure/config/env.server.ts), which is the reference for names, defaults and rules. If the configuration is invalid, `next start` stops at boot and lists every problem. During `next build`, missing values are replaced by placeholders, so the app can be built without any deployment configuration.

| Variable | Description | Default |
|---|---|---|
| `RUCIO_HOST` | URL of the Rucio server | required |
| `RUCIO_AUTH_HOST` | URL of the Rucio authentication server | required |
| `NEXTAUTH_SECRET` (or `AUTH_SECRET`) | Secret used to encrypt the session cookie, e.g. `openssl rand -base64 32` | required |
| `NEXTAUTH_URL` | Public URL of the WebUI, used by Auth.js (an `https://` URL enables secure cookies) | |
| `NEXT_PUBLIC_WEBUI_HOST` | Public URL of the WebUI. Handed to the browser at runtime | host of the request |
| `PROJECT_URL` | Link to your community's website, shown in the header | |
| `ENABLE_USERPASS_LOGIN` | Offer username/password login | `true` |
| `X509_ENABLED` | Offer x509 certificate login | `true` |
| `OIDC_ENABLED` | Offer OIDC login | `false` |
| `OIDC_PROVIDERS` | Comma separated OIDC provider names, required when OIDC is enabled | |
| `OIDC_EXPECTED_AUDIENCE_CLAIM` | Expected `aud` claim of OIDC tokens | `rucio` |
| `MULTIVO_ENABLED` | Enable multi VO | `false` |
| `VO_LIST` | Comma separated VO short names | `def` |
| `VO_DEFAULT` | Short name of the default VO | `def` |
| `NODE_TLS_REJECT_UNAUTHORIZED` | `1` requires `SERVER_CA_BUNDLE` or `NODE_EXTRA_CA_CERTS` to be set | |
| `SERVER_CA_BUNDLE` / `NODE_EXTRA_CA_CERTS` | CA bundle that verifies the Rucio servers' certificates | |
| `PARAMS_ENCODING_ENABLED` | Encode URL parameters sent to Rucio (DID names with `/` or `+`) | `false` |
| `RULE_ACTIVITY` | Activity of rules created in the WebUI | `User Subscriptions` |
| `LIST_DIDS_INITIAL_PATTERN` | Initial pattern on the DID list page, e.g. `scope:name` | |
| `FEATURE_DDM_DASHBOARD` / `DDM_DASHBOARD_BASE_URL` | Links to a DDM Grafana dashboard; the URL is required when enabled | `false` |
| `AMI_BASE_URL` | ATLAS AMI instance for tag links | `https://atlas-ami.cern.ch` |
| `PANDA_BASE_URL` | BigPanDA monitor for task links | `https://bigpanda.cern.ch` |

Booleans accept `true`/`false`, `1`/`0`, `yes`/`no` and `on`/`off`. Empty values count as unset.

Each provider listed in `OIDC_PROVIDERS` is configured with `OIDC_PROVIDER_<NAME>_<FIELD>`. The required fields are `CLIENT_ID`, `CLIENT_SECRET`, `AUTHORIZATION_URL`, `TOKEN_URL` and `REDIRECT_URL`. The optional fields are `ISSUER`, `USERINFO_URL`, `REFRESH_TOKEN_URL`, `SCOPES`, `ICON_URL` and `LOGOUT_URL`.

When multi VO is enabled, each VO in `VO_LIST` is configured with `VO_<NAME>_<FIELD>`. `NAME` is required. `LOGO` (or `LOGO_URL`), `OIDC_ENABLED` and `OIDC_PROVIDERS` are optional.

Client components never read `process.env`. Browser-safe values are declared in [`env.client.ts`](src/lib/infrastructure/config/env.client.ts), read on the server per request and provided through `RuntimeConfigProvider`. Use `useRuntimeConfig()` to read them.

#### Feature Flags

Deployments can enable or disable whole pages, in-page sections, and their API routes with `FEATURE_*` environment variables. Unset flags default to enabled for core features, so existing deployments are unaffected. Flags are hierarchical (disabling `FEATURE_RULES` also disables `FEATURE_RULES_CREATE` and `FEATURE_RULES_APPROVE`), and disabled pages/routes return 404 rather than 403 so they appear nonexistent.

Available flags: `FEATURE_RULES`, `FEATURE_RULES_CREATE`, `FEATURE_RULES_APPROVE`, `FEATURE_SUBSCRIPTIONS`, `FEATURE_RSES`, `FEATURE_ACCOUNTS`, `FEATURE_ACCOUNTS_MANAGE`, `FEATURE_ACCOUNTS_MANAGE_CORE`, `FEATURE_ACCOUNTS_MANAGE_IDENTITIES`, `FEATURE_ACCOUNTS_MANAGE_ATTRIBUTES`, `FEATURE_ACCOUNTS_MANAGE_QUOTAS`, `FEATURE_DIDS_METADATA`, `FEATURE_DIDS_MUTATE`, `FEATURE_REQUESTS` (default `true`), the ATLAS specific `FEATURE_DIDS_AMI_TAGS` and `FEATURE_DIDS_PANDA_TASK`, and the Rucio bot flags `FEATURE_ASSISTANT`, `FEATURE_ASSISTANT_WRITE` and `FEATURE_ASSISTANT_BAD_REPLICAS` (default `false`). `FEATURE_ACCOUNTS_MANAGE=false` gives read-only account pages whatever the `FEATURE_ACCOUNTS_MANAGE_*` flags say. The server warns at startup when a flag is set to true while one of its parents is false, since that flag then has no effect. The registry lives in [`src/lib/core/entity/feature-config.ts`](src/lib/core/entity/feature-config.ts).

#### Rucio bot

Rucio bot is the in-app AI assistant, enabled with `FEATURE_ASSISTANT`. `FEATURE_ASSISTANT_WRITE` lets it offer write tools, always behind the approval policy, and `FEATURE_ASSISTANT_BAD_REPLICAS` adds the declare bad replicas tool. `FEATURE_REQUESTS` enables the transfer request listing it uses; Rucio only lets admin accounts list requests by default.

The `ASSISTANT_*` variables are only read when `FEATURE_ASSISTANT` is true. Invalid values fall back to the default.

| Variable | Description | Default |
|---|---|---|
| `ASSISTANT_ALLOWED_ACCOUNTS` | Comma separated accounts that may use Rucio bot: `account` (any VO) or `account@vo`. Others do not see it, and its routes answer 404 | all accounts |
| `ASSISTANT_WRITE_POLICY_CAP` | Most permissive policy users may choose for write tools: `deny`, `ask` or `allow` | `ask` |
| `ASSISTANT_HIGH_RISK_POLICY_CAP` | Cap for high-risk tools: `deny` or `ask` (`allow` is not accepted) | `ask` |
| `ASSISTANT_ALLOW_BYOK` | Whether users may add their own providers and keys | `true` |
| `ASSISTANT_ALLOWED_PROVIDER_KINDS` | Comma separated provider kinds users may add: `anthropic`, `openai`, `openai-compatible`, `ollama` | all |
| `ASSISTANT_DEFAULT_PROVIDER_KIND` | API shape of the operator default model: `openai-compatible` or `anthropic` | `openai-compatible` |
| `ASSISTANT_DEFAULT_BASE_URL` | Upstream of the relay. `openai-compatible`: up to `/v1` (the relay adds `/chat/completions`); `anthropic`: `https://api.anthropic.com` (the relay adds `/v1/messages`) | |
| `ASSISTANT_DEFAULT_API_KEY` | Key for the operator default model. Stays on the server | |
| `ASSISTANT_DEFAULT_MODEL` | Model id; with `ASSISTANT_DEFAULT_BASE_URL` it enables the operator default | |
| `ASSISTANT_DEFAULT_MODEL_LABEL` | Name shown to users | the model id |
| `ASSISTANT_DEFAULT_CONTEXT_WINDOW` | Context window in tokens, for models the WebUI does not know | |
| `ASSISTANT_SKILLS_DIR` | Directory of operator `SKILL.md` bundles | |
| `ASSISTANT_TELEMETRY_OTLP_ENDPOINT` | Operator OTLP traces endpoint. Users opt in per browser before their traces are sent here | |
| `ASSISTANT_TELEMETRY_OTLP_HEADERS` | Headers for the operator sink (secret) | |
| `ASSISTANT_TELEMETRY_ALLOW_USER_SINKS` | Whether users may export traces themselves | `true` |
| `ASSISTANT_TELEMETRY_CONTENT_CAP` | Most detailed trace content: `metadata` or `full` | `metadata` |
| `ASSISTANT_TELEMETRY_HASH_USER` | Hash account@vo in operator traces. Needs `ASSISTANT_TELEMETRY_USER_SALT`, otherwise operator trace export is off | `false` |
| `ASSISTANT_TELEMETRY_USER_SALT` | Secret salt for hashing account@vo, at least 16 characters. Stays on the server | |
| `ASSISTANT_PRICES_JSON` | Price overrides per model id, USD per million tokens, e.g. `{"gpt-oss-120b":{"inputPerMTok":0.1,"outputPerMTok":0.5}}` | |
| `ASSISTANT_RELAY_RATE_LIMIT` | Relay requests per minute per session (1 to 10000) | `30` |
| `ASSISTANT_LLM_UPSTREAM_TIMEOUT_MS` | Time the relay waits for response headers and between body chunks | `120000` |
| `ASSISTANT_LLM_UPSTREAM_MAX_MS` | Total deadline for one relayed request, headers plus body | `600000` |
| `ASSISTANT_LLM_MAX_CONCURRENT_STREAMS` | Relayed requests one account may have in flight at once, more answer 429 | `3` |
| `ASSISTANT_MAX_TOOL_CALLS` | Tool calls Rucio bot may make in one turn, parallel calls included (1 to 200) | `20` |
| `ASSISTANT_SCOPE_MODE` | Topic check of new turns in the relay: `off`, `warn` or `block` | `warn` |
| `ASSISTANT_SCOPE_EXTRA_TOPICS` | Comma separated topics allowed besides Rucio | |
| `ASSISTANT_SCOPE_MODEL` | Model for the topic check; a small non-reasoning model works best | `ASSISTANT_DEFAULT_MODEL` |

LiteLLM users: pin the LiteLLM version or container image digest (the PyPI package was compromised in March 2026).

To ensure `git blame` accurately reflects contributions, run:

```bash
git config blame.ignoreRevsFile .git-blame-ignore-revs
```

### Development

```bash
npm run dev          # start the dev server  → http://localhost:3000
npm run dev:https    # start with HTTPS
```

The page auto-updates as you edit files. Production builds use `npm run build` followed by `npm run start`.

### Component Development with Storybook

We use Storybook to develop and test components in isolation:

```bash
npm run storybook    # → http://localhost:6006
```

## Testing

The project has dedicated test suites, each runnable on its own:

```bash
npm test                 # run all unit/integration suites
npm run test:api         # API routes
npm run test:component   # React components
npm run test:a11y        # accessibility checks
npm run test:gateway     # gateway / data layer
npm run test:sdk         # streaming SDK
npm run test:hook        # React hooks
npm run test:e2e         # Playwright end-to-end tests
```

## Notes for Contributors

Contributions are welcome and appreciated! Please keep the following in mind:

- **Architecture first** — Respect the hexagonal boundaries. Domain logic belongs in `lib/core`; anything touching the network, framework, or browser belongs in `lib/infrastructure`. The core must never import from infrastructure.
- **Type everything** — Avoid `any`. New code should be fully typed; the SDK relies on generics for safety.
- **Code style** — Run `npm run lint` and `npm run prettier:check` before pushing. Use `npm run prettier:write` to auto-format.
- **Tests are expected** — Add or update tests in the relevant suite (`test/`) for any behavioural change. UI changes should include a Storybook story where applicable.
- **Run `git config blame.ignoreRevsFile .git-blame-ignore-revs`** once after cloning so bulk formatting commits don't pollute `git blame`.
- **Branches & PRs** — Branch off `main`. Reference the related issue in your branch name and commits (e.g. `fix(rules): ... for #767`). Keep commits atomic and use [Conventional Commits](https://www.conventionalcommits.org/).
- **Open an issue first** for significant features so the direction can be discussed with the community.

PR merging in [rucio/webui](https://github.com/rucio/webui/) is handled by [Mayank Sharma](https://github.com/maany).

## Roadmap

- **Optimizing streaming pipelines** — Improve background-thread performance, minimize errors, and optimize resource use.
- **Design system maturity** — A cohesive color palette, theming, and component design system across all views.
- **UI expansion** — Build new views with the community based on user stories and a comprehensive UX plan.
- **Server endpoint expansion** — Extend Rucio server endpoints, including dedicated endpoints for complex multi-source use cases.
- **End-to-end testing** — Broaden Playwright coverage against live Rucio servers.

## Community & Support

- Rucio project site: [rucio.cern.ch](https://rucio.cern.ch/)
- Documentation: [rucio.cern.ch/documentation](https://rucio.cern.ch/documentation/)
- Issues & discussion: [github.com/rucio/webui/issues](https://github.com/rucio/webui/issues)

## License

This project is licensed under the **Apache License 2.0** — see the [LICENSE](LICENSE) file for details.
