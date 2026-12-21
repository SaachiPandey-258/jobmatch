import type { AgentGraph } from './graph'

function info(node: string, update: Record<string, unknown> | undefined): string {
  if (!update) return ''
  if (node === 'plan' && Array.isArray(update.roles)) return `Roles: ${(update.roles as string[]).join(', ')}`
  if (node === 'search' && Array.isArray(update.jobs)) return `${(update.jobs as unknown[]).length} jobs found`
  if (node === 'score' && Array.isArray(update.scored)) {
    const n = (update.scored as { score: number | null }[]).filter((j) => j.score !== null).length
    return `${n} of ${(update.scored as unknown[]).length} have a saved fit score`
  }
  if (node === 'tailor' && update.tailored) return `${Object.keys(update.tailored as object).length} resume(s) drafted`
  return ''
}

export function streamRun(graph: AgentGraph, input: unknown, threadId: string) {
  const cfg = { configurable: { thread_id: threadId } }
  const enc = new TextEncoder()

  const body = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + '\n'))
      try {
        const stream = await graph.stream(input as never, { ...cfg, streamMode: 'updates' })
        for await (const chunk of stream) {
          for (const [node, update] of Object.entries(chunk as Record<string, unknown>)) {
            if (node === '__interrupt__') continue
            send({ type: 'step', node, info: info(node, update as Record<string, unknown> | undefined) })
          }
        }
        const snap = await graph.getState(cfg)
        if (snap.next.length > 0) {
          const payload = snap.tasks.flatMap((t) => t.interrupts ?? [])[0]?.value
          send({ type: 'interrupt', threadId, payload })
        } else {
          send({ type: 'done', report: snap.values.report, notes: snap.values.notes })
        }
      } catch (e) {
        console.error('Agent run failed:', e)
        send({ type: 'error', message: 'The agent run failed. Try again in a minute.' })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(body, {
    headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' },
  })
}