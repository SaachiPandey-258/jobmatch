'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function PasteJobPage() {
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [company, setCompany] = useState('')
  const [type, setType] = useState('internship')
  const [applyUrl, setApplyUrl] = useState('')
  const [jd, setJd] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const res = await fetch('/api/jobs/paste', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, company, type, apply_url: applyUrl, jd_text: jd }),
    })
    const j = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) return setError(j.error ?? 'Could not save')
    router.push(`/jobs/${j.id}`)
  }

  const field = 'w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-3 text-sm outline-none placeholder:text-neutral-400 focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200'

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <Link href="/jobs" className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-black">
        ← Back to search
      </Link>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Personal job search</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Check a job from anywhere</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">Paste a posting from a company site or job board to compare it with your profile. Only you can see this saved job.</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Job title</span>
          <input required placeholder="e.g. Machine Learning Engineer" value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Company</span>
            <input placeholder="Company name" value={company} onChange={(e) => setCompany(e.target.value)} className={field} />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-semibold">Job type</span>
            <select value={type} onChange={(e) => setType(e.target.value)} className={field}>
            <option value="internship">Internship</option>
            <option value="full_time">Full-time</option>
            <option value="other">Other</option>
            </select>
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Application link <span className="font-normal text-neutral-500">(optional)</span></span>
          <input placeholder="https://company.com/jobs/…" value={applyUrl} onChange={(e) => setApplyUrl(e.target.value)} className={field} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">Full job description</span>
          <span className="block text-xs leading-5 text-neutral-500">Include responsibilities and requirements so the comparison has enough context.</span>
          <textarea required rows={12} placeholder="Paste the job description here…" value={jd} onChange={(e) => setJd(e.target.value)} className={`${field} resize-y leading-6`} />
        </label>
        {error && <p role="alert" className="rounded-xl border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-700">{error}</p>}
        <button disabled={saving} className="rounded-xl bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50">
          {saving ? 'Saving…' : 'Save and check my fit'}
        </button>
      </form>
    </main>
  )
}
