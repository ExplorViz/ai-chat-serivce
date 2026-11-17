function parsePositiveInt(
  name: string,
  raw: string | undefined,
  fallback: number,
  max = Number.MAX_SAFE_INTEGER
): number {
  if (!raw) return fallback
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed) || parsed <= 0 || parsed > max) {
    console.warn(`Invalid ${name} "${raw}" – falling back to default ${fallback}.`)
    return fallback
  }
  return parsed
}

function parseBoolean(raw: string | undefined): boolean {
  return ['1', 'true', 'yes', 'on'].includes((raw ?? '').trim().toLowerCase())
}

function trimmedOrUndefined(value: string | undefined): string | undefined {
  if (!value) return undefined
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export const port = parsePositiveInt('PORT', process.env.PORT, 4300, 65535)
export const openaiApiKey = trimmedOrUndefined(process.env.OPENAI_API_KEY)
export const googleApiKey = trimmedOrUndefined(process.env.GOOGLE_API_KEY)
export const anthropicApiKey = trimmedOrUndefined(process.env.ANTHROPIC_API_KEY)
/** Logs CopilotKit runtime lifecycle and AG-UI events to the console. */
export const debug = parseBoolean(process.env.COPILOTKIT_DEBUG)

/**
 * Output token cap per model call. Current reasoning models spend part of it
 * on thinking, so the providers' fallback of a few thousand tokens can cut
 * answers short.
 */
export const maxOutputTokens = parsePositiveInt('MAX_OUTPUT_TOKENS', process.env.MAX_OUTPUT_TOKENS, 16000)

export const allowedOrigins = trimmedOrUndefined(process.env.ALLOWED_ORIGINS)
  ?.split(',')
  .map((entry) => entry.trim())
  .filter((entry) => entry.length > 0)
