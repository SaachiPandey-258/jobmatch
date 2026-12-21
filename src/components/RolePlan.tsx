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

export default function RolePlan({ roles }: { roles: string[] }) {
  const [plans, setPlans] = useState<Record<string, Plan>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})

  async function load(title: string) {
    setBusy(title)
    setErrors((e) => ({ ...e, [title]: '' }))
    try {
      const r = await fetch('/api/roles/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error ?? 'Failed')
      setPlans((p) => ({ ...p, [title]: j }))
    } catch (e) {
      setErrors((x) => ({ ...x, [title]: e instanceof Error ? e.message : 'Failed' }))
    } finally {
      setBusy(null)
    }
  }

  if (roles.length === 0) {
    return <p className="mt-4 text-sm text-gray-600">You have no saved roles yet. Add some from the chat or the dashboard.</p>
  }

  return (
    <div className="mt-4 space-y-4">
      {roles.map((title) => {
        const plan = plans[title]
        return (
          <section key={title} className="rounded border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-medium">{title}</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => load(title)}
                  disabled={busy === title}
                  className="rounded bg-black px-3 py-1.5 text-sm text-white disabled:opacity-50"
                >
                  {busy === title ? 'Working… (up to a minute)' : plan ? 'Refresh plan' : 'Show plan'}
                </button>
                <Link href={`/plan/resume/${encodeURIComponent(title)}`} className="rounded border px-3 py-1.5 text-sm">
                  Tailor my resume
                </Link>
              </div>
            </div>
            {errors[title] && <p className="mt-2 text-sm text-red-600">{errors[title]}</p>}

            {plan && (
              <div className="mt-4 space-y-4 text-sm">
                <div>
                  <p className="font-medium">What similar jobs ask for</p>
                  <p className="text-gray-600">
                    Based on the {plan.role.jobsUsed} closest tracked jobs, for example {plan.role.sampleTitles.slice(0, 3).join('; ')}.
                  </p>
                  {plan.lowEvidence && (
                    <p className="mt-1 text-amber-700">Very few close matches, so treat this as a rough guide.</p>
                  )}
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {plan.role.skills.slice(0, 14).map((s) => (
                      <li
                        key={s.skill}
                        className={`rounded px-2 py-1 ${s.have ? 'bg-green-100' : 'bg-gray-200'}`}
                        title={`${s.jobs} of ${plan.role.jobsUsed} jobs`}
                      >
                        {s.skill} {s.have ? '✓' : ''}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-xs text-gray-500">Green with a tick means it appears in your profile.</p>
                </div>

                <div>
                  <p className="font-medium">Certifications that cover your gaps</p>
                  {plan.certs.length === 0 ? (
                    <p className="text-gray-600">None in the catalogue match your gaps.</p>
                  ) : (
                    <ul className="mt-1 list-disc pl-5">
                      {plan.certs.map((c) => (
                        <li key={c.name}>
                          {c.name} <span className="text-gray-600">· {c.provider} · {c.level}</span> covers {c.covers.join(', ')}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-1 text-xs text-gray-500">
                    Check on the provider&apos;s site that each is still offered and what it costs.
                  </p>
                </div>

                <div>
                  <p className="font-medium">Project ideas to build</p>
                  {plan.projectsFailed && <p className="text-gray-600">Could not generate project ideas this time. Try refreshing.</p>}
                  {plan.projects.map((p) => (
                    <div key={p.title} className="mt-2 rounded border p-3">
                      <p className="font-medium">{p.title}</p>
                      <p>{p.summary}</p>
                      <p className="mt-1 text-gray-600">Skills: {p.skills.join(', ')}</p>
                      <ol className="mt-1 list-decimal pl-5">
                        {p.milestones.map((m, i) => (
                          <li key={i}>{m}</li>
                        ))}
                      </ol>
                      <p className="mt-1">
                        <span className="font-medium">Show:</span> {p.deliverable}
                      </p>
                    </div>
                  ))}
                  <p className="mt-1 text-xs text-gray-500">These are ideas to build, not experience you already have.</p>
                </div>
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}