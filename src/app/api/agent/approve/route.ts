import { NextResponse } from 'next/server'
import { Command } from '@langchain/langgraph'
import { z } from 'zod'
import { authUser } from '@/lib/roles/load'
import { buildGraph } from '@/lib/agent/graph'
import { streamRun } from '@/lib/agent/stream'

export const maxDuration = 60

const bodySchema = z.object({
  threadId: z.string().uuid(),
  approve: z.boolean(),
  jobIds: z.array(z.string().uuid()).max(10),
})

export async function POST(request: Request) {
  const { supabase, userId } = await authUser()
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  const body = bodySchema.safeParse(await request.json().catch(() => null))
  if (!body.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

  const graph = await buildGraph(supabase)
  const snap = await graph.getState({ configurable: { thread_id: body.data.threadId } })
  if (!snap.values?.userId) {
    return NextResponse.json({ error: 'This run expired. Start a new one.' }, { status: 404 })
  }
  if (snap.values.userId !== userId) return NextResponse.json({ error: 'Not allowed' }, { status: 403 })

  return streamRun(
    graph,
    new Command({ resume: { approve: body.data.approve, jobIds: body.data.jobIds } }),
    body.data.threadId
  )
}
