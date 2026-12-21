import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { sha256 } from '@/lib/resume/hash'

const bodySchema = z.object({
  title: z.string().trim().min(2).max(150),
  company: z.string().trim().max(150).optional().default(''),
  type: z.enum(['internship', 'full_time', 'other']),
  jd_text: z.string().trim().min(200, 'Paste the full description').max(20000),
  apply_url: z
    .string()
    .trim()
    .max(500)
    .refine((u) => u === '' || /^https?:\/\//i.test(u), 'Link must start with http:// or https://')
    .optional()
    .default(''),
})

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  const userId = auth?.claims?.sub
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' }, { status: 400 })
  }
  const { title, company, type, jd_text, apply_url } = parsed.data

  const externalId = sha256(`${userId}:${jd_text}`)
  const { data: existing } = await supabase
    .from('jobs')
    .select('id')
    .eq('source', 'pasted')
    .eq('external_id', externalId)
    .maybeSingle()
  if (existing) return NextResponse.json({ id: existing.id })

  const { data, error } = await supabase
    .from('jobs')
    .insert({
      source: 'pasted',
      external_id: externalId,
      user_id: userId,
      company: company || 'Pasted job',
      title,
      type,
      jd_text,
      apply_url,
    })
    .select('id')
    .single()
  if (error) {
    console.error(error)
    return NextResponse.json({ error: 'Could not save the job' }, { status: 500 })
  }
  return NextResponse.json({ id: data.id })
}