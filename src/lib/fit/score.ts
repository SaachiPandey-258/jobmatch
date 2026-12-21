import type { FitRaw } from '@/lib/llm/schemas'

export const WEIGHTS = {
  required_skills: 40,
  experience_projects: 25,
  education_eligibility: 15,
  tools_keywords: 10,
  seniority_fit: 10,
} as const

export type FitResult = FitRaw & {
  score: number
  band: string
  ats: { matched: string[]; missing: string[]; coverage: number }
}

const clamp = (n: number) => Math.max(0, Math.min(10, Number.isFinite(n) ? n : 0))

export function bandFor(score: number) {
  if (score >= 75) return 'Strong fit'
  if (score >= 55) return 'Good fit'
  if (score >= 35) return 'Partial fit'
  return 'Weak fit'
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#]/g, '')
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function atsCoverage(keywords: string[], profileText: string) {
  const unique = [...new Set(keywords.map((k) => k.trim()).filter(Boolean))].slice(0, 25)
  const profileNorm = norm(profileText)
  const lower = profileText.toLowerCase()
  const matched: string[] = []
  const missing: string[] = []

  for (const k of unique) {
    const kn = norm(k)
    const hit =
      kn.length >= 4
        ? profileNorm.includes(kn)
        : new RegExp(`(^|[^a-z0-9])${escapeRe(k.toLowerCase())}($|[^a-z0-9])`).test(lower)
    ;(hit ? matched : missing).push(k)
  }
  const coverage = unique.length ? Math.round((matched.length / unique.length) * 100) : 0
  return { matched, missing, coverage }
}

export function buildResult(raw: FitRaw, profileText: string): FitResult {
  const fixed: FitRaw = { ...raw }
  let total = 0
  for (const key of Object.keys(WEIGHTS) as (keyof typeof WEIGHTS)[]) {
    const s = Math.round(clamp(raw[key].score))
    fixed[key] = { ...raw[key], score: s }
    total += (s / 10) * WEIGHTS[key]
  }
  const score = Math.round(total)
  return { ...fixed, score, band: bandFor(score), ats: atsCoverage(raw.jd_keywords, profileText) }
}