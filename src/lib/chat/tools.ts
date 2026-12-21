import { Type, type FunctionDeclaration } from '@google/genai'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { findCached, loadFitInputs, profileToText } from '@/lib/fit/inputs'
import { embedQuery } from '@/lib/rag/embed'
import { roleProfile, suggestCerts } from '@/lib/roles/profile'

export type Proposal = { title: string; type: 'internship' | 'full_time'; reason: string }

export type ChatCtx = {
  supabase: SupabaseClient
  userId: string
  seenJobs: Map<string, { title: string; company: string }>
  proposals: Proposal[]
}

export const declarations: FunctionDeclaration[] = [
  {
    name: 'search_jobs',
    description:
      'Keyword search over active India jobs and internships. Matches ANY of the words in title, company or description and ranks by how many match. Use for exact keywords, companies or filters. Returns up to 10 jobs with ids.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING, description: 'Keywords, e.g. "python data"' },
        location: { type: Type.STRING, description: 'City, e.g. "Bengaluru"' },
        type: { type: Type.STRING, enum: ['internship', 'full_time'] },
        work_mode: { type: Type.STRING, description: 'remote, hybrid or onsite' },
        limit: { type: Type.INTEGER, description: 'Default 8, max 10' },
      },
    },
  },
  {
    name: 'semantic_search_jobs',
    description:
      'Find jobs by meaning, not exact words. Use for "jobs like X", vague interests, or "roles that fit my background". Set use_profile=true to match against the user\'s resume. Use search_jobs instead for exact keywords or filters.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        text: { type: Type.STRING, description: 'What the user is looking for, in plain words' },
        use_profile: { type: Type.BOOLEAN, description: "Also match against the user's resume" },
        type: { type: Type.STRING, enum: ['internship', 'full_time'] },
        location: { type: Type.STRING },
        limit: { type: Type.INTEGER, description: 'Default 8, max 10' },
      },
    },
  },
  {
    name: 'get_job',
    description:
      'Get one job in full, plus the saved fit score if the user already checked it. Does not compute a new score.',
    parameters: {
      type: Type.OBJECT,
      properties: { job_id: { type: Type.STRING } },
      required: ['job_id'],
    },
  },
  {
    name: 'get_my_profile',
    description:
      "Get the user's resume details (skills, education, experience, projects, certifications) and job preferences.",
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'get_my_roles',
    description: 'Get the roles the user has already saved as desired roles.',
    parameters: { type: Type.OBJECT, properties: {} },
  },
  {
    name: 'propose_role',
    description:
      'Suggest a role for the user to add to their desired roles. This does NOT add it; the user sees an Add button. Max 3 per reply.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        type: { type: Type.STRING, enum: ['internship', 'full_time'] },
        reason: { type: Type.STRING, description: 'One sentence tied to the profile' },
      },
      required: ['title', 'type', 'reason'],
    },
  },
  {
    name: 'get_role_gaps',
    description:
      'For a role the user is interested in: which skills similar tracked jobs ask for most, which the user already has, which are missing, and certifications that cover the missing ones. Use for "what should I learn for X?". Suggest project ideas yourself from the missing skills.',
    parameters: {
      type: Type.OBJECT,
      properties: { role: { type: Type.STRING, description: 'Role title, e.g. "data analyst intern"' } },
      required: ['role'],
    },
  },
]

const searchArgs = z.object({
  query: z.string().max(100).optional(),
  location: z.string().max(60).optional(),
  type: z.enum(['internship', 'full_time']).optional(),
  work_mode: z.string().max(20).optional(),
  limit: z.number().int().min(1).max(10).optional(),
})
const semanticArgs = z.object({
  text: z.string().max(500).optional(),
  use_profile: z.boolean().optional(),
  type: z.enum(['internship', 'full_time']).optional(),
  location: z.string().max(60).optional(),
  limit: z.number().int().min(1).max(10).optional(),
})
const jobArgs = z.object({ job_id: z.string().uuid() })
const proposeArgs = z.object({
  title: z.string().trim().min(2).max(80),
  type: z.enum(['internship', 'full_time']),
  reason: z.string().trim().max(200),
})
const roleArgs = z.object({ role: z.string().trim().min(2).max(80) })

