import type { SupabaseClient } from '@supabase/supabase-js'
import { profileToText } from '@/lib/fit/inputs'
import { atsCoverage } from '@/lib/fit/score'
import type { TailorRaw } from './schema'

export type Profile = Parameters<typeof profileToText>[0]

export type TailoredResume = {
  summary: string | null
  skills: string[]
  experience: {
    company: string
    role: string
    start: string | null
    end: string | null
    bullets: { text: string; rewritten: boolean }[]
  }[]
  projects: { name: string; tech: string[]; text: string; rewritten: boolean }[]
  education: Profile['education']
  certifications: string[]
}

export type TailorReport = {
  rewritten: number
  kept_original: number
  rejected: { where: string; reason: string; attempted: string }[]
  keywords: { matched: string[]; missing: string[]; before: number; after: number }
}

// Words that also look like ordinary English; checking them would reject good rewrites
const AMBIGUOUS = new Set(['go', 'r', 'c', 'express', 'spark'])
const GENERIC = new Set([
  'automation', 'testing', 'security', 'analytics', 'data', 'api', 'apis', 'cloud', 'ai',
  'monitoring', 'reporting', 'documentation', 'research', 'strategy', 'communication',
])
const INFLATION = ['led', 'lead', 'leading', 'managed', 'spearheaded', 'owned', 'architected', 'headed', 'directed', 'pioneered', 'oversaw', 'founded']

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const has = (text: string, term: string) =>
  new RegExp(`(^|[^a-z0-9+#])${escapeRe(term)}($|[^a-z0-9+#])`, 'i').test(text)
const numbersIn = (s: string) => (s.match(/\d[\d,.]*%?/g) ?? []).map((x) => x.replace(/[.,]+$/, ''))
const squash = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

export function indexedProfile(p: Profile): string {
  const lines = [`SKILLS: ${p.skills.join(', ')}`, 'EXPERIENCE:']
  p.experience.forEach((e, i) => {
    lines.push(`[${i}] ${e.role} at ${e.company} (${e.start ?? '?'} to ${e.end ?? '?'})`)
    e.bullets.forEach((b, j) => lines.push(`  (${j}) ${b}`))
  })
  lines.push('PROJECTS:')
  p.projects.forEach((pr, i) => lines.push(`[${i}] ${pr.name} [${pr.tech.join(', ')}]: ${pr.description}`))
  return lines.join('\n')
}

// Vocabulary of skill terms: everything seen in tracked job postings plus the candidate's own skills
export async function loadVocab(supabase: SupabaseClient, own: string[]): Promise<string[]> {
  const set = new Set<string>(own.map((s) => s.toLowerCase().trim()).filter(Boolean))
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase.from('job_skills').select('skill').order('skill').range(from, from + 999)
    if (error) throw error
    for (const r of data ?? []) set.add(String(r.skill).toLowerCase())
    if (!data || data.length < 1000) break
  }
  return [...set].filter((s) => s.length >= 2 && !AMBIGUOUS.has(s) && !GENERIC.has(s))
}

export function checkText(
  rewritten: string,
  source: string,
  vocab: string[],
  maxLen = 320
): { ok: boolean; reason?: string } {
  const out = rewritten.trim()
  if (out.length < 8 || out.length > maxLen) return { ok: false, reason: 'empty or too long' }
  const srcNums = new Set(numbersIn(source))
  for (const n of numbersIn(out)) if (!srcNums.has(n)) return { ok: false, reason: `number ${n} is not in the source` }
  for (const w of INFLATION) if (has(out, w) && !has(source, w)) return { ok: false, reason: `"${w}" overstates the source` }
  const years = /\b\d+\+?\s*years?\b/i
  if (years.test(out) && !years.test(source)) return { ok: false, reason: 'claims years of experience' }
  for (const t of vocab) if (has(out, t) && !has(source, t)) return { ok: false, reason: `"${t}" is not in the source` }
  return { ok: true }
}

export function resumeToText(r: TailoredResume): string {
  return [
    r.summary ?? '',
    r.skills.join(', '),
    ...r.experience.flatMap((e) => [e.role, e.company, ...e.bullets.map((b) => b.text)]),
    ...r.projects.flatMap((p) => [p.name, p.tech.join(', '), p.text]),
    ...r.education.map((e) => [e.degree, e.field, e.institution].filter(Boolean).join(' ')),
    r.certifications.join(', '),
  ].join('\n')
}

