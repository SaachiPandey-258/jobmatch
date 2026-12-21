'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import ResumeView from '@/components/ResumeView'
import type { TailoredResume, TailorReport } from '@/lib/tailor/build'

type Result = { resume: TailoredResume; report: TailorReport }
type Header = { name: string; email: string }

export default function RoleResumePage() {
  const { role } = useParams<{ role: string }>()
  let title = role
  try {
    title = decodeURIComponent(role)
  } catch {}
  const [result, setResult] = useState<Result | null>(null)
  const [header, setHeader] = useState<Header>({ name: '', email: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const generate = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/roles/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      const json = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(json.error ?? 'Could not tailor your resume')
      setResult(json.result)
      setHeader({ name: json.header?.name ?? '', email: json.header?.email ?? '' })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not tailor your resume')
    } finally {
      setLoading(false)
    }
  }, [title])

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <div className="print:hidden">
        <Link href="/plan" className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-black">
          ← Back to role plan
        </Link>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Resume tools</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Resume for {title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">Tailored to skills found in similar tracked job postings. Review the wording before sending.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={generate} disabled={loading} className="rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50">
              {loading ? 'Generating…' : result ? 'Regenerate resume' : 'Generate resume'}
            </button>
            <button onClick={() => window.print()} disabled={!result} className="rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold disabled:opacity-50">
              Print / Save PDF
            </button>
          </div>
        </div>
        {loading && <p role="status" className="mt-4 rounded-xl border border-neutral-200 bg-white p-3 text-sm text-neutral-600">Building your resume from your profile. This can take up to a minute.</p>}
        {error && <p role="alert" className="mt-4 rounded-xl border border-neutral-300 bg-white p-3 text-sm text-neutral-700">{error}</p>}
      </div>

      {result && (
        <>
          <div className="mt-5 grid gap-3 print:hidden sm:grid-cols-2">
            <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Name
              <input value={header.name} onChange={(e) => setHeader((h) => ({ ...h, name: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200" />
            </label>
            <label className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Contact details
              <input value={header.email} onChange={(e) => setHeader((h) => ({ ...h, email: e.target.value }))} className="mt-1.5 w-full rounded-xl border border-neutral-300 bg-white px-3 py-2.5 text-sm font-normal normal-case tracking-normal outline-none focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200" />
            </label>
          </div>
          <div className="mt-5"><ResumeView r={result.resume} name={header.name} contact={header.email} /></div>
          <section className="mt-5 rounded-2xl border border-neutral-200 bg-white p-4 text-sm print:hidden sm:p-5">
            <h2 className="font-semibold">Tailoring summary</h2>
            <p className="mt-1 leading-6 text-neutral-600">
              {result.report.rewritten} lines rewritten; {result.report.kept_original} kept in their original wording.
              Keyword coverage: {result.report.keywords.before}% before, {result.report.keywords.after}% after.
            </p>
            {result.report.keywords.missing.length > 0 && (
              <p className="mt-2 leading-6"><span className="font-medium">Not found in your profile:</span> {result.report.keywords.missing.join(', ')}</p>
            )}
            {result.report.rejected.length > 0 && (
              <details className="mt-3 border-t border-neutral-100 pt-3">
                <summary className="cursor-pointer font-medium underline decoration-neutral-300 underline-offset-4">{result.report.rejected.length} rewrites reverted after fact checks</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-neutral-600">{result.report.rejected.map((item, index) => <li key={`${item.where}-${index}`}>{item.where}: {item.reason}</li>)}</ul>
              </details>
            )}
          </section>
        </>
      )}
    </main>
  )
}
