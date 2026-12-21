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
    <div className="flex h-[75vh] flex-col rounded border">
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">
              Ask me about jobs and internships. I can search, compare them with your profile and suggest roles to
              add. I never change anything myself.
            </p>
            <div className="flex flex-wrap gap-2">
              {STARTERS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded border px-3 py-1 text-sm hover:bg-gray-50">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
            <div
              className={`max-w-[85%] space-y-2 rounded px-3 py-2 text-sm leading-6 ${
                m.role === 'user' ? 'bg-black text-white' : 'bg-gray-100 text-gray-900'
              }`}
            >
              <p className="whitespace-pre-wrap">{m.role === 'user' ? m.content : renderContent(m.content)}</p>

              {m.proposals?.map((p, n) => {
                const key = `${i}-${n}`
                const st = roleState[key]
                return (
                  <div key={key} className="rounded border bg-white p-2 text-gray-900">
                    <p className="font-medium">{p.title}</p>
                    <p className="text-xs text-gray-600">{p.reason}</p>
                    {st === 'added' ? (
                      <p className="mt-1 text-xs text-green-700">Added to your roles</p>
                    ) : (
                      <button
                        onClick={() => addRole(key, p)}
                        disabled={st === 'adding'}
                        className="mt-1 rounded bg-black px-3 py-1 text-xs text-white disabled:opacity-50"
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

        {busy && <p className="text-sm text-gray-500">Thinking…</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
        className="flex gap-2 border-t p-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={1000}
          placeholder="Ask about jobs, roles or your fit…"
          className="flex-1 rounded border px-3 py-2 text-sm"
        />
        <button disabled={busy || !input.trim()} className="rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-50">
          Send
        </button>
      </form>
    </div>
  )
}