import { NextResponse } from 'next/server'
import { z } from 'zod'
import { generateJson } from '@/lib/llm/client'
import { profileToText } from '@/lib/fit/inputs'
import { authUser, loadProfile } from '@/lib/roles/load'
import { roleProfile } from '@/lib/roles/profile'
import { TAILOR_SYSTEM } from '@/lib/tailor/prompt'
import { tailorSchema } from '@/lib/tailor/schema'
import { buildTailored, indexedProfile, loadVocab } from '@/lib/tailor/build'

export const maxDuration = 60

const bodySchema = z.object({ title: z.string().trim().min(2).max(80) })

export async function POST(request: Request) {
  const { supabase, userId, header } = await authUser()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'Invalid role' }, { status: 400 })

  const profile = await loadProfile(supabase, userId)
  if (!profile) return NextResponse.json({ error: 'Complete your profile first' }, { status: 400 })

  try {
    const role = await roleProfile(supabase, body.data.title, profileToText(profile))
    const raw = await generateJson({
      system: TAILOR_SYSTEM,
      user: [
        `JOB TITLE: ${body.data.title}`,
        `\nJOB DESCRIPTION:\nThis is a role profile built from ${role.jobsUsed} similar postings, not one specific job.`,
        `Example titles: ${role.sampleTitles.join('; ')}`,
        `Skills most often asked for: ${role.skills.map((s) => `${s.skill} (${s.jobs} postings)`).join(', ')}`,
        `\nCANDIDATE PROFILE:\n${indexedProfile(profile)}`,
      ].join('\n'),
      schema: tailorSchema,
    })
    const vocab = await loadVocab(supabase, profile.skills)
    return NextResponse.json({ result: buildTailored(raw, profile, vocab), header })
  } catch (e) {
    console.error('Role tailoring failed:', e)
    return NextResponse.json({ error: 'Could not generate the resume. Try again in a minute.' }, { status: 502 })
  }
}