# ExplorViz AI Chat Service

Express/Node.js service that bridges the ExplorViz frontend chatbot to LLM providers via the [CopilotKit v2 runtime](https://docs.copilotkit.ai/reference/v2). The frontend chatbot UI talks to this service, which runs the conversation on the selected provider/model (OpenAI, Anthropic, or Google) and streams the result back as [AG-UI](https://docs.ag-ui.com/) events.

## Architecture

```
┌────────────────────────┐     HTTPS     ┌────────────────────────┐
│ ExplorViz Frontend     │  ───────────▶ │ ai-chat-service        │
│ (CopilotKit React v2)  │               │ (this repository)      │
│                        │               │                        │
│ agentId per model      │               │ /providers   /health   │
│ e.g. openai-gpt-6-luna │               │ /copilot/* (CopilotKit)│
└────────────────────────┘               └────────────┬───────────┘
                                                      │
                                                      ▼
                                       ┌──────────────────────────┐
                                       │ OpenAI / Anthropic /     │
                                       │ Google Generative AI     │
                                       └──────────────────────────┘
```

Every provider/model pair is registered as its own CopilotKit `BuiltInAgent`. The agent id is `<provider>-<model>`, for example `openai-gpt-6-luna` or `anthropic-claude-sonnet-5-5`. `/providers` returns the id for each model, and the frontend selects a model by talking to that agent. The frontend's tools (highlighting, opening districts, ...) and readable context are sent with each run and executed in the browser.

## Available models

Models are listed in [`src/providers.ts`](src/providers.ts). A provider appears only when its API key is set.

| Provider  | Models                                                                       |
| --------- | ---------------------------------------------------------------------------- |
| OpenAI    | `gpt-6-astra`, `gpt-6.1-sol`, `gpt-6.1-terra`, `gpt-6-luna`                  |
| Anthropic | `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`                   |
| Google    | `gemini-4-carbon`, `gemini-4-argon`, `gemini-4-hydrogen`, `gemini-3.8-flash` |

## Endpoints

| Method | Path                          | Purpose                                                                   |
| ------ | ----------------------------- | ------------------------------------------------------------------------- |
| `GET`  | `/health`                     | Liveness probe with the list of currently configured providers.           |
| `GET`  | `/providers`                  | Lists the configured providers and their models, including each agent id. |
| `GET`  | `/copilot/info`               | CopilotKit runtime info (available agents).                               |
| `POST` | `/copilot/agent/:agentId/run` | Runs one chat turn on the given agent and streams AG-UI events (SSE).     |

All other CopilotKit v2 routes are served below `/copilot` as well. When no provider key is configured, every `/copilot` route returns `503`.

## Requirements

- Node.js 20+ (26 LTS recommended)
- pnpm 10

## Configuration

All configuration is provided through environment variables. A `.env` file at the repository root is loaded automatically via `dotenv`.

| Variable            | Default | Purpose                                                                       |
| ------------------- | ------- | ----------------------------------------------------------------------------- |
| `PORT`              | `4300`  | HTTP port the service listens on.                                             |
| `OPENAI_API_KEY`    | unset   | Enables the OpenAI provider when set.                                         |
| `ANTHROPIC_API_KEY` | unset   | Enables the Anthropic provider when set.                                      |
| `GOOGLE_API_KEY`    | unset   | Enables the Google Generative AI provider when set.                           |
| `COPILOTKIT_DEBUG`  | `false` | `true` logs CopilotKit runtime lifecycle and AG-UI events.                    |
| `MAX_OUTPUT_TOKENS` | `16000` | Output token cap per model call (reasoning models spend part of it thinking). |
| `ALLOWED_ORIGINS`   | `*`     | Comma-separated list of allowed CORS origins. Defaults to allow-all.          |

Provider support is **fully optional**: the service starts even when no keys are configured, but `/copilot` will then return `503` until at least one key is provided.

### Example `.env`

```dotenv
PORT=4300
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
GOOGLE_API_KEY=AIza...
COPILOTKIT_TELEMETRY_DISABLED=true
# ALLOWED_ORIGINS=https://app.example.com,https://dev.example.com
```

## Local development

```bash
pnpm install
pnpm dev          # tsx watch mode on src/index.ts
```

Production build:

```bash
pnpm build
pnpm start
```

## Verifying the deployment

```bash
curl http://localhost:4300/health
curl http://localhost:4300/providers
curl http://localhost:4300/copilot/info   # lists the registered agents
```

## Troubleshooting

- **`Available providers: (none)` at startup** – check that at least one of `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GOOGLE_API_KEY` is exported in the environment, and that any `.env` file is in the working directory the service is launched from.
- **Frontend shows "Failed to reach the AI chat service"** – verify that `VITE_COPILOT_SERV_URL` points to the running service URL and that the host is allowed in `ALLOWED_ORIGINS`.
- **`Agent ... not found`** – the frontend is requesting a model whose agent is not registered, usually because the backend lacks the provider's API key or the model was removed from `src/providers.ts`. Reload the providers in the chatbot settings.
- **`HTTP 503 No LLM provider configured`** – the backend is healthy but has no provider keys; configure at least one and restart.
- **Stale routes / repeated 404s during local development** – kill any stray `node dist/index.js` processes (`pkill -f 'node dist/index.js'`) before restarting; multiple instances may bind to the same port.
- **A provider returns an error in the chat** – errors from the provider (invalid key, exhausted credits, unknown model) are shown in the chat and logged by the frontend. Set `COPILOTKIT_DEBUG=true` to see them in the service log too.

## Project layout

```
src/
├── env.ts        # Environment parsing/validation (PORT, API keys, debug, token cap)
├── providers.ts  # Model list and one CopilotKit BuiltInAgent per provider/model
└── index.ts      # Express bootstrap, CORS, /health, /providers, /copilot
```

## License

MIT
