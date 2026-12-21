import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { generateJson } from '@/lib/llm/client'
import { profileToText } from '@/lib/fit/inputs'
import { sha256 } from '@/lib/resume/hash'
import { TAILOR_SYSTEM } from '@/lib/tailor/prompt'
import { tailorSchema } from '@/lib/tailor/schema'
import { buildTailored, indexedProfile, loadVocab, type Profile } from '@/lib/tailor/build'

export const maxDuration = 60

const TAILOR_VERSION = 'v2' // bump if you change the prompt or checks
const idSchema = z.string().uuid()

type Claims = { sub?: string; email?: string; user_metadata?: { full_name?: string; name?: string } }

async function auth() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const c = (data?.claims ?? {}) as Claims
  return {
    supabase,
    userId: c.sub,
    header: { name: c.user_metadata?.full_name ?? c.user_metadata?.name ?? '', email: c.email ?? '' },
  }
}

async function load(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, jobId: string) {
  const [{ data: prof }, { data: job }] = await Promise.all([
    supabase
      .from('profiles')
      .select('skills, education, experience, projects, certifications, onboarded')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase.from('jobs').select('id, title, company, type, jd_text').eq('id', jobId).maybeSingle(),
  ])
  if (!prof?.onboarded) return { error: 'Complete your profile first', status: 400 }
  if (!job) return { error: 'Job not found', status: 404 }
  const profile: Profile = {
    skills: prof.skills ?? [],
    education: prof.education ?? [],
    experience: prof.experience ?? [],
    projects: prof.projects ?? [],
    certifications: prof.certifications ?? [],
  }
  const profileText = profileToText(profile)
  return {
    job: job as { id: string; title: string; company: string; type: string; jd_text: string },
    profile,
    profileHash: sha256(profileText),
    jdHash: sha256(`${TAILOR_VERSION}:${job.jd_text}`),
  }
}

async function cachedFor(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  jobId: string,
  profileHash: string,
  jdHash: string
) {
  const { data } = await supabase
    .from('tailored_resumes')
    .select('resume, report')
    .eq('user_id', userId)
    .eq('job_id', jobId)
    .eq('profile_hash', profileHash)
    .eq('jd_hash', jdHash)
    .maybeSingle()
  return data ? { resume: data.resume, report: data.report } : null
}

export async function GET(request: Request) {
  const { supabase, userId, header } = await auth()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const jobId = idSchema.safeParse(new URL(request.url).searchParams.get('jobId'))
  if (!jobId.success) return NextResponse.json({ error: 'Invalid job' }, { status: 400 })

  const ctx = await load(supabase, userId, jobId.data)
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })
  const cached = await cachedFor(supabase, userId, jobId.data, ctx.profileHash, ctx.jdHash)
  return NextResponse.json({ result: cached, header })
}

export async function POST(request: Request) {
  const { supabase, userId, header } = await auth()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const body = await request.json().catch(() => null)
  const jobId = idSchema.safeParse(body?.jobId)
  if (!jobId.success) return NextResponse.json({ error: 'Invalid job' }, { status: 400 })

  const ctx = await load(supabase, userId, jobId.data)
  if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

  const cached = await cachedFor(supabase, userId, jobId.data, ctx.profileHash, ctx.jdHash)
  if (cached) return NextResponse.json({ result: cached, header })

  let raw
  try {
    raw = await generateJson({
      system: TAILOR_SYSTEM,
      user: [
        `JOB TITLE: ${ctx.job.title}`,
        `COMPANY: ${ctx.job.company}`,
        `TYPE: ${ctx.job.type}`,
        `\nJOB DESCRIPTION:\n${ctx.job.jd_text.slice(0, 8000)}`,
        `\nCANDIDATE PROFILE:\n${indexedProfile(ctx.profile)}`,
      ].join('\n'),
      schema: tailorSchema,
    })
  } catch (e) {
    console.error('Tailoring failed:', e)
    return NextResponse.json({ error: 'Could not generate the resume. Try again in a minute.' }, { status: 502 })
  }

  const vocab = await loadVocab(supabase, ctx.profile.skills)
  const result = buildTailored(raw, ctx.profile, vocab)

  const { error } = await supabase.from('tailored_resumes').upsert(
    {
      user_id: userId,
      job_id: jobId.data,
      profile_hash: ctx.profileHash,
      jd_hash: ctx.jdHash,
      resume: result.resume,
      report: result.report,
    },
    { onConflict: 'user_id,job_id,profile_hash,jd_hash' }
  )
  if (error) console.error('Could not save tailored resume:', error)

  return NextResponse.json({ result, header })
}
