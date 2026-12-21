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

  const field = 'w-full rounded border px-3 py-2 text-sm'

  return (
    <main className="mx-auto max-w-2xl space-y-5 p-8">
      <Link href="/jobs" className="text-sm underline">
        ← Back to search
      </Link>
      <h1 className="text-2xl font-semibold">Check a job from anywhere</h1>
      <p className="text-sm text-gray-600">
        Copy a job description from LinkedIn, Internshala, a company site or anywhere else, and paste it
        here. Only you can see it.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <input required placeholder="Job title" value={title} onChange={(e) => setTitle(e.target.value)} className={field} />
        <div className="grid grid-cols-2 gap-3">
          <input placeholder="Company" value={company} onChange={(e) => setCompany(e.target.value)} className={field} />
          <select value={type} onChange={(e) => setType(e.target.value)} className={field}>
            <option value="internship">Internship</option>
            <option value="full_time">Full-time</option>
            <option value="other">Other</option>
          </select>
        </div>
        <input
          placeholder="Link to apply (optional, https://…)"
          value={applyUrl}
          onChange={(e) => setApplyUrl(e.target.value)}
          className={field}
        />
        <textarea
          required
          rows={14}
          placeholder="Paste the full job description"
          value={jd}
          onChange={(e) => setJd(e.target.value)}
          className={field}
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button disabled={saving} className="rounded bg-black px-5 py-2 text-white disabled:opacity-50">
          {saving ? 'Saving…' : 'Save and check my fit'}
        </button>
      </form>
    </main>
  )
}