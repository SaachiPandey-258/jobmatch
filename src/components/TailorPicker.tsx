'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'

type Job = { id: string; title: string; company: string; type: string; user_id: string | null }

export default function TailorPicker({ jobs }: { jobs: Job[] }) {
  const [q, setQ] = useState('')

  const shown = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return jobs
      .filter((j) => words.every((w) => `${j.title} ${j.company}`.toLowerCase().includes(w)))
      .slice(0, 50)
  }, [jobs, q])

  return (
    <div className="mt-6">
      <label htmlFor="tailor-search" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">Search active jobs</label>
      <input
        id="tailor-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by job title or company"
        className="w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-3 text-sm outline-none placeholder:text-neutral-400 focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200"
      />
      <p className="mb-2 mt-4 text-sm text-neutral-500">{shown.length} {shown.length === 1 ? 'job' : 'jobs'} shown</p>
      <ul className="grid gap-2 md:grid-cols-2">
        {shown.map((j) => (
          <li key={j.id}>
            <Link href={`/jobs/${j.id}/resume`} className="flex h-full items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-4 transition hover:border-neutral-400 hover:shadow-sm">
              <span className="min-w-0">
                <span className="block font-semibold leading-5">{j.title}</span>
                <span className="mt-1 block text-sm text-neutral-600">{j.company}</span>
              </span>
              <span className="shrink-0 rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600">
                {j.user_id ? 'Your listing' : j.type === 'internship' ? 'Internship' : 'Full-time'}
              </span>
            </Link>
          </li>
        ))}
        {shown.length === 0 && <li className="rounded-xl border border-dashed border-neutral-300 bg-white px-4 py-6 text-sm text-neutral-600">No matching jobs. Try a shorter search.</li>}
      </ul>
    </div>
  )
}
