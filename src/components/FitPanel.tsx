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
    <div className="space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">Profile comparison</p>
        <h2 className="mt-1 text-lg font-semibold tracking-tight">How well do you fit?</h2>
      </div>

      {state === 'checking' && <p role="status" className="text-sm text-neutral-500">Checking for a saved comparison…</p>}
      {state === 'loading' && (
        <p role="status" className="rounded-xl bg-neutral-50 p-3 text-sm leading-5 text-neutral-600">Comparing this job with your profile. This can take up to 30 seconds.</p>
      )}
      {error && <p role="alert" className="rounded-xl border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-700">{error}</p>}

      {!result && state === 'idle' && (
        <button onClick={run} className="rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700">
          Check my fit
        </button>
      )}

      {result && (
        <div className="space-y-5">
          <div className="rounded-xl bg-neutral-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Overall match</p>
            <p className="mt-2 text-4xl font-bold tracking-tight">
              {(result.score / 10).toFixed(1)}
              <span className="ml-1 text-base font-medium text-neutral-500">/ 10</span>
            </p>
            <p className="mt-1 text-sm font-semibold">{result.band}</p>
            <p className="mt-2 text-sm leading-6 text-neutral-700">{result.summary}</p>
          </div>

          <div className="space-y-3">
            {ROWS.map(({ key, label }) => {
              const c = result[key]
              return (
                <div key={key} className="space-y-1">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="font-medium">{label}</span>
                    <span className="shrink-0 tabular-nums text-neutral-500">{c.score} / 10</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-neutral-200">
                    <div className="h-full rounded-full bg-neutral-900" style={{ width: `${c.score * 10}%` }} />
                  </div>
                  <p className="text-xs leading-5 text-neutral-600">{c.evidence}</p>
                </div>
              )
            })}
          </div>
          <details className="border-t border-neutral-200 pt-4">
            <summary className="cursor-pointer text-sm font-semibold underline decoration-neutral-300 underline-offset-4">See keyword evidence</summary>
            <p className="mt-3 text-xs text-neutral-500">Keyword coverage: {result.ats.coverage}%</p>
            {result.ats.matched.length > 0 && <p className="mt-2 text-sm leading-6"><span className="font-medium">Found:</span> {result.ats.matched.join(', ')}</p>}
            {result.ats.missing.length > 0 && <p className="mt-2 text-sm leading-6 text-neutral-600"><span className="font-medium text-neutral-900">Not found:</span> {result.ats.missing.join(', ')}</p>}
            {result.eligibility_flags.length > 0 && <p className="mt-3 rounded-lg bg-neutral-100 p-3 text-sm leading-5"><span className="font-semibold">Check eligibility:</span> {result.eligibility_flags.join('; ')}</p>}
          </details>
        </div>
      )}
    </div>
  )
}
