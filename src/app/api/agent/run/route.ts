import { NextResponse } from 'next/server'
import { z } from 'zod'
import { authUser } from '@/lib/roles/load'
import { buildGraph } from '@/lib/agent/graph'
import { streamRun } from '@/lib/agent/stream'

export const maxDuration = 300

const bodySchema = z.object({ roles: z.array(z.string().trim().min(2).max(80)).max(3).optional() })

export async function POST(request: Request) {
  const { supabase, userId } = await authUser()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const body = bodySchema.safeParse(await request.json().catch(() => ({})))
  const roles = body.success ? body.data.roles ?? [] : []
  return streamRun(await buildGraph(supabase), { userId, roles }, crypto.randomUUID())
}
