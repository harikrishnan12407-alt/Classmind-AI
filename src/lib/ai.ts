import { supabase } from './supabase'

export type AIAction = 'notes' | 'summary' | 'questions' | 'tutor' | 'revision'

/**
 * Calls a Supabase Edge Function named `classmind-ai`.
 * Configure the function and provider secret on the server; never expose an AI key in Vite env.
 */
export async function runAI(action: AIAction, input: Record<string, unknown>) {
  if (!supabase) throw new Error('Connect Supabase first. Add the project URL and publishable/anon key to .env.')
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Please sign in before using AI features.')
  const functionsUrl = import.meta.env.VITE_FUNCTIONS_URL as string | undefined
  if (!functionsUrl) throw new Error('VITE_FUNCTIONS_URL is missing from .env.')
  const response = await fetch(`${functionsUrl}/classmind-ai`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({ action, ...input }),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.error || `AI request failed (${response.status})`)
  return payload
}
