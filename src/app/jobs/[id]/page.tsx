import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import FitPanel from '@/components/FitPanel'
import { createClient } from '@/lib/supabase/server'

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims) redirect('/login')

  const { data: job } = await supabase.from('jobs').select('*').eq('id', id).maybeSingle()
  if (!job) notFound()

  const canApply = /^https?:\/\//i.test(job.apply_url ?? '')

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-7 sm:px-8 sm:py-9">
      <Link href="/jobs" className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-black">
        ← Back to search
      </Link>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_370px]">
        <div className="min-w-0 space-y-4">
          <section className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-neutral-200 bg-neutral-50 text-base font-bold text-neutral-500">
                {job.company.trim().slice(0, 1).toUpperCase() || 'J'}
              </span>
              <div className="min-w-0">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{job.title}</h1>
                <p className="mt-1 font-medium text-neutral-700">
                  {job.company}{job.location ? ` · ${job.location}` : ''}
                </p>
                <p className="mt-2 text-sm text-neutral-500">
                  {job.type === 'internship' ? 'Internship' : job.type === 'full_time' ? 'Full-time' : 'Other'}
                  {job.work_mode ? ` · ${job.work_mode}` : ''}
                  {!job.is_active ? ' · No longer listed' : ''}
                </p>
              </div>
            </div>
            {canApply && (
              <a href={job.apply_url} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex rounded-xl bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700">
                Apply on {job.company}&apos;s site <span className="ml-2" aria-hidden="true">↗</span>
              </a>
            )}
          </section>

          <section className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
            <h2 className="text-lg font-semibold tracking-tight">Full job description</h2>
            <div className="mt-4 whitespace-pre-line text-sm leading-7 text-neutral-700">{job.jd_text}</div>
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <FitPanel jobId={job.id} />
        </aside>
      </div>
    </main>
  )
}
