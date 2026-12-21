import { NextResponse } from 'next/server'
import { z } from 'zod'
import { generateJson } from '@/lib/llm/client'
import { profileToText } from '@/lib/fit/inputs'
import { authUser, loadProfile } from '@/lib/roles/load'
import { roleProfile, suggestCerts } from '@/lib/roles/profile'
import { PROJECTS_SYSTEM, cleanProjects, projectsSchema } from '@/lib/roles/projects'

export const maxDuration = 60

const bodySchema = z.object({ title: z.string().trim().min(2).max(80) })

export async function POST(request: Request) {
  const { supabase, userId } = await authUser()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'Invalid role' }, { status: 400 })

  const profile = await loadProfile(supabase, userId)
  if (!profile) return NextResponse.json({ error: 'Complete your profile first' }, { status: 400 })

  let role
  try {
    role = await roleProfile(supabase, body.data.title, profileToText(profile))
  } catch (e) {
    console.error('Role profile failed:', e)
    return NextResponse.json({ error: 'Could not build the plan. Try again in a minute.' }, { status: 502 })
  }
  const certs = suggestCerts(role.missing)

  let projects: ReturnType<typeof cleanProjects> = []
  let projectsFailed = false
  if (role.missing.length > 0) {
    try {
      const raw = await generateJson({
        system: PROJECTS_SYSTEM,
        user: [
          `TARGET ROLE: ${body.data.title}`,
          `SKILLS SIMILAR JOBS ASK FOR: ${role.skills.map((s) => `${s.skill}${s.have ? ' (student has it)' : ''}`).join(', ')}`,
          `MISSING SKILLS: ${role.missing.slice(0, 10).join(', ')}`,
          `PROJECTS THE STUDENT ALREADY BUILT: ${profile.projects.map((p) => `${p.name} [${p.tech.join(', ')}]`).join('; ') || 'none listed'}`,
        ].join('\n'),
        schema: projectsSchema,
      })
      projects = cleanProjects(raw, new Set(role.skills.map((s) => s.skill)), new Set(role.missing))
    } catch (e) {
      console.error('Project ideas failed:', e)
      projectsFailed = true
    }
  }

  return NextResponse.json({ role, certs, projects, projectsFailed, lowEvidence: role.jobsUsed < 4 })
}