import { END, START, MemorySaver, StateGraph, interrupt } from '@langchain/langgraph'
import type { BaseCheckpointSaver } from '@langchain/langgraph'
import { PostgresSaver } from '@langchain/langgraph-checkpoint-postgres'
import pg from 'pg'
import type { RunnableConfig } from '@langchain/core/runnables'
import type { SupabaseClient } from '@supabase/supabase-js'
import { embedQuery } from '@/lib/rag/embed'
import { generateJson } from '@/lib/llm/client'
import { profileToText } from '@/lib/fit/inputs'
import { loadProfile } from '@/lib/roles/load'
import { roleProfile, suggestCerts } from '@/lib/roles/profile'
import { TAILOR_SYSTEM } from '@/lib/tailor/prompt'
import { tailorSchema } from '@/lib/tailor/schema'
import { buildTailored, indexedProfile, loadVocab } from '@/lib/tailor/build'
import { getFit } from './fit'
import { AgentState, type JobHit, type RoleGap, type S, type Scored, type Tailored } from './state'

const MAX_JOBS = 6 // jobs per run (keeps free-tier model calls low)
const MAX_TAILOR = 3 // resumes per run
const TAILOR_MIN = 55 // score (0-100) from which a job is worth tailoring for
const MAX_ATTEMPTS = 2

const g = globalThis as unknown as { __agentSaver?: Promise<BaseCheckpointSaver> }

// Use durable checkpoints in deployed environments; local development can stay in memory.
function getSaver(): Promise<BaseCheckpointSaver> {
  if (!g.__agentSaver) {
    g.__agentSaver = (async () => {
      const url = process.env.DATABASE_URL
      if (!url) return new MemorySaver()
      const pool = new pg.Pool({ connectionString: url, max: 3, ssl: { rejectUnauthorized: false } })
      const saver = new PostgresSaver(pool, undefined, { schema: 'langgraph' })
      await saver.setup()
      return saver
    })().catch((error) => {
      g.__agentSaver = undefined
      throw error
    })
  }
  return g.__agentSaver
}

