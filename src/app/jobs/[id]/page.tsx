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
    <main className="mx-auto max-w-6xl p-8">
      <Link href="/jobs" className="text-sm underline">
        ← Back to search
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <div>
            <h1 className="text-2xl font-semibold">{job.title}</h1>
            <p className="text-gray-700">
              {job.company}
              {job.location ? ` · ${job.location}` : ''}
            </p>
            <p className="text-sm text-gray-500">
              {job.type === 'internship' ? 'Internship' : job.type === 'full_time' ? 'Full-time' : 'Other'}
              {job.work_mode ? ` · ${job.work_mode}` : ''}
              {!job.is_active ? ' · No longer listed' : ''}
            </p>
          </div>

          {canApply && (
            <a
              href={job.apply_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded bg-black px-5 py-2 text-white"
            >
              Apply on {job.company}&apos;s site
            </a>
          )}

          <div className="whitespace-pre-line text-sm leading-6 text-gray-800">{job.jd_text}</div>
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <FitPanel jobId={job.id} />
        </aside>
      </div>
    </main>
  )
}