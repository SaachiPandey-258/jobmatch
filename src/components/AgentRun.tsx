'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import ResumeView from '@/components/ResumeView'
import type { Report, RoleGap, Scored, Tailored } from '@/lib/agent/state'

type Payload = { shortlist: Scored[]; tailored: Tailored[]; gaps: RoleGap[]; notes: string[] }
type Event =
  | { type: 'step'; node: string; info: string }
  | { type: 'interrupt'; threadId: string; payload: Payload }
  | { type: 'done'; report: Report | null; notes: string[] }
  | { type: 'error'; message: string }

const LABELS: Record<string, string> = {
  plan: 'Planning from your saved roles and past runs',
  search: 'Searching jobs by meaning',
  score: 'Reading your saved fit scores',
  tailor: 'Drafting tailored resumes',
  verify: 'Checking the fact-check results',
  find_gaps: 'Finding skill gaps and certifications',
  approve: 'Waiting for your approval',
  save: 'Saving',
}

export default function AgentRun() {
  const [steps, setSteps] = useState<{ node: string; info: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<{ threadId: string; payload: Payload } | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [report, setReport] = useState<Report | null>(null)
  const [finalNotes, setFinalNotes] = useState<string[]>([])
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')

  useEffect(() => {
    let storedName = ''
    let storedContact = ''
    try {
      storedName = localStorage.getItem('resume_name') ?? ''
      storedContact = localStorage.getItem('resume_contact') ?? ''
    } catch {}
    const timer = setTimeout(() => {
      setName(storedName)
      setContact(storedContact)
    }, 0)
    return () => clearTimeout(timer)
  }, [])

  async function consume(res: Response) {
    if (!res.ok || !res.body) {
      const j = await res.json().catch(() => ({}))
      throw new Error(j.error ?? 'Request failed')
    }
    const reader = res.body.getReader()
    const dec = new TextDecoder()
    let buf = ''
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      const lines = buf.split('\n')
      buf = lines.pop() ?? ''
      for (const line of lines) if (line.trim()) handle(JSON.parse(line) as Event)
    }
  }

  function handle(ev: Event) {
    if (ev.type === 'step') setSteps((s) => [...s, { node: ev.node, info: ev.info }])
    else if (ev.type === 'interrupt') {
      setPending({ threadId: ev.threadId, payload: ev.payload })
      setPicked(new Set(ev.payload.tailored.filter((t) => !t.flagged).map((t) => t.jobId)))
    } else if (ev.type === 'done') {
      setReport(ev.report)
      setFinalNotes(ev.notes ?? [])
    } else if (ev.type === 'error') setError(ev.message)
  }

  async function start() {
    setBusy(true)
    setError('')
    setSteps([])
    setPending(null)
    setReport(null)
    setFinalNotes([])
    try {
      await consume(
        await fetch('/api/agent/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        })
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setBusy(false)
    }
  }

  async function decide(approve: boolean) {
    if (!pending) return
    const threadId = pending.threadId
    setBusy(true)
    setError('')
    setPending(null)
    try {
      await consume(
        await fetch('/api/agent/approve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ threadId, approve, jobIds: approve ? [...picked] : [] }),
        })
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setBusy(false)
    }
  }

  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const p = pending?.payload

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold tracking-tight">Run your search</h2>
          <p className="mt-1 text-sm leading-5 text-neutral-600">It may take a few minutes when resumes need to be drafted.</p>
        </div>
        <button onClick={start} disabled={busy} className="rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50">
        {busy ? 'Running… (a few minutes)' : 'Run my weekly job hunt'}
        </button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-700">{error}</p>}

      {steps.length > 0 && (
        <ol aria-live="polite" className="grid gap-2 sm:grid-cols-2">
          {steps.map((s, i) => (
            <li key={`${s.node}-${i}`} className={`rounded-xl border p-3 ${busy && i === steps.length - 1 ? 'border-neutral-500 bg-neutral-100' : 'border-neutral-200 bg-white'}`}>
              <div className="flex items-start gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-neutral-950 text-xs font-bold text-white">✓</span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{LABELS[s.node] ?? s.node}</span>
                  {s.info && <span className="mt-0.5 block text-xs leading-5 text-neutral-600">{s.info}</span>}
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}

      {p && (
        <section className="space-y-5 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">Your decision</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">Review and approve</h2>
            <p className="mt-1 text-sm text-neutral-600">Choose the resumes to save. You can preview each one before approving.</p>
          </div>
          {p.notes.length > 0 && (
            <ul className="list-disc rounded-xl border border-neutral-200 bg-white p-4 pl-8 text-sm leading-6 text-neutral-700">
              {p.notes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}

          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <p className="font-semibold">Jobs found <span className="ml-1 text-xs font-normal text-neutral-500">{p.shortlist.length}</span></p>
            <ul className="mt-3 grid gap-2 md:grid-cols-2">
              {p.shortlist.map((j) => (
                <li key={j.id} className="rounded-xl border border-neutral-200 p-3">
                  <Link href={`/jobs/${j.id}`} className="font-semibold underline decoration-neutral-300 underline-offset-4">{j.title}</Link>
                  <p className="mt-1 text-xs text-neutral-600">{j.company}{j.location ? ` · ${j.location}` : ''}</p>
                  <span className="mt-2 inline-flex rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700">
                    {j.score === null ? 'Fit not scored yet' : `Fit score ${(j.score / 10).toFixed(1)} / 10`}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {p.tailored.length > 0 && (
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="font-semibold">Tailored resumes</p>
                  <p className="mt-1 text-xs text-neutral-600">Select the resumes you want to keep.</p>
                </div>
                <span className="text-xs font-medium text-neutral-500">{picked.size} selected</span>
              </div>
              {p.tailored.map((t) => (
                <div key={t.jobId} className="mt-3 rounded-xl border border-neutral-200 p-4">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="checkbox" checked={picked.has(t.jobId)} onChange={() => toggle(t.jobId)} className="mt-1 size-4 accent-neutral-950" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-5">{t.title}</span>
                      <span className="mt-0.5 block text-xs text-neutral-600">{t.company}</span>
                      <span className="mt-2 block text-xs leading-5 text-neutral-600">
                        {t.report.rewritten} rewritten · {t.report.kept_original} original · {t.report.rejected.length} reverted after checks · {t.attempts} {t.attempts === 1 ? 'attempt' : 'attempts'}
                        {t.flagged && <span className="font-semibold text-neutral-950"> · Review carefully</span>}
                      </span>
                    </span>
                  </label>
                  <details className="mt-3 border-t border-neutral-100 pt-3">
                    <summary className="cursor-pointer text-xs font-semibold underline decoration-neutral-300 underline-offset-4">Preview resume</summary>
                    <ResumeView r={t.resume} name={name} contact={contact} />
                  </details>
                </div>
              ))}
            </div>
          )}

          {p.gaps.length > 0 && (
            <div className="rounded-xl border border-neutral-200 bg-white p-4">
              <p className="font-semibold">Skills not found in your profile</p>
              <p className="mt-1 text-xs leading-5 text-neutral-600">These may be learning areas, or may be described differently in your profile.</p>
              {p.gaps.map((g) => (
                <div key={g.role} className="mt-3 rounded-xl border border-neutral-200 p-3">
                  <p className="font-medium">{g.role}</p>
                  <p className="mt-1 text-xs text-neutral-500">Based on {g.basedOn} similar {g.basedOn === 1 ? 'job' : 'jobs'}</p>
                  <p className="mt-2 text-sm leading-5 text-neutral-700">{g.missing.length ? g.missing.join(', ') : 'No major gaps found.'}</p>
                  {g.certs.length > 0 && (
                    <p className="mt-2 text-xs leading-5 text-neutral-600"><span className="font-semibold text-neutral-800">Courses to look at:</span> {g.certs.map((c) => c.name).join('; ')}</p>
                  )}
                </div>
              ))}
              <p className="mt-3 text-xs leading-5 text-neutral-500">
                Project ideas are on <Link href="/plan" className="font-medium underline underline-offset-4">your role plan</Link>.
              </p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-neutral-200 pt-4 sm:flex-row sm:items-center">
            <button onClick={() => decide(true)} disabled={busy || picked.size === 0} className="rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">
              {busy ? 'Saving…' : `Approve ${picked.size} selected`}
            </button>
            <button onClick={() => decide(false)} disabled={busy} className="rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold disabled:opacity-50">
              Discard run
            </button>
          </div>
        </section>
      )}

      {report && (
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 text-sm">
          <h2 className="text-lg font-semibold">{report.status === 'approved' ? 'Saved to your history' : 'Run discarded'}</h2>
          <p className="mt-1 text-sm text-neutral-600">{report.approved.length} {report.approved.length === 1 ? 'job' : 'jobs'} saved from this run.</p>
          {report.approved.length > 0 && (
            <ul className="mt-2 space-y-1">
              {report.approved.map((j) => (
                <li key={j.id}>
                  <Link href={`/jobs/${j.id}`} className="font-medium underline underline-offset-4">
                    {j.title} · {j.company}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {report.tailored.map((t) => (
            <details key={t.jobId} className="mt-2">
              <summary className="cursor-pointer font-medium underline underline-offset-4">Resume for {t.title}</summary>
              <ResumeView r={t.resume} name={name} contact={contact} />
            </details>
          ))}
        </section>
      )}
      {!report && !pending && !busy && finalNotes.length > 0 && (
        <ul className="list-disc rounded-xl border border-neutral-200 bg-white p-4 pl-8 text-sm leading-6 text-neutral-700">
          {finalNotes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
