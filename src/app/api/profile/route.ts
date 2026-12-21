import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { educationSchema, experienceSchema, projectSchema } from '@/lib/llm/schemas'

const list = z.array(z.string().trim().min(1).max(60)).max(60)

const bodySchema = z.object({
  full_name: z.string().trim().min(1).max(100),
  education: z.array(educationSchema).max(15),
  experience: z.array(experienceSchema).max(20),
  projects: z.array(projectSchema).max(20),
  skills: list,
  certifications: z.array(z.string().trim().min(1).max(200)).max(40),
  locations: list,
  work_modes: z.array(z.enum(['onsite', 'hybrid', 'remote'])),
  job_types: z.array(z.enum(['internship', 'full_time'])).min(1),
  min_stipend: z.number().int().min(0).nullable(),
})

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  const userId = auth?.claims?.sub
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    console.error(parsed.error.flatten())
    return NextResponse.json({ error: 'Please check the form fields' }, { status: 400 })
  }

  const { error } = await supabase.from('profiles').upsert({
    user_id: userId,
    ...parsed.data,
    onboarded: true,
    suggested_roles: [],
    updated_at: new Date().toISOString(),
  })
  if (error) {
    console.error(error)
    return NextResponse.json({ error: 'Could not save your profile' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}