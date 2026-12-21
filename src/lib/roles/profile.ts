import type { SupabaseClient } from '@supabase/supabase-js'
import { embedQuery } from '@/lib/rag/embed'
import { atsCoverage } from '@/lib/fit/score'
import { expand } from '@/lib/gaps/expand'
import catalogue from '../../../data/certifications.json'

export type Cert = { name: string; provider: string; level: string; skills: string[] }

export type RoleProfile = {
  title: string
  family: string | null
  jobsUsed: number
  sampleTitles: string[]
  skills: { skill: string; jobs: number; have: boolean }[]
  missing: string[]
}

export async function roleProfile(supabase: SupabaseClient, title: string, profileText: string): Promise<RoleProfile> {
  const empty: RoleProfile = { title, family: null, jobsUsed: 0, sampleTitles: [], skills: [], missing: [] }
  const embedding = await embedQuery(title)
  const { data: hits, error } = await supabase.rpc('match_jobs', {
    query_embedding: embedding, match_count: 12, p_type: null, p_location: null,
  })
  if (error) throw error
  const found = (hits ?? []) as { id: string; title: string }[]
  if (!found.length) return empty
  const ids = found.map((h) => h.id)

  const [{ data: rows }, { data: fams }] = await Promise.all([
    supabase.from('job_skills').select('job_id, skill').in('job_id', ids),
    supabase.from('jobs').select('role_family').in('id', ids),
  ])

  const perSkill = new Map<string, Set<string>>()
  for (const r of (rows ?? []) as { job_id: string; skill: string }[]) {
    if (!perSkill.has(r.skill)) perSkill.set(r.skill, new Set())
    perSkill.get(r.skill)!.add(r.job_id)
  }
  const all = [...perSkill.entries()].map(([skill, s]) => ({ skill, jobs: s.size })).sort((a, b) => b.jobs - a.jobs)
  let top = all.filter((s) => s.jobs >= 2)
  if (top.length < 5) top = all.slice(0, 10)
  top = top.slice(0, 20)

  const famCount = new Map<string, number>()
  for (const f of (fams ?? []) as { role_family: string | null }[]) {
    if (f.role_family) famCount.set(f.role_family, (famCount.get(f.role_family) ?? 0) + 1)
  }
  const family = [...famCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null

  const { matched } = atsCoverage(top.map((t) => t.skill), expand(profileText))
  const have = new Set(matched)
  const skills = top.map((t) => ({ ...t, have: have.has(t.skill) }))

  return {
    title,
    family,
    jobsUsed: ids.length,
    sampleTitles: found.slice(0, 5).map((h) => h.title),
    skills,
    missing: skills.filter((s) => !s.have).map((s) => s.skill),
  }
}

// Matched by code from the catalogue. The model never names certifications.
export function suggestCerts(missing: string[], limit = 4) {
  const miss = new Set(missing)
  return (catalogue as Cert[])
    .map((c) => ({ cert: c, covers: c.skills.filter((s) => miss.has(s)) }))
    .filter((x) => x.covers.length > 0)
    .sort((a, b) => b.covers.length - a.covers.length)
    .slice(0, limit)
    .map((x) => ({ name: x.cert.name, provider: x.cert.provider, level: x.cert.level, covers: x.covers }))
}