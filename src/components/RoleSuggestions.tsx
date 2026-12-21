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
    load()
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
    <section className="mt-10 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Roles that fit you</h2>
        <button
          onClick={() => load(true)}
          disabled={loading}
          className="text-sm underline disabled:opacity-50"
        >
          Refresh suggestions
        </button>
      </div>

      {loading && (
        <p className="text-sm text-gray-600">
          Finding roles that fit your profile… this can take up to 30 seconds.
        </p>
      )}
      {error && (
        <p className="text-sm text-red-600">
          {error}{' '}
          <button onClick={() => load()} className="underline">
            Try again
          </button>
        </p>
      )}

      <div className="grid gap-3">
        {suggestions.map((r) => (
          <div key={r.title} className="space-y-2 rounded border p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-medium">{r.title}</h3>
                <span className="text-xs text-gray-500">{BADGE[r.match]}</span>
              </div>
              {isChosen(r.title) ? (
                <button onClick={() => remove(r.title)} className="rounded border px-3 py-1 text-sm">
                  Added ✓
                </button>
              ) : (
                <button
                  onClick={() => add(r.title, 'suggested')}
                  className="rounded bg-black px-3 py-1 text-sm text-white"
                >
                  Add
                </button>
              )}
            </div>
            <p className="text-sm text-gray-700">{r.reason}</p>
            {r.missing_skills.length > 0 && (
              <p className="text-xs text-gray-500">Missing: {r.missing_skills.join(', ')}</p>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h2 className="text-xl font-semibold">Your desired roles</h2>
        {chosen.length === 0 && <p className="text-sm text-gray-500">None yet. Add some above.</p>}
        <div className="flex flex-wrap gap-2">
          {chosen.map((c) => (
            <span key={c.title} className="flex items-center gap-2 rounded-full border px-3 py-1 text-sm">
              {c.title}
              <button onClick={() => remove(c.title)} aria-label={`Remove ${c.title}`}>
                ×
              </button>
            </span>
          ))}
        </div>

        <form onSubmit={handleCustom} className="flex gap-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="Add another role, e.g. Business Analyst"
            className="w-full rounded border px-3 py-2 text-sm"
          />
          <button className="rounded border px-4 py-2 text-sm">Add</button>
        </form>
      </div>
    </section>
  )
}