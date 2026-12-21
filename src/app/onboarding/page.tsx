'use client'

import { useState } from 'react'
import ResumeUpload from '@/components/ResumeUpload'
import OnboardingForm from '@/components/OnboardingForm'
import type { ParsedResume } from '@/lib/llm/schemas'

export default function OnboardingPage() {
  const [parsed, setParsed] = useState<ParsedResume | null>(null)

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Profile setup</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Tell us about your experience</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">Your profile helps JobMatch find relevant roles and explain how your experience lines up.</p>
      {parsed ? (
        <div className="mt-6"><OnboardingForm parsed={parsed} /></div>
      ) : (
        <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="font-semibold">Start with your resume</h2>
          <p className="mt-1 text-sm leading-6 text-neutral-600">Upload a PDF and we&apos;ll draft the profile fields for you to review.</p>
          <ResumeUpload onParsed={setParsed} />
        </div>
      )}
    </main>
  )
}
