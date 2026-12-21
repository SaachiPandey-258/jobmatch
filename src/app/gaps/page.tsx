'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { FAMILIES } from '@/lib/gaps/families'

type Row = { skill: string; jobs: number; required: number; share: number; have: boolean }
type Data = { family: string; jobs: number; skills: Row[] }

const SKILL_CASE: Record<string, string> = {
  ai: 'AI', api: 'API', apis: 'APIs', aws: 'AWS', ci: 'CI', cd: 'CD', css: 'CSS', ec2: 'EC2', gcp: 'GCP',
  html: 'HTML', iam: 'IAM', llm: 'LLM', llms: 'LLMs', ml: 'ML', nlp: 'NLP', nosql: 'NoSQL', rds: 'RDS',
  s3: 'S3', sql: 'SQL', ui: 'UI', ux: 'UX', 'c++': 'C++', 'c#': 'C#', 'ci/cd': 'CI/CD', 'next.js': 'Next.js',
  'node.js': 'Node.js', 'scikit-learn': 'Scikit-learn', 'typescript': 'TypeScript',
  'javascript': 'JavaScript', 'postgresql': 'PostgreSQL', 'fastapi': 'FastAPI', kubernetes: 'Kubernetes',
}

function formatSkill(skill: string) {
  const normalized = skill.trim().toLowerCase()
  if (SKILL_CASE[normalized]) return SKILL_CASE[normalized]
  if (normalized === 'power bi') return 'Power BI'
  return normalized.replace(/[a-z0-9+#./-]+/g, (word) => SKILL_CASE[word] ?? `${word[0].toUpperCase()}${word.slice(1)}`)
}

export default function GapsPage() {
  const [family, setFamily] = useState('software_engineering')
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    const start = setTimeout(() => {
      setLoading(true)
      setError('')
    }, 0)
    fetch(`/api/gaps?family=${family}`)
      .then(async (r) => {
        const j = await r.json()
        if (!r.ok) throw new Error(j.error ?? 'Failed')
        return j as Data
      })
      .then((j) => !cancelled && setData(j))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : 'Could not load skill demand'))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
      clearTimeout(start)
    }
  }, [family])

  const covered = data?.skills.filter((skill) => skill.have).length ?? 0
  const gaps = data?.skills.filter((skill) => !skill.have).slice(0, 5) ?? []
  const familyLabel = FAMILIES.find((item) => item.id === family)?.label ?? 'Selected roles'

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <Link href="/dashboard" className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-black">
        ← Dashboard
      </Link>

      <div className="mt-5 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Career insights</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Skills in demand</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
            Compare commonly requested skills with what appears in your profile. Demand and profile coverage are shown separately.
          </p>
        </div>
        <label className="w-full sm:w-72">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">Role family</span>
          <select
            value={family}
            onChange={(e) => setFamily(e.target.value)}
            className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-3 text-sm outline-none focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200"
          >
            {FAMILIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
      </div>

      {loading && <p className="mt-6 rounded-xl border border-neutral-200 bg-white p-4 text-sm text-neutral-600">Loading skill demand…</p>}
      {error && <p className="mt-6 rounded-xl border border-neutral-300 bg-white p-4 text-sm text-neutral-700">{error}</p>}

      {data && !loading && (
        data.skills.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-8">
            <h2 className="font-semibold">No tracked jobs for {familyLabel.toLowerCase()} yet</h2>
            <p className="mt-1 text-sm text-neutral-600">Choose another role family or check again later.</p>
          </div>
        ) : (
          <>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Tracked {familyLabel.toLowerCase()} jobs</p>
                <p className="mt-2 text-2xl font-bold tracking-tight">{data.jobs}</p>
              </div>
              <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Skills compared</p>
                <p className="mt-2 text-2xl font-bold tracking-tight">{data.skills.length}</p>
              </div>
              <div className="rounded-2xl border border-neutral-200 bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Found in your profile</p>
                <p className="mt-2 text-2xl font-bold tracking-tight">{covered}<span className="ml-1 text-sm font-medium text-neutral-500">of {data.skills.length}</span></p>
              </div>
            </div>

            {gaps.length > 0 && (
              <section className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-100 p-5">
                <h2 className="text-sm font-semibold">Skills not found in your profile</h2>
                <p className="mt-1 text-sm text-neutral-600">These are worth reviewing. They may be missing, or described differently in your profile.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {gaps.map((skill) => <span key={skill.skill} className="rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium">{formatSkill(skill.skill)}</span>)}
                </div>
              </section>
            )}

            <section className="mt-7">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">Most requested skills</h2>
                  <p className="mt-1 text-sm text-neutral-600">Bars show how many tracked jobs mention each skill.</p>
                </div>
                <span className="text-xs text-neutral-500">Profile match is labelled on each row</span>
              </div>
              <ul className="space-y-2">
                {data.skills.map((skill) => (
                  <li key={skill.skill} className="rounded-2xl border border-neutral-200 bg-white px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold">{formatSkill(skill.skill)}</h3>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${skill.have ? 'bg-neutral-950 text-white' : 'border border-neutral-300 bg-neutral-100 text-neutral-700'}`}>
                        {skill.have ? 'Found in your profile' : 'Not found in your profile'}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-neutral-100" aria-label={`${skill.share}% of tracked jobs mention ${formatSkill(skill.skill)}`}>
                        <div className="h-full rounded-full bg-neutral-800" style={{ width: `${Math.min(100, Math.max(skill.share, skill.share > 0 ? 1 : 0))}%` }} />
                      </div>
                      <span className="w-28 shrink-0 text-right text-xs font-medium text-neutral-600">
                        {skill.share}% of jobs
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-neutral-500">
                      Mentioned in {skill.jobs} of {data.jobs} tracked jobs
                      {skill.required > 0 ? ` · marked required in ${skill.required} jobs` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <p className="mt-5 text-xs leading-5 text-neutral-500">
              Based on jobs JobMatch tracks from selected company boards, not the entire job market. “Not found” means the skill did not match the wording in your profile.
            </p>
          </>
        )
      )}
    </main>
  )
}
