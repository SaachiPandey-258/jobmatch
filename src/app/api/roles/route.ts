import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const bodySchema = z.object({
  title: z.string().trim().min(2).max(80),
  source: z.enum(['suggested', 'user']).optional(),
})

async function getUserId() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return { supabase, userId: data?.claims?.sub }
}

export async function GET() {
  const { supabase, userId } = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const { data, error } = await supabase
    .from('desired_roles')
    .select('title, source')
    .order('created_at')
  if (error) return NextResponse.json({ error: 'Could not load roles' }, { status: 500 })
  return NextResponse.json({ roles: data })
}

export async function POST(request: Request) {
  const { supabase, userId } = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid role' }, { status: 400 })

  const { error } = await supabase.from('desired_roles').upsert(
    { user_id: userId, title: parsed.data.title, source: parsed.data.source ?? 'user' },
    { onConflict: 'user_id,title', ignoreDuplicates: true }
  )
  if (error) {
    console.error(error)
    return NextResponse.json({ error: 'Could not add role' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const { supabase, userId } = await getUserId()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const parsed = bodySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid role' }, { status: 400 })

  const { error } = await supabase
    .from('desired_roles')
    .delete()
    .eq('user_id', userId)
    .eq('title', parsed.data.title)
  if (error) return NextResponse.json({ error: 'Could not remove role' }, { status: 500 })
  return NextResponse.json({ ok: true })
}