export async function buildGraph(supabase: SupabaseClient) {
  const checkpointer = await getSaver()
  async function plan(s: S): Promise<Partial<S>> {
    let roles = s.roles
    if (!roles.length) {
      const { data } = await supabase.from('desired_roles').select('*').eq('user_id', s.userId).limit(30)
      roles = [
        ...new Set(
          ((data ?? []) as Record<string, unknown>[])
            .map((r) => String(r.title ?? r.role ?? r.name ?? '').trim())
            .filter(Boolean)
        ),
      ].slice(0, 3)
    }
    if (!roles.length) return { roles, notes: ['You have no saved roles yet. Add some first.'] }

    // Memory: skip jobs from earlier approved runs
    const { data: runs } = await supabase
      .from('agent_runs')
      .select('result')
      .eq('user_id', s.userId)
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(5)
    const skip = (runs ?? []).flatMap((r) => ((r.result as { jobIds?: string[] })?.jobIds ?? []) as string[])
    return { roles, skipJobIds: skip }
  }

  async function search(s: S): Promise<Partial<S>> {
    const skip = new Set(s.skipJobIds)
    const found = new Map<string, JobHit>()
    for (const title of s.roles) {
      const embedding = await embedQuery(title)
      const { data, error } = await supabase.rpc('match_jobs', {
        query_embedding: embedding, match_count: 8, p_type: null, p_location: null,
      })
      if (error) throw error
      for (const h of (data ?? []) as Record<string, unknown>[]) {
        const id = String(h.id)
        if (skip.has(id)) continue
        const hit: JobHit = {
          id,
          title: String(h.title),
          company: String(h.company),
          location: (h.location as string | null) ?? null,
          similarity: Number(h.similarity ?? 0),
        }
        const prev = found.get(id)
        if (!prev || hit.similarity > prev.similarity) found.set(id, hit)
      }
    }
    const jobs = [...found.values()].sort((a, b) => b.similarity - a.similarity).slice(0, MAX_JOBS)
    return { jobs, notes: jobs.length ? [] : ['No new matching jobs found.'] }
  }

  async function score(s: S): Promise<Partial<S>> {
    const scored: Scored[] = []
    for (const j of s.jobs) {
      const fit = await getFit(supabase, s.userId, j.id)
      scored.push({
        ...j,
        score: fit?.score ?? null,
        band: fit?.band ?? null,
        summary: fit?.summary ?? null,
        missing: fit?.missing ?? [],
      })
    }
    scored.sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    const unscored = scored.filter((j) => j.score === null).length
    return {
      scored,
      notes: unscored ? [`${unscored} job(s) have no saved fit score yet. Open them and check fit to score them.`] : [],
    }
  }

  async function tailor(s: S): Promise<Partial<S>> {
    const profile = await loadProfile(supabase, s.userId)
    if (!profile) throw new Error('Profile not completed')
    const vocab = await loadVocab(supabase, profile.skills)

    const targets = s.scored
      .filter((j) => (j.score ?? -1) >= TAILOR_MIN)
      .slice(0, MAX_TAILOR)
      .filter((j) => {
        const t = s.tailored[j.id]
        return !t || t.retry
      })

    const out: Record<string, Tailored> = {}
    const notes: string[] = []
    for (const j of targets) {
      const { data: job } = await supabase.from('jobs').select('title, company, jd_text').eq('id', j.id).maybeSingle()
      if (!job) continue
      try {
        const raw = await generateJson({
          system: TAILOR_SYSTEM,
          user: [
            `JOB TITLE: ${job.title}`,
            `COMPANY: ${job.company}`,
            `\nJOB DESCRIPTION:\n${(job.jd_text ?? '').slice(0, 6000)}`,
            `\nCANDIDATE PROFILE:\n${indexedProfile(profile)}`,
          ].join('\n'),
          schema: tailorSchema,
        })
        const { resume, report } = buildTailored(raw, profile, vocab)
        out[j.id] = {
          jobId: j.id,
          title: job.title,
          company: job.company,
          resume,
          report,
          attempts: (s.tailored[j.id]?.attempts ?? 0) + 1,
          retry: false,
          flagged: false,
        }
      } catch (e) {
        console.error('Agent tailoring failed for', j.id, e)
        notes.push(`Could not tailor a resume for ${job.title} at ${job.company}.`)
      }
    }
    return { tailored: out, notes }
  }

  // Self-check: if the fact check rejected most rewrites, try again, then flag it.
  async function verify(s: S): Promise<Partial<S>> {
    const upd: Record<string, Tailored> = {}
    const notes: string[] = []
    for (const t of Object.values(s.tailored)) {
      const total = t.report.rewritten + t.report.rejected.length
      const bad = total >= 2 && t.report.rejected.length / total > 0.5
      if (bad && t.attempts < MAX_ATTEMPTS) {
        upd[t.jobId] = { ...t, retry: true }
        notes.push(`Retrying the resume for ${t.title}: the fact check rejected most rewrites.`)
      } else if (bad) {
        upd[t.jobId] = { ...t, retry: false, flagged: true }
        notes.push(`The resume for ${t.title} still had many rejected rewrites. Review it carefully.`)
      } else if (t.retry) {
        upd[t.jobId] = { ...t, retry: false }
      }
    }
    return { tailored: upd, notes }
  }

  async function gaps(s: S): Promise<Partial<S>> {
    const profile = await loadProfile(supabase, s.userId)
    if (!profile) return {}
    const text = profileToText(profile)
    const out: RoleGap[] = []
    for (const title of s.roles) {
      try {
        const rp = await roleProfile(supabase, title, text)
        out.push({ role: title, basedOn: rp.jobsUsed, missing: rp.missing.slice(0, 8), certs: suggestCerts(rp.missing, 3) })
      } catch (e) {
        console.error('Agent gap analysis failed for', title, e)
      }
    }
    return { gaps: out }
  }

  // No side effects before interrupt(): this node runs again from the top when resumed.
  async function approve(s: S): Promise<Partial<S>> {
    const decision = interrupt({
      shortlist: s.scored,
      tailored: Object.values(s.tailored),
      gaps: s.gaps,
      notes: s.notes,
    }) as { approve?: boolean; jobIds?: string[] } | null
    return { approved: !!decision?.approve, approvedIds: decision?.approve ? decision.jobIds ?? [] : [] }
  }

  async function save(s: S, config: RunnableConfig): Promise<Partial<S>> {
    const ids = new Set(s.approvedIds)
    const approvedJobs = s.scored.filter((j) => ids.has(j.id))
    const tailored = Object.values(s.tailored).filter((t) => ids.has(t.jobId))
    const status = s.approved ? 'approved' : 'discarded'
    const notes: string[] = []
    const result = {
      jobIds: approvedJobs.map((j) => j.id),
      roles: s.roles,
      tailored: tailored.map((t) => ({ jobId: t.jobId, title: t.title, company: t.company, resume: t.resume })),
      gaps: s.gaps,
    }
    const { error } = await supabase.from('agent_runs').insert({
      user_id: s.userId,
      thread_id: String(config.configurable?.thread_id ?? ''),
      status,
      result,
    })
    if (error) {
      console.error('Saving agent run failed:', error)
      notes.push('Could not save this run to your history.')
    }
    return {
      report: {
        status,
        roles: s.roles,
        approved: approvedJobs.map((j) => ({ id: j.id, title: j.title, company: j.company, score: j.score })),
        tailored,
        gaps: s.gaps,
        notes: [...s.notes, ...notes],
      },
      notes,
    }
  }

  const afterPlan = (s: S) => (s.roles.length ? 'search' : 'end')
  const afterScore = (s: S) => (s.scored.some((j) => (j.score ?? -1) >= TAILOR_MIN) ? 'tailor' : 'find_gaps')
  const afterVerify = (s: S) => (Object.values(s.tailored).some((t) => t.retry) ? 'tailor' : 'find_gaps')

  return new StateGraph(AgentState)
    .addNode('plan', plan)
    .addNode('search', search)
    .addNode('score', score)
    .addNode('tailor', tailor)
    .addNode('verify', verify)
    .addNode('find_gaps', gaps)
    .addNode('approve', approve)
    .addNode('save', save)
    .addEdge(START, 'plan')
    .addConditionalEdges('plan', afterPlan, { search: 'search', end: END })
    .addEdge('search', 'score')
    .addConditionalEdges('score', afterScore, { tailor: 'tailor', find_gaps: 'find_gaps' })
    .addEdge('tailor', 'verify')
    .addConditionalEdges('verify', afterVerify, { tailor: 'tailor', find_gaps: 'find_gaps' })
    .addEdge('find_gaps', 'approve')
    .addEdge('approve', 'save')
    .addEdge('save', END)
    .compile({ checkpointer })
}

export type AgentGraph = Awaited<ReturnType<typeof buildGraph>>
