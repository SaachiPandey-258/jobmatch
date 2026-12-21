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
    <div className="space-y-3">
      <input
        type="file"
        accept="application/pdf"
        onChange={handleFile}
        disabled={loading}
        className="block w-full rounded border p-3 text-sm"
      />
      {loading && <p className="text-sm text-gray-600">Reading your resume… this takes a few seconds.</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  )
}