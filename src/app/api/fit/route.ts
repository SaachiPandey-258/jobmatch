import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { generateJson } from '@/lib/llm/client'
import { fitSchema } from '@/lib/llm/schemas'
import { FIT_SYSTEM } from '@/lib/llm/prompts/fit'
import { findCached, loadFitInputs } from '@/lib/fit/inputs'
import { buildResult } from '@/lib/fit/score'

const idSchema = z.string().uuid()

async function auth() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return { supabase, userId: data?.claims?.sub }
}

// Returns a saved score if there is one. Never calls Gemini.
export async function GET(request: Request) {
  const { supabase, userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const jobId = idSchema.safeParse(new URL(request.url).searchParams.get('jobId'))
  if (!jobId.success) return NextResponse.json({ error: 'Invalid job' }, { status: 400 })

  const inputs = await loadFitInputs(supabase, userId, jobId.data)
  if ('error' in inputs) return NextResponse.json({ error: inputs.error }, { status: inputs.status })

  const cached = await findCached(supabase, userId, jobId.data, inputs.profileHash, inputs.jdHash)
  return NextResponse.json({ result: cached })
}

export async function POST(request: Request) {
  const { supabase, userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const body = await request.json().catch(() => null)
  const jobId = idSchema.safeParse(body?.jobId)
  if (!jobId.success) return NextResponse.json({ error: 'Invalid job' }, { status: 400 })

  const inputs = await loadFitInputs(supabase, userId, jobId.data)
  if ('error' in inputs) return NextResponse.json({ error: inputs.error }, { status: inputs.status })

  const cached = await findCached(supabase, userId, jobId.data, inputs.profileHash, inputs.jdHash)
  if (cached) return NextResponse.json({ result: cached, cached: true })

  let raw
  try {
    raw = await generateJson({
      system: FIT_SYSTEM,
      user: [
        `JOB TITLE: ${inputs.job.title}`,
        `COMPANY: ${inputs.job.company}`,
        `TYPE: ${inputs.job.type}`,
        `\nJOB DESCRIPTION:\n${inputs.job.jd_text.slice(0, 12000)}`,
        `\nCANDIDATE PROFILE:\n${inputs.profileText}`,
      ].join('\n'),
      schema: fitSchema,
    })
  } catch (e) {
    console.error('Fit scoring failed:', e)
    return NextResponse.json({ error: 'Scoring failed. Try again in a minute.' }, { status: 502 })
  }

  const result = buildResult(raw, inputs.profileText)

  const { error } = await supabase.from('fit_scores').upsert(
    {
      user_id: userId,
      job_id: jobId.data,
      profile_hash: inputs.profileHash,
      jd_hash: inputs.jdHash,
      score: result.score,
      result,
    },
    { onConflict: 'user_id,job_id,profile_hash,jd_hash' }
  )
  if (error) console.error('Could not cache fit score:', error)

  return NextResponse.json({ result })
}