'use client'

import { useState } from 'react'
import ResumeUpload from '@/components/ResumeUpload'
import OnboardingForm from '@/components/OnboardingForm'
import type { ParsedResume } from '@/lib/llm/schemas'

export default function OnboardingPage() {
  const [parsed, setParsed] = useState<ParsedResume | null>(null)

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-8">
      <h1 className="text-2xl font-semibold">Set up your profile</h1>
      {parsed ? (
        <OnboardingForm parsed={parsed} />
      ) : (
        <>
          <p className="text-gray-600">
            Upload your resume as a PDF and we&apos;ll fill in the details for you.
          </p>
          <ResumeUpload onParsed={setParsed} />
        </>
      )}
    </main>
  )
}