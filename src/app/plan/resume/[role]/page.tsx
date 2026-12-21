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
  const title = role
  const [result, setResult] = useState<Result | null>(null)
  const [header, setHeader] = useState<Header>({ name: '', email: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const generate = useCallback(async () => {
    console.log('generate clicked', title)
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
    <main className="mx-auto max-w-3xl p-6">
      <div className="print:hidden">
        <Link href="/plan" className="text-sm underline">
          ← Back to role plan
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Resume for {title}</h1>
        <p className="mt-1 text-sm text-gray-600">
          Tailored from your profile using skills found across similar tracked job postings. Review it before sending.
        </p>
        <button
          onClick={generate}
          disabled={loading}
          className="mt-4 rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-50"
        >
          {loading ? 'Generating… (up to a minute)' : result ? 'Regenerate resume' : 'Generate resume'}
        </button>
        <button
          onClick={() => window.print()}
          disabled={!result}
          className="ml-2 mt-4 rounded border px-4 py-2 text-sm disabled:opacity-50"
        >
          Print / Save PDF
        </button>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </div>

      {result && (
        <>
          <div className="mt-5 grid gap-3 print:hidden sm:grid-cols-2">
            <label className="text-sm">
              Name
              <input
                value={header.name}
                onChange={(e) => setHeader((h) => ({ ...h, name: e.target.value }))}
                className="mt-1 w-full rounded border px-3 py-2"
              />
            </label>
            <label className="text-sm">
              Contact
              <input
                value={header.email}
                onChange={(e) => setHeader((h) => ({ ...h, email: e.target.value }))}
                className="mt-1 w-full rounded border px-3 py-2"
              />
            </label>
          </div>
          <ResumeView r={result.resume} name={header.name} contact={header.email} />
          <section className="mt-5 rounded border p-4 text-sm print:hidden">
            <h2 className="font-medium">Tailoring check</h2>
            <p className="mt-1 text-gray-600">
              {result.report.rewritten} lines rewritten; {result.report.kept_original} kept in their original wording.
              Keyword coverage moved from {result.report.keywords.before}% to {result.report.keywords.after}%.
            </p>
            {result.report.keywords.missing.length > 0 && (
              <p className="mt-2">Still missing: {result.report.keywords.missing.join(', ')}</p>
            )}
            {result.report.rejected.length > 0 && (
              <p className="mt-2 text-gray-600">Some rewrite suggestions failed fact checks and were replaced with the original wording.</p>
            )}
          </section>
        </>
      )}
    </main>
  )
}
