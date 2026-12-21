'use client'

import { useCallback, useEffect, useState } from 'react'
import type { RoleSuggestion } from '@/lib/llm/schemas'

type Chosen = { title: string; source: string }

const BADGE: Record<RoleSuggestion['match'], string> = {
  strong: 'Strong fit',
  good: 'Good fit',
  stretch: 'Stretch',
}

export default function RoleSuggestions() {
  const [suggestions, setSuggestions] = useState<RoleSuggestion[]>([])
  const [chosen, setChosen] = useState<Chosen[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [custom, setCustom] = useState('')

  const load = useCallback(async (refresh = false) => {
    setLoading(true)
    setError('')
    try {
      const [s, c] = await Promise.all([
        fetch('/api/roles/suggest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        }),
        fetch('/api/roles'),
      ])
      const sj = await s.json().catch(() => ({}))
      const cj = await c.json().catch(() => ({}))
      if (!s.ok) throw new Error(sj.error ?? 'Could not load suggestions')
      setSuggestions(sj.roles ?? [])
      setChosen(cj.roles ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => { void load() }, 0)
    return () => clearTimeout(timer)
  }, [load])

  const isChosen = (title: string) =>
    chosen.some((c) => c.title.toLowerCase() === title.toLowerCase())

  async function add(title: string, source: 'suggested' | 'user') {
    const res = await fetch('/api/roles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, source }),
    })
    if (res.ok && !isChosen(title)) setChosen([...chosen, { title, source }])
  }

  async function remove(title: string) {
    const res = await fetch('/api/roles', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    })
    if (res.ok) setChosen(chosen.filter((c) => c.title.toLowerCase() !== title.toLowerCase()))
  }

  async function handleCustom(e: React.FormEvent) {
    e.preventDefault()
    const title = custom.trim()
    if (title.length < 2) return
    await add(title, 'user')
    setCustom('')
  }

  return (
    <section className="mt-10 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">Suggestions</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">Roles that may fit you</h2>
        </div>
        <button
          onClick={() => load(true)}
          disabled={loading}
          className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-sm font-semibold transition hover:bg-neutral-100 disabled:opacity-50"
        >
          {loading ? 'Checking…' : 'Refresh suggestions'}
        </button>
      </div>

      {loading && (
        <p role="status" className="rounded-xl border border-neutral-200 bg-white p-4 text-sm leading-6 text-neutral-600">
          Comparing your profile with roles. This can take up to 30 seconds.
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-neutral-300 bg-white p-4 text-sm text-neutral-700">
          {error}{' '}
          <button onClick={() => load()} className="underline">
            Try again
          </button>
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {suggestions.map((r) => (
          <article key={r.title} className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold tracking-tight">{r.title}</h3>
                <span className="mt-1 inline-flex rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-600">{BADGE[r.match]}</span>
              </div>
              {isChosen(r.title) ? (
                <button onClick={() => remove(r.title)} className="rounded-xl border border-neutral-300 px-3 py-2 text-xs font-semibold hover:bg-neutral-100">
                  Remove
                </button>
              ) : (
                <button
                  onClick={() => add(r.title, 'suggested')}
                  className="rounded-xl bg-neutral-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-neutral-700"
                >
                  Add
                </button>
              )}
            </div>
            <p className="mt-3 text-sm leading-6 text-neutral-700">{r.reason}</p>
            {r.missing_skills.length > 0 && (
              <div className="mt-3 border-t border-neutral-100 pt-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Skills to build</p>
                <p className="mt-1 text-sm leading-5 text-neutral-600">{r.missing_skills.join(', ')}</p>
              </div>
            )}
          </article>
        ))}
        {!loading && !error && suggestions.length === 0 && <p className="rounded-xl border border-dashed border-neutral-300 bg-white p-5 text-sm text-neutral-600">No suggestions yet. Refresh to try again.</p>}
      </div>

      <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Roles you&apos;re targeting</h2>
        {chosen.length === 0 && <p className="mt-1 text-sm text-neutral-600">Add a suggested role or enter one below.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {chosen.map((c) => (
            <span key={c.title} className="flex items-center gap-2 rounded-full border border-neutral-300 bg-neutral-50 px-3 py-1.5 text-sm">
              {c.title}
              <button onClick={() => remove(c.title)} aria-label={`Remove ${c.title}`} className="grid size-5 place-items-center rounded-full text-neutral-500 hover:bg-neutral-200 hover:text-black">
                ×
              </button>
            </span>
          ))}
        </div>

        <form onSubmit={handleCustom} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Add another role, e.g. Business Analyst"
            className="min-w-0 flex-1 rounded-xl border border-neutral-300 px-3.5 py-3 text-sm outline-none placeholder:text-neutral-400 focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200"
          />
          <button className="rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold hover:bg-neutral-100">Add role</button>
        </form>
      </div>
    </section>
  )
}
