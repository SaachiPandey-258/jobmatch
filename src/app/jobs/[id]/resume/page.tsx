'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import type { TailoredResume, TailorReport } from '@/lib/tailor/build'
import ResumeView from '@/components/ResumeView'

type Result = { resume: TailoredResume; report: TailorReport }

export default function TailoredResumePage() {
  const { id } = useParams<{ id: string }>()
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')

  useEffect(() => {
    let storedName = ''
    let storedContact = ''
    try {
      storedName = localStorage.getItem('resume_name') ?? ''
      storedContact = localStorage.getItem('resume_contact') ?? ''
    } catch {}
    const timeout = setTimeout(() => {
      setName(storedName)
      setContact(storedContact)
    }, 0)
    return () => clearTimeout(timeout)
  }, [])

  const applyHeader = (h?: { name?: string; email?: string }) => {
    setName((n) => n || h?.name || '')
    setContact((c) => c || h?.email || '')
  }

  useEffect(() => {
    fetch(`/api/resume/tailor?jobId=${id}`)
      .then((r) => r.json())
      .then((j) => {
        if (j.result) setResult(j.result)
        applyHeader(j.header)
      })
      .catch(() => {})
  }, [id])

  const generate = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const r = await fetch('/api/resume/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: id }),
      })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error ?? 'Failed')
      setResult(j.result)
      applyHeader(j.header)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed')
    } finally {
      setLoading(false)
    }
  }, [id])

  const r = result?.resume
  const rep = result?.report

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <div className="print:hidden">
        <Link href={`/jobs/${id}`} className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-black">
          ← Back to job
        </Link>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Resume tools</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Tailored resume</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">Built from your profile and checked against the source facts. Review every section before sending.</p>
          </div>
          <button onClick={generate} disabled={loading} className="rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50">
            {loading ? 'Generating…' : result ? 'Regenerate resume' : 'Generate tailored resume'}
          </button>
        </div>
        {loading && <p role="status" className="mt-4 rounded-xl border border-neutral-200 bg-white p-3 text-sm text-neutral-600">Comparing this job with your profile. This can take up to a minute.</p>}
        {error && <p role="alert" className="mt-4 rounded-xl border border-neutral-300 bg-white p-3 text-sm text-neutral-700">{error}</p>}

        {rep && (
          <section className="mt-5 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
            <h2 className="font-semibold">Tailoring summary</h2>
            <p className="mt-1 text-sm leading-6 text-neutral-600">
              {rep.rewritten} lines rewritten and {rep.kept_original} kept in your original wording. Keyword coverage: {rep.keywords.before}% before, {rep.keywords.after}% after.
            </p>
            {rep.keywords.missing.length > 0 && (
              <p className="mt-3 text-sm leading-6">
                <span className="font-semibold">Not found in your profile:</span>{' '}
                {rep.keywords.missing.join(', ')}
              </p>
            )}
            {rep.rejected.length > 0 && (
              <details className="mt-3 border-t border-neutral-100 pt-3">
                <summary className="cursor-pointer text-sm font-semibold underline decoration-neutral-300 underline-offset-4">{rep.rejected.length} suggested rewrites reverted after fact checks</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-5 text-neutral-600">
                  {rep.rejected.map((x, i) => (
                    <li key={i}>
                      {x.where}: {x.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Name
                <input value={name} onChange={(e) => { setName(e.target.value); try { localStorage.setItem('resume_name', e.target.value) } catch {} }} placeholder="Your name" className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200" />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Contact details
                <input value={contact} onChange={(e) => { setContact(e.target.value); try { localStorage.setItem('resume_contact', e.target.value) } catch {} }} placeholder="Email, phone, LinkedIn, GitHub" className="mt-1.5 w-full rounded-xl border border-neutral-300 px-3 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200" />
              </label>
            </div>
            <button onClick={() => window.print()} className="mt-4 rounded-xl border border-neutral-300 px-4 py-2.5 text-sm font-semibold hover:bg-neutral-100">
              Print or save as PDF
            </button>
          </section>
        )}
      </div>

      {r && <div className="mt-5"><ResumeView r={r} name={name} contact={contact} /></div>}
    </main>
  )
}
