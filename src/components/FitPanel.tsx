'use client'

import { useEffect, useState } from 'react'
import type { FitResult } from '@/lib/fit/score'

const ROWS = [
  { key: 'required_skills', label: 'Required skills' },
  { key: 'experience_projects', label: 'Experience and projects' },
  { key: 'education_eligibility', label: 'Education and eligibility' },
  { key: 'tools_keywords', label: 'Tools and keywords' },
  { key: 'seniority_fit', label: 'Seniority fit' },
] as const

export default function FitPanel({ jobId }: { jobId: string }) {
  const [result, setResult] = useState<FitResult | null>(null)
  const [state, setState] = useState<'checking' | 'idle' | 'loading'>('checking')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetch(`/api/fit?jobId=${jobId}`)
      .then((r) => r.json())
      .then((j) => {
        if (cancelled) return
        setResult(j.result ?? null)
        if (j.error) setError(j.error)
        setState('idle')
      })
      .catch(() => !cancelled && setState('idle'))
    return () => {
      cancelled = true
    }
  }, [jobId])

  async function run() {
    setState('loading')
    setError('')
    try {
      const res = await fetch('/api/fit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error ?? 'Could not score this job')
      setResult(j.result)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setState('idle')
    }
  }

  return (
    <div className="space-y-4 rounded border p-5">
      <h2 className="text-lg font-semibold">How well do you fit?</h2>

      {state === 'checking' && <p className="text-sm text-gray-500">Loading…</p>}
      {state === 'loading' && (
        <p className="text-sm text-gray-600">Comparing this job with your profile… up to 30 seconds.</p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!result && state === 'idle' && (
        <button onClick={run} className="rounded bg-black px-4 py-2 text-sm text-white">
          Check my fit
        </button>
      )}

      {result && (
        <div className="space-y-5">
          <div>
            <p className="text-4xl font-bold">
              {(result.score / 10).toFixed(1)}
              <span className="text-lg text-gray-500"> / 10</span>
            </p>
            <p className="text-sm font-medium">{result.band}</p>
            <p className="mt-1 text-sm text-gray-700">{result.summary}</p>
          </div>

          <div className="space-y-3">
            {ROWS.map(({ key, label }) => {
              const c = result[key]
              return (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{label}</span>
                    <span className="text-gray-500">{c.score}/10</span>
                  </div>
                  <div className="h-2 rounded bg-gray-200">
                    <div className="h-2 rounded bg-black" style={{ width: `${c.score * 10}%` }} />
                  </div>
                  <p className="text-xs text-gray-600">{c.evidence}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}