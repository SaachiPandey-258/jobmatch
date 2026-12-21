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
    <div className="mt-4">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search by job title or company"
        className="w-full rounded border px-3 py-2"
      />
      <ul className="mt-4 divide-y rounded border">
        {shown.map((j) => (
          <li key={j.id}>
            <Link href={`/jobs/${j.id}/resume`} className="flex items-center justify-between px-4 py-3 hover:bg-gray-50">
              <span>
                {j.title} <span className="text-gray-600">· {j.company}</span>
              </span>
              <span className="text-xs text-gray-500">
                {j.user_id ? 'pasted by you · ' : ''}
                {j.type === 'internship' ? 'internship' : 'full-time'}
              </span>
            </Link>
          </li>
        ))}
        {shown.length === 0 && <li className="px-4 py-3 text-sm text-gray-600">No matching jobs.</li>}
      </ul>
    </div>
  )
}