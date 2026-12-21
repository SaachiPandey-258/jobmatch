'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { FAMILIES } from '@/lib/gaps/families'

type Row = { skill: string; jobs: number; required: number; share: number; have: boolean }
type Data = { family: string; jobs: number; skills: Row[] }

export default function GapsPage() {
  const [family, setFamily] = useState('software_engineering')
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    fetch(`/api/gaps?family=${family}`)
      .then(async (r) => {
        const j = await r.json()
        if (!r.ok) throw new Error(j.error ?? 'Failed')
        return j as Data
      })
      .then((j) => !cancelled && setData(j))
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [family])

  const gaps = data?.skills.filter((s) => !s.have).slice(0, 8) ?? []
  const covered = data ? data.skills.filter((s) => s.have).length : 0

  return (
    <main className="mx-auto max-w-3xl p-6">
      <Link href="/dashboard" className="text-sm underline">
        ← Dashboard
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Skills in demand</h1>
      <p className="mt-1 text-sm text-gray-600">
        Based on the jobs JobMatch tracks from a handful of company boards, not the whole market.
      </p>

      <select
        value={family}
        onChange={(e) => setFamily(e.target.value)}
        className="mt-4 rounded border px-3 py-2"
      >
        {FAMILIES.map((f) => (
          <option key={f.id} value={f.id}>
            {f.label}
          </option>
        ))}
      </select>

      {loading && <p className="mt-4 text-sm text-gray-600">Loading…</p>}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {data && !loading && (
        <>
          {data.skills.length === 0 ? (
            <p className="mt-4 text-sm text-gray-600">No jobs in this family yet.</p>
          ) : (
            <>
              <p className="mt-4 text-sm">
                {data.jobs} jobs in this family. You cover {covered} of the top {data.skills.length} skills.
              </p>
              {gaps.length > 0 && (
                <p className="mt-2 text-sm">
                  <span className="font-medium">Biggest gaps:</span> {gaps.map((g) => g.skill).join(', ')}
                </p>
              )}
              <ul className="mt-4 space-y-2">
                {data.skills.map((s) => (
                  <li key={s.skill} className="flex items-center gap-3 text-sm">
                    <span className="w-40 shrink-0">{s.skill}</span>
                    <div className="h-3 flex-1 rounded bg-gray-100">
                      <div
                        className={`h-3 rounded ${s.have ? 'bg-green-500' : 'bg-gray-800'}`}
                        style={{ width: `${s.share}%` }}
                      />
                    </div>
                    <span className="w-24 shrink-0 text-right text-gray-600">
                      {s.share}% · {s.have ? 'you have it' : 'gap'}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </main>
  )
}