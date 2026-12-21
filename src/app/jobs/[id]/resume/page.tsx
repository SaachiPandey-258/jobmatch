'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import type { TailoredResume, TailorReport } from '@/lib/tailor/build'

type Result = { resume: TailoredResume; report: TailorReport }

const range = (a: string | null, b: string | null) => [a, b].filter(Boolean).join(' to ')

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
    <main className="mx-auto max-w-3xl p-6">
      <div className="print:hidden">
        <Link href={`/jobs/${id}`} className="text-sm underline">
          ← Back to job
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Tailored resume</h1>
        <p className="mt-1 text-sm text-gray-600">
          Built only from your own profile. Lines that fail the fact check keep your original wording. Read it
          before you send it.
        </p>

        <button
          onClick={generate}
          disabled={loading}
          className="mt-4 rounded bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {loading ? 'Generating… (up to a minute)' : result ? 'Regenerate' : 'Generate tailored resume'}
        </button>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        {rep && (
          <div className="mt-5 rounded border p-4 text-sm">
            <p>
              {rep.rewritten} lines rewritten, {rep.kept_original} kept as you wrote them. Keyword coverage{' '}
              {rep.keywords.before}% → {rep.keywords.after}%.
            </p>
            {rep.keywords.missing.length > 0 && (
              <p className="mt-2">
                <span className="font-medium">Not claimed (nothing in your profile supports these):</span>{' '}
                {rep.keywords.missing.join(', ')}
              </p>
            )}
            {rep.rejected.length > 0 && (
              <details className="mt-2">
                <summary className="cursor-pointer">{rep.rejected.length} rewrites rejected by the fact check</summary>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {rep.rejected.map((x, i) => (
                    <li key={i}>
                      {x.where}: {x.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <input
                value={name}
                onChange={(e) => { setName(e.target.value); try { localStorage.setItem('resume_name', e.target.value) } catch {} }}
                placeholder="Your name"
                className="rounded border px-3 py-2"
              />
              <input
                value={contact}
                onChange={(e) => { setContact(e.target.value); try { localStorage.setItem('resume_contact', e.target.value) } catch {} }}
                placeholder="Email · phone · LinkedIn · GitHub"
                className="rounded border px-3 py-2"
              />
            </div>
            <button onClick={() => window.print()} className="mt-3 rounded border px-4 py-2">
              Print or save as PDF
            </button>
          </div>
        )}
      </div>

      {r && (
        <article className="mt-6 rounded border p-8 text-[13px] leading-snug print:mt-0 print:border-0 print:p-0">
          <h2 className="text-xl font-semibold">{name || 'Your name'}</h2>
          <p className="text-gray-700">{contact}</p>

          {r.summary && <p className="mt-3">{r.summary}</p>}

          <h3 className="mt-4 border-b text-xs font-semibold uppercase tracking-wide">Skills</h3>
          <p className="mt-1">{r.skills.join(', ')}</p>

          {r.experience.length > 0 && (
            <>
              <h3 className="mt-4 border-b text-xs font-semibold uppercase tracking-wide">Experience</h3>
              {r.experience.map((e, i) => (
                <div key={i} className="mt-2">
                  <p className="font-medium">
                    {e.role}, {e.company}{' '}
                    <span className="font-normal text-gray-600">{range(e.start, e.end)}</span>
                  </p>
                  <ul className="list-disc pl-5">
                    {e.bullets.map((b, j) => (
                      <li key={j}>{b.text}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </>
          )}

          {r.projects.length > 0 && (
            <>
              <h3 className="mt-4 border-b text-xs font-semibold uppercase tracking-wide">Projects</h3>
              {r.projects.map((p, i) => (
                <div key={i} className="mt-2">
                  <p className="font-medium">
                    {p.name} <span className="font-normal text-gray-600">{p.tech.join(', ')}</span>
                  </p>
                  <p>{p.text}</p>
                </div>
              ))}
            </>
          )}

          {r.education.length > 0 && (
            <>
              <h3 className="mt-4 border-b text-xs font-semibold uppercase tracking-wide">Education</h3>
              {r.education.map((e, i) => (
                <p key={i} className="mt-1">
                  {[e.degree, e.field, e.institution, range(e.start_year?.toString() ?? null, e.end_year?.toString() ?? null), e.grade]
                    .filter(Boolean)
                    .join(' | ')}
                </p>
              ))}
            </>
          )}

          {r.certifications.length > 0 && (
            <>
              <h3 className="mt-4 border-b text-xs font-semibold uppercase tracking-wide">Certifications</h3>
              <p className="mt-1">{r.certifications.join(', ')}</p>
            </>
          )}
        </article>
      )}
    </main>
  )
}
