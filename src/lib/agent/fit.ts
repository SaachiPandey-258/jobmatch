import type { SupabaseClient } from '@supabase/supabase-js'
import { findCached, loadFitInputs } from '@/lib/fit/inputs'

export type FitLite = { score: number; band: string; summary: string; missing: string[] }

// Cached scores only for now. Live scoring gets wired in here once the fit route is shared.
export async function getFit(supabase: SupabaseClient, userId: string, jobId: string): Promise<FitLite | null> {
  const inputs = await loadFitInputs(supabase, userId, jobId)
  if ('error' in inputs) return null
  const c = await findCached(supabase, userId, jobId, inputs.profileHash, inputs.jdHash)
  if (!c) return null
  return {
    score: c.score,
    band: String(c.band),
    summary: String(c.summary ?? ''),
    missing: (c.required_skills?.missing ?? []) as string[],
  }
}