import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { generateJson } from '@/lib/llm/client'
import { roleSuggestionsSchema } from '@/lib/llm/schemas'
import { ROLES_SYSTEM } from '@/lib/llm/prompts/roles'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  const userId = auth?.claims?.sub
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const refresh = body?.refresh === true

  const { data: profile } = await supabase
    .from('profiles')
    .select('skills, education, experience, projects, certifications, job_types, suggested_roles')
    .eq('user_id', userId)
    .maybeSingle()
  if (!profile) {
    return NextResponse.json({ error: 'Complete your profile first' }, { status: 404 })
  }

  const cached = profile.suggested_roles
  if (!refresh && Array.isArray(cached) && cached.length > 0) {
    return NextResponse.json({ roles: cached, cached: true })
  }

  const summary = JSON.stringify({
    education: profile.education,
    experience: profile.experience,
    projects: profile.projects,
    skills: profile.skills,
    certifications: profile.certifications,
    looking_for: profile.job_types,
  })

  let roles
  try {
    const result = await generateJson({
      system: ROLES_SYSTEM,
      user: `CANDIDATE PROFILE (JSON):\n${summary}`,
      schema: roleSuggestionsSchema,
    })
    roles = result.roles
  } catch (e) {
    console.error('Role suggestion failed:', e)
    return NextResponse.json({ error: 'Could not generate suggestions. Try again.' }, { status: 502 })
  }

  await supabase.from('profiles').update({ suggested_roles: roles }).eq('user_id', userId)
  return NextResponse.json({ roles })
}