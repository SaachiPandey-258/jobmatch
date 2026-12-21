import Link from 'next/link'
import AgentRun from '@/components/AgentRun'

export default function AgentPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <Link href="/dashboard" className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-black">
        ← Dashboard
      </Link>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Your weekly workflow</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Weekly job hunt agent</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-600">
        JobMatch checks your saved roles, finds matching jobs, reads saved fit scores, drafts fact-checked resumes for strong matches, and highlights skill gaps. You review everything before it is saved.
      </p>
      <div className="mt-6 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6">
        <AgentRun />
      </div>
    </main>
  )
}
