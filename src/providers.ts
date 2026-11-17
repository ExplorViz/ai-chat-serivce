import {BuiltInAgent} from '@copilotkit/runtime/v2'
import {anthropicApiKey, googleApiKey, maxOutputTokens, openaiApiKey} from './env'

export interface ProviderModel {
  /** Model id as the provider's API names it, e.g. `gpt-6-luna`. */
  id: string
  /** Label shown in the frontend model dropdown. */
  name: string
  /** CopilotKit agent id that serves this model. */
  agentId: string
}

export interface Provider {
  id: string
  name: string
  models: ProviderModel[]
}

interface ModelDefinition {
  id: string
  name: string
}

interface ProviderDefinition {
  id: 'openai' | 'anthropic' | 'google'
  name: string
  apiKey: string | undefined
  models: ModelDefinition[]
}

// Keep each list ordered from most capable to cheapest. The first configured
// provider's first model is the frontend's default selection.
const PROVIDER_DEFINITIONS: ProviderDefinition[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    apiKey: openaiApiKey,
    models: [
      {id: 'gpt-6-astra', name: 'GPT-6 Astra'},
      {id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol'},
      {id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra'},
      {id: 'gpt-6-luna', name: 'GPT-6 Luna'},
    ],
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    apiKey: anthropicApiKey,
    models: [
      {id: 'claude-opus-5-5', name: 'Claude Opus 5.5'},
      {id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5'},
      {id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5'},
    ],
  },
  {
    id: 'google',
    name: 'Google',
    apiKey: googleApiKey,
    models: [
      {id: 'gemini-4-carbon', name: 'Gemini 4 Carbon'},
      {id: 'gemini-4-argon', name: 'Gemini 4 Argon'},
      {id: 'gemini-4-hydrogen', name: 'Gemini 4 Hydrogen'},
      {id: 'gemini-3.8-flash', name: 'Gemini 3.8 Flash'},
    ],
  },
]

/** Agent ids appear in URL paths (`/copilot/agent/<id>/run`), so avoid `/`. */
export function toAgentId(providerId: string, modelId: string): string {
  return `${providerId}-${modelId}`
}

const configuredDefinitions = PROVIDER_DEFINITIONS.filter(
  (definition): definition is ProviderDefinition & {apiKey: string} => Boolean(definition.apiKey)
)

export const providers: Provider[] = configuredDefinitions.map(({id, name, models}) => ({
  id,
  name,
  models: models.map((model) => ({...model, agentId: toAgentId(id, model.id)})),
}))

export const hasAnyProvider = providers.length > 0

/**
 * One BuiltInAgent per provider/model. The frontend picks the model by naming
 * the matching agent id, so no per-request runtime or routing headers are
 * needed.
 */
export function createAgents(): Record<string, BuiltInAgent> {
  const agents: Record<string, BuiltInAgent> = {}
  for (const {id: providerId, apiKey, models} of configuredDefinitions) {
    for (const model of models) {
      agents[toAgentId(providerId, model.id)] = new BuiltInAgent({
        model: `${providerId}/${model.id}`,
        apiKey,
        maxOutputTokens,
      })
    }
  }
  return agents
}