// Keeps user text safe inside PostgREST filter strings
const clean = (s: string) => s.replace(/[,()%*_\\"']/g, ' ').trim()

export async function runTool(name: string, rawArgs: unknown, ctx: ChatCtx): Promise<Record<string, unknown>> {
  try {
    switch (name) {
      case 'search_jobs': {
        const a = searchArgs.parse(rawArgs ?? {})
        let q = ctx.supabase
          .from('jobs')
          .select('id, title, company, location, type, work_mode, jd_text')
          .eq('is_active', true)
          .is('user_id', null)
        if (a.type) q = q.eq('type', a.type)
        if (a.location) q = q.ilike('location', `%${clean(a.location)}%`)
        if (a.work_mode) q = q.ilike('work_mode', `%${clean(a.work_mode)}%`)

        const words = clean(a.query ?? '')
          .split(/\s+/)
          .filter((w) => w.length >= 2)
          .slice(0, 6)
        if (words.length) {
          q = q.or(
            words
              .flatMap((w) => [`title.ilike.%${w}%`, `company.ilike.%${w}%`, `jd_text.ilike.%${w}%`])
              .join(',')
          )
        }

        const { data, error } = await q
          .order('posted_at', { ascending: false, nullsFirst: false })
          .limit(60)
        if (error) throw error

        const ranked = (data ?? [])
          .map((j) => {
            const title = (j.title ?? '').toLowerCase()
            const body = (j.jd_text ?? '').toLowerCase()
            const score = words.reduce(
              (s, w) => s + (title.includes(w.toLowerCase()) ? 3 : 0) + (body.includes(w.toLowerCase()) ? 1 : 0),
              0
            )
            return { j, score }
          })
          .sort((x, y) => y.score - x.score)
          .slice(0, a.limit ?? 8)

        const jobs = ranked.map(({ j }) => {
          ctx.seenJobs.set(j.id, { title: j.title, company: j.company })
          return {
            id: j.id,
            title: j.title,
            company: j.company,
            location: j.location,
            type: j.type,
            work_mode: j.work_mode,
            snippet: (j.jd_text ?? '').slice(0, 300),
          }
        })
        return { count: jobs.length, jobs }
      }

      case 'semantic_search_jobs': {
        const a = semanticArgs.parse(rawArgs ?? {})
        let queryText = a.text?.trim() ?? ''
        if (a.use_profile) {
          const { data: p } = await ctx.supabase
            .from('profiles')
            .select('skills, education, experience, projects, certifications, onboarded')
            .eq('user_id', ctx.userId)
            .maybeSingle()
          if (!p?.onboarded) return { error: 'The user has not completed their profile yet' }
          queryText = `${queryText}\n${profileToText(p as Parameters<typeof profileToText>[0])}`.trim()
        }
        if (!queryText) return { error: 'Provide text or set use_profile' }

        const embedding = await embedQuery(queryText)
        const { data, error } = await ctx.supabase.rpc('match_jobs', {
          query_embedding: embedding,
          match_count: a.limit ?? 8,
          p_type: a.type ?? null,
          p_location: a.location ? clean(a.location) : null,
        })
        if (error) throw error

        const rows = (data ?? []) as Record<string, string>[]
        const jobs = rows.map((j) => {
          ctx.seenJobs.set(j.id, { title: j.title, company: j.company })
          return {
            id: j.id,
            title: j.title,
            company: j.company,
            location: j.location,
            type: j.type,
            work_mode: j.work_mode,
            snippet: j.snippet,
          }
        })
        if (jobs.length === 0) {
          return { count: 0, jobs, note: 'No results. Jobs may not have embeddings yet; try search_jobs.' }
        }
        return { count: jobs.length, jobs }
      }

      case 'get_job': {
        const { job_id } = jobArgs.parse(rawArgs)
        const { data: job } = await ctx.supabase
          .from('jobs')
          .select('id, title, company, location, type, work_mode, deadline, jd_text')
          .eq('id', job_id)
          .maybeSingle()
        if (!job) return { error: 'Job not found' }
        ctx.seenJobs.set(job.id, { title: job.title, company: job.company })

        let fit: Record<string, unknown> | null = null
        const inputs = await loadFitInputs(ctx.supabase, ctx.userId, job_id)
        if (!('error' in inputs)) {
          const c = await findCached(ctx.supabase, ctx.userId, job_id, inputs.profileHash, inputs.jdHash)
          if (c) {
            fit = {
              score_out_of_10: Number((c.score / 10).toFixed(1)),
              band: c.band,
              summary: c.summary,
              missing_required_skills: c.required_skills.missing,
              eligibility_flags: c.eligibility_flags,
            }
          }
        }
        return { job: { ...job, jd_text: (job.jd_text ?? '').slice(0, 5000) }, saved_fit_score: fit }
      }

      case 'get_my_profile': {
        const { data } = await ctx.supabase.from('profiles').select('*').eq('user_id', ctx.userId).maybeSingle()
        if (!data?.onboarded) return { error: 'The user has not completed their profile yet' }
        const prefs = { ...data } as Record<string, unknown>
        for (const k of [
          'user_id', 'suggested_roles', 'onboarded', 'skills', 'education', 'experience',
          'projects', 'certifications', 'created_at', 'updated_at',
        ]) delete prefs[k]
        return {
          resume: profileToText(data as Parameters<typeof profileToText>[0]),
          preferences: prefs,
        }
      }

      case 'get_my_roles': {
        const { data } = await ctx.supabase
          .from('desired_roles')
          .select('*')
          .eq('user_id', ctx.userId)
          .limit(30)
        return { roles: data ?? [] }
      }

      case 'propose_role': {
        const a = proposeArgs.parse(rawArgs)
        if (ctx.proposals.length >= 3) return { error: 'Already proposed 3 roles in this reply' }
        if (!ctx.proposals.some((p) => p.title.toLowerCase() === a.title.toLowerCase())) ctx.proposals.push(a)
        return { ok: true, note: 'The user will see an Add button. It is not added yet.' }
      }

      case 'get_role_gaps': {
        const a = roleArgs.parse(rawArgs)
        const { data: p } = await ctx.supabase
          .from('profiles')
          .select('skills, education, experience, projects, certifications, onboarded')
          .eq('user_id', ctx.userId)
          .maybeSingle()
        if (!p?.onboarded) return { error: 'The user has not completed their profile yet' }
        const rp = await roleProfile(ctx.supabase, a.role, profileToText(p as Parameters<typeof profileToText>[0]))
        return {
          role: rp.title,
          based_on_jobs: rp.jobsUsed,
          example_titles: rp.sampleTitles,
          top_skills: rp.skills.slice(0, 15).map((s) => ({ skill: s.skill, in_jobs: s.jobs, user_has: s.have })),
          missing: rp.missing.slice(0, 10),
          certifications: suggestCerts(rp.missing, 3),
        }
      }

      default:
        return { error: `Unknown tool ${name}` }
    }
  } catch (e) {
    console.error(`Chat tool ${name} failed:`, e)
    return { error: 'That lookup failed' }
  }
}