'use client'

import { useState } from 'react'
import type { ParsedResume } from '@/lib/llm/schemas'

export default function ResumeUpload({ onParsed }: { onParsed: (r: ParsedResume) => void }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setLoading(true)
    setError('')

    const body = new FormData()
    body.append('file', file)
    const res = await fetch('/api/resume/parse', { method: 'POST', body })
    const json = await res.json().catch(() => ({}))
    setLoading(false)

    if (!res.ok) return setError(json.error ?? 'Something went wrong')
    onParsed(json.parsed)
  }

  return (
    <div className="mt-5 space-y-3">
      <input
        type="file"
        accept="application/pdf"
        onChange={handleFile}
        disabled={loading}
        className="block w-full rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-4 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-neutral-950 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"
      />
      {loading && <p role="status" className="text-sm text-neutral-600">Reading your resume… this takes a few seconds.</p>}
      {error && <p role="alert" className="rounded-xl border border-neutral-300 bg-neutral-50 p-3 text-sm text-neutral-700">{error}</p>}
    </div>
  )
}
