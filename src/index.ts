import 'dotenv/config'
import {CopilotRuntime} from '@copilotkit/runtime/v2'
import {createCopilotExpressHandler} from '@copilotkit/runtime/v2/express'
import cors, {CorsOptions} from 'cors'
import express, {NextFunction, Request, Response} from 'express'
import {allowedOrigins, debug, port} from './env'
import {createAgents, hasAnyProvider, providers} from './providers'

const COPILOT_BASE_PATH = '/copilot'

const corsOptions: CorsOptions = {
  origin: allowedOrigins && allowedOrigins.length > 0 ? allowedOrigins : true,
  credentials: true,
}

const app = express()

app.use(cors(corsOptions))

app.get('/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    providers: providers.map((provider) => provider.id),
    hasAnyProvider,
  })
})

app.get('/providers', (_req: Request, res: Response) => {
  res.json({providers})
})

if (hasAnyProvider) {
  const runtime = new CopilotRuntime({agents: createAgents(), debug})
  // CORS is already handled by the app-wide middleware above.
  app.use(createCopilotExpressHandler({runtime, basePath: COPILOT_BASE_PATH, cors: false}))
} else {
  app.use(COPILOT_BASE_PATH, (_req: Request, res: Response) => {
    res.status(503).json({
      error: 'No LLM provider configured. Set OPENAI_API_KEY, ANTHROPIC_API_KEY, or GOOGLE_API_KEY on the service.',
    })
  })
}

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled error:', err)
  if (res.headersSent) return
  res.status(500).json({
    error: 'Internal server error in AI chat service.',
    message: err instanceof Error ? err.message : 'Unknown error',
  })
})

const server = app.listen(port, () => {
  if (!hasAnyProvider) {
    console.warn(
      `Warning: No LLM provider API keys configured. ${COPILOT_BASE_PATH} will reject requests with 503 until at least one of OPENAI_API_KEY, ANTHROPIC_API_KEY, or GOOGLE_API_KEY is set.`
    )
  }
  console.log(`ExplorViz AI chat service listening on port ${port}.`)
  console.log(`Available providers: ${hasAnyProvider ? providers.map(({id}) => id).join(', ') : '(none)'}`)
})

const shutdown = (signal: string) => {
  console.log(`Received ${signal}, shutting down gracefully...`)
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