export function buildTailored(raw: TailorRaw, p: Profile, vocab: string[]) {
  const profileText = profileToText(p)
  const rejected: TailorReport['rejected'] = []
  let rewritten = 0
  let kept = 0

  // Summary: checked against the whole profile
  let summary: string | null = raw.summary?.trim() || null
  if (summary) {
    const c = checkText(summary, profileText, vocab, 400)
    if (!c.ok) {
      rejected.push({ where: 'summary', reason: c.reason ?? 'failed check', attempted: summary })
      summary = null
    }
  }

  // Skills: only ones already on the profile, most relevant first, then the rest
  const byLower = new Map(p.skills.map((s) => [s.toLowerCase().trim(), s]))
  const seen = new Set<string>()
  const skills: string[] = []
  for (const s of raw.skills) {
    const k = s.toLowerCase().trim()
    const orig = byLower.get(k)
    if (orig && !seen.has(k)) { seen.add(k); skills.push(orig) }
  }
  for (const s of p.skills) {
    const k = s.toLowerCase().trim()
    if (!seen.has(k)) { seen.add(k); skills.push(s) }
  }

  // Experience: header fields come from the profile, bullets must pass the check
  const experience: TailoredResume['experience'] = []
  const usedExp = new Set<number>()
  for (const e of raw.experience) {
    const src = p.experience[e.source]
    if (!src || usedExp.has(e.source) || experience.length >= 4) continue
    usedExp.add(e.source)
    const bullets: { text: string; rewritten: boolean }[] = []
    const usedB = new Set<number>()
    for (const b of e.bullets) {
      if (bullets.length >= 4) break
      const sb = src.bullets[b.source_bullet]
      if (sb === undefined || usedB.has(b.source_bullet)) continue
      usedB.add(b.source_bullet)
      const c = checkText(b.text, sb, vocab)
      if (c.ok && squash(b.text) !== squash(sb)) {
        bullets.push({ text: b.text.trim(), rewritten: true })
        rewritten++
      } else {
        bullets.push({ text: sb, rewritten: false })
        kept++
        if (!c.ok) rejected.push({ where: `${src.role} at ${src.company}`, reason: c.reason ?? 'failed check', attempted: b.text })
      }
    }
    if (!bullets.length) for (const sb of src.bullets.slice(0, 3)) { bullets.push({ text: sb, rewritten: false }); kept++ }
    experience.push({ company: src.company, role: src.role, start: src.start, end: src.end, bullets })
  }
  if (!experience.length) {
    for (const src of p.experience.slice(0, 4)) {
      const bullets = src.bullets.slice(0, 4).map((text) => ({ text, rewritten: false }))
      kept += bullets.length
      experience.push({ company: src.company, role: src.role, start: src.start, end: src.end, bullets })
    }
  }

  // Projects
  const projects: TailoredResume['projects'] = []
  const usedProj = new Set<number>()
  for (const pr of raw.projects) {
    const src = p.projects[pr.source]
    if (!src || usedProj.has(pr.source) || projects.length >= 4) continue
    usedProj.add(pr.source)
    const c = checkText(pr.text, `${src.name} ${src.description} ${src.tech.join(' ')}`, vocab, 400)
    if (c.ok && squash(pr.text) !== squash(src.description)) {
      projects.push({ name: src.name, tech: src.tech, text: pr.text.trim(), rewritten: true })
      rewritten++
    } else {
      projects.push({ name: src.name, tech: src.tech, text: src.description, rewritten: false })
      kept++
      if (!c.ok) rejected.push({ where: `project ${src.name}`, reason: c.reason ?? 'failed check', attempted: pr.text })
    }
  }
  if (!projects.length) {
    for (const src of p.projects.slice(0, 4)) {
      projects.push({ name: src.name, tech: src.tech, text: src.description, rewritten: false })
      kept++
    }
  }

  const resume: TailoredResume = {
    summary,
    skills: skills.slice(0, 40),
    experience,
    projects,
    education: p.education,
    certifications: p.certifications,
  }

  const before = atsCoverage(raw.jd_keywords, profileText)
  const after = atsCoverage(raw.jd_keywords, resumeToText(resume))
  const report: TailorReport = {
    rewritten,
    kept_original: kept,
    rejected,
    keywords: { matched: after.matched, missing: after.missing, before: before.coverage, after: after.coverage },
  }
  return { resume, report }
}
