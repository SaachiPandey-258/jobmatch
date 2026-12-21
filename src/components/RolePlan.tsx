'use client'

import { useState } from 'react'
import Link from 'next/link'

type Plan = {
  role: {
    jobsUsed: number
    sampleTitles: string[]
    skills: { skill: string; jobs: number; have: boolean }[]
    missing: string[]
  }
  certs: { name: string; provider: string; level: string; covers: string[] }[]
  projects: { title: string; summary: string; skills: string[]; milestones: string[]; deliverable: string }[]
  projectsFailed: boolean
  lowEvidence: boolean
}

const KNOWN_CASE: Record<string, string> = {
  ai: 'AI', api: 'API', apis: 'APIs', aws: 'AWS', css: 'CSS', ec2: 'EC2', gcp: 'GCP', html: 'HTML', iam: 'IAM',
  llm: 'LLM', llms: 'LLMs', ml: 'ML', nlp: 'NLP', nosql: 'NoSQL', rds: 'RDS', s3: 'S3', sql: 'SQL', ui: 'UI',
  ux: 'UX', 'c++': 'C++', 'c#': 'C#', 'ci/cd': 'CI/CD', 'next.js': 'Next.js', 'node.js': 'Node.js',
  javascript: 'JavaScript', typescript: 'TypeScript', postgresql: 'PostgreSQL', fastapi: 'FastAPI', kubernetes: 'Kubernetes',
}

