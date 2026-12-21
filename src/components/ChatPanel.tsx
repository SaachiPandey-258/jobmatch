'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

type Proposal = { title: string; type: 'internship' | 'full_time'; reason: string }
type JobInfo = { title: string; company: string }
type Msg = { role: 'user' | 'assistant'; content: string; proposals?: Proposal[] }

const STARTERS = [
  'Find internships that fit my profile',
  'Which roles should I target?',
  'Remote roles that match my skills',
]

const TOKEN = /(\[\[job:[0-9a-f-]{36}\]\])/gi

export default function ChatPanel() {
  const [messages, setMessages] = useState<Msg[]>([])
  const [jobs, setJobs] = useState<Record<string, JobInfo>>({})
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [roleState, setRoleState] = useState<Record<string, string>>({})
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])

  async function send(text: string) {
    const content = text.trim()
    if (!content || busy) return
    const next: Msg[] = [...messages, { role: 'user', content }]
    setMessages(next)
    setInput('')
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error ?? 'The assistant could not answer')
      setJobs((prev) => ({ ...prev, ...j.jobs }))
      setMessages([...next, { role: 'assistant', content: j.reply, proposals: j.proposals }])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  async function addRole(key: string, p: Proposal) {
    setRoleState((s) => ({ ...s, [key]: 'adding' }))
    try {
      const res = await fetch('/api/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: p.title, type: p.type }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(j.error ?? 'Could not add')
      setRoleState((s) => ({ ...s, [key]: 'added' }))
    } catch (e) {
      setRoleState((s) => ({ ...s, [key]: `error:${e instanceof Error ? e.message : 'Could not add'}` }))
    }
  }

  function renderContent(content: string) {
    return content.split(TOKEN).map((part, i) => {
      const m = part.match(/^\[\[job:([0-9a-f-]{36})\]\]$/i)
      if (!m) return <span key={i}>{part}</span>
      const job = jobs[m[1]]
      if (!job) return null
      return (
        <Link key={i} href={`/jobs/${m[1]}`} className="font-medium underline">
          {job.title} · {job.company}
        </Link>
      )
    })
  }

  return (
    <div className="flex h-[min(76vh,850px)] min-h-[480px] flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
        {messages.length === 0 && (
          <div className="max-w-2xl rounded-2xl bg-neutral-50 p-5">
            <p className="text-sm leading-6 text-neutral-700">
              Ask about jobs and internships. I can search listings, compare them with your profile, and suggest roles to add. You decide what to save.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-left text-sm leading-5 transition hover:border-neutral-400 hover:bg-neutral-50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div
              className={`max-w-[88%] space-y-3 rounded-2xl px-4 py-3 text-sm leading-6 sm:max-w-[80%] ${
                m.role === 'user' ? 'bg-neutral-950 text-white' : 'border border-neutral-200 bg-white text-neutral-900 shadow-sm'
              }`}
            >
              <p className="whitespace-pre-wrap">{m.role === 'user' ? m.content : renderContent(m.content)}</p>

              {m.proposals?.map((p, n) => {
                const key = `${i}-${n}`
                const st = roleState[key]
                return (
                  <div key={key} className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-neutral-900">
                    <p className="font-medium">{p.title}</p>
                    <p className="mt-1 text-xs leading-5 text-neutral-600">{p.reason}</p>
                    {st === 'added' ? (
                      <p className="mt-1 text-xs text-neutral-600">Added to your roles</p>
                    ) : (
                      <button
                        onClick={() => addRole(key, p)}
                        disabled={st === 'adding'}
                        className="mt-2 rounded-lg bg-neutral-950 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        {st === 'adding' ? 'Adding…' : 'Add to my roles'}
                      </button>
                    )}
                    {st?.startsWith('error:') && <p className="mt-1 text-xs text-red-600">{st.slice(6)}</p>}
                  </div>
                )
              })}
            </div>
          </div>
        ))}

        {busy && <p role="status" className="text-sm text-neutral-500">Thinking…</p>}
        {error && <p role="alert" className="rounded-xl border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-700">{error}</p>}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
        className="flex gap-2 border-t border-neutral-200 bg-white p-3 sm:p-4"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
          placeholder="Ask about jobs, roles or your fit…"
          className="min-w-0 flex-1 rounded-xl border border-neutral-300 px-3.5 py-3 text-sm outline-none placeholder:text-neutral-400 focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200"
        />
        <button disabled={busy || !input.trim()} className="rounded-xl bg-neutral-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          Send
        </button>
      </form>
    </div>
  )
}