function formatSkill(value: string) {
  const normalized = value.trim().toLowerCase()
  if (KNOWN_CASE[normalized]) return KNOWN_CASE[normalized]
  if (normalized === 'power bi') return 'Power BI'
  return normalized.replace(/[a-z0-9+#./-]+/g, (word) => KNOWN_CASE[word] ?? `${word[0].toUpperCase()}${word.slice(1)}`)
}

export default function RolePlan({ roles }: { roles: string[] }) {
  const [plans, setPlans] = useState<Record<string, Plan>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function load(title: string) {
    setBusy(title)
    setErrors((current) => ({ ...current, [title]: '' }))
    try {
      const response = await fetch('/api/roles/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      const json = await response.json()
      if (!response.ok) throw new Error(json.error ?? 'Could not build this plan')
      setPlans((current) => ({ ...current, [title]: json }))
    } catch (error) {
      setErrors((current) => ({ ...current, [title]: error instanceof Error ? error.message : 'Could not build this plan' }))
    } finally {
      setBusy(null)
    }
  }

  if (roles.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center">
        <h2 className="font-semibold">No saved roles yet</h2>
        <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-neutral-600">Add roles from your dashboard or ask JobMatch chat to suggest roles based on your profile.</p>
        <Link href="/chat" className="mt-4 inline-flex rounded-xl bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-700">Explore roles in chat</Link>
      </div>
    )
  }

  return (
    <div className="mt-6 space-y-4">
      {roles.map((title) => {
        const plan = plans[title]
        const isBusy = busy === title
        return (
          <section key={title} className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">Target role</p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">{title}</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => load(title)}
                  disabled={isBusy}
                  className="rounded-xl bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:cursor-wait disabled:opacity-60"
                >
                  {isBusy ? 'Building your plan…' : plan ? 'Refresh plan' : 'Show plan'}
                </button>
                <Link href={`/plan/resume/${encodeURIComponent(title)}`} className="rounded-xl border border-neutral-300 px-4 py-2.5 text-sm font-semibold transition hover:bg-neutral-100">
                  Tailor resume
                </Link>
              </div>
            </div>

            {isBusy && <div className="border-t border-neutral-200 bg-neutral-50 px-5 py-4 text-sm text-neutral-600 sm:px-6">Comparing your profile with similar jobs and preparing suggestions. This can take up to a minute.</div>}
            {errors[title] && <p role="alert" className="border-t border-neutral-200 bg-neutral-50 px-5 py-4 text-sm text-neutral-700 sm:px-6">{errors[title]}</p>}

            {plan && !isBusy && (
              <div className="space-y-5 border-t border-neutral-200 bg-neutral-50/70 p-5 sm:p-6">
                <section className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">What employers ask for</h3>
                      <p className="mt-1 text-sm text-neutral-600">Skills found in {plan.role.jobsUsed} similar tracked {plan.role.jobsUsed === 1 ? 'job' : 'jobs'}.</p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full bg-neutral-950 px-2.5 py-1 font-medium text-white">Found in your profile</span>
                      <span className="rounded-full border border-neutral-300 px-2.5 py-1 font-medium text-neutral-700">Not found yet</span>
                    </div>
                  </div>
                  {plan.lowEvidence && (
                    <p className="mt-3 rounded-lg bg-neutral-100 px-3 py-2 text-sm text-neutral-700">There are only a few close job matches, so treat these patterns as an early signal.</p>
                  )}
                  {plan.role.sampleTitles.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Example job titles</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {plan.role.sampleTitles.slice(0, 4).map((sample) => <span key={sample} className="rounded-lg bg-neutral-100 px-2.5 py-1.5 text-xs text-neutral-700">{sample}</span>)}
                      </div>
                    </div>
                  )}
                  <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {plan.role.skills.slice(0, 14).map((skill) => (
                      <li key={skill.skill} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-neutral-200 px-3 py-2.5">
                        <div className="min-w-0">
                          <span className="block truncate text-sm font-medium">{formatSkill(skill.skill)}</span>
                          <span className="mt-0.5 block text-xs text-neutral-500">In {skill.jobs} similar {skill.jobs === 1 ? 'job' : 'jobs'}</span>
                        </div>
                        <span className={`shrink-0 text-xs font-semibold ${skill.have ? 'text-neutral-950' : 'text-neutral-500'}`}>
                          {skill.have ? 'In profile' : 'Not found'}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
                  <div>
                    <h3 className="font-semibold">Courses and certifications</h3>
                    <p className="mt-1 text-sm text-neutral-600">Suggestions connected to skills not found in your profile.</p>
                  </div>
                  {plan.certs.length === 0 ? (
                    <p className="mt-4 rounded-lg bg-neutral-50 p-3 text-sm text-neutral-600">No catalogue matches for the current skill gaps.</p>
                  ) : (
                    <ul className="mt-3 grid gap-2 md:grid-cols-2">
                      {plan.certs.map((cert) => (
                        <li key={cert.name} className="rounded-xl border border-neutral-200 p-3.5">
                          <h4 className="font-medium leading-5">{cert.name}</h4>
                          <p className="mt-1 text-xs text-neutral-500">{[cert.provider, cert.level].filter(Boolean).join(' · ')}</p>
                          {cert.covers.length > 0 && <p className="mt-2 text-xs leading-5 text-neutral-600">Covers: {cert.covers.map(formatSkill).join(', ')}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-3 text-xs text-neutral-500">Check the provider&apos;s site for availability and cost.</p>
                </section>

                <section className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
                  <div>
                    <h3 className="font-semibold">Project ideas</h3>
                    <p className="mt-1 text-sm text-neutral-600">Ways to practise relevant skills. These are ideas to build, not experience you already have.</p>
                  </div>
                  {plan.projectsFailed && <p className="mt-3 rounded-lg bg-neutral-100 p-3 text-sm text-neutral-700">Project ideas did not load. Refresh the plan to try again.</p>}
                  {!plan.projectsFailed && plan.projects.length === 0 && <p className="mt-3 text-sm text-neutral-600">No project suggestions for this plan right now.</p>}
                  <div className="mt-3 grid gap-3 lg:grid-cols-2">
                    {plan.projects.map((project) => (
                      <article key={project.title} className="rounded-xl border border-neutral-200 p-4">
                        <h4 className="font-semibold leading-5">{project.title}</h4>
                        <p className="mt-2 text-sm leading-6 text-neutral-700">{project.summary}</p>
                        {project.skills.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{project.skills.map((skill) => <span key={skill} className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs text-neutral-700">{formatSkill(skill)}</span>)}</div>}
                        <details className="mt-4 border-t border-neutral-100 pt-3">
                          <summary className="cursor-pointer text-sm font-semibold underline decoration-neutral-300 underline-offset-4">Build outline and deliverable</summary>
                          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-neutral-700">
                            {project.milestones.map((milestone, index) => <li key={`${index}-${milestone}`}>{milestone}</li>)}
                          </ol>
                          <p className="mt-3 rounded-lg bg-neutral-50 p-3 text-sm leading-6 text-neutral-700"><span className="font-semibold">Final deliverable:</span> {project.deliverable}</p>
                        </details>
                      </article>
                    ))}
                  </div>
                </section>
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
