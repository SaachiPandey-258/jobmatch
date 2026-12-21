import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

const PAGE_SIZE = 20
type SearchParams = { q?: string; type?: string; location?: string; mode?: string; page?: string }
const clean = (s: string) => s.replace(/[,()%*\\]/g, ' ').trim()
const TYPE_LABEL: Record<string, string> = { internship: 'Internship', full_time: 'Full-time', other: 'Other' }
const MODE_LABEL: Record<string, string> = { onsite: 'On-site', hybrid: 'Hybrid', remote: 'Remote' }

export default async function JobsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  if (!auth?.claims) redirect('/login')

  const page = Math.max(1, Number(sp.page) || 1)
  const from = (page - 1) * PAGE_SIZE
  let query = supabase
    .from('jobs')
    .select('id, title, company, type, location, work_mode, posted_at', { count: 'exact' })
    .eq('is_active', true)
    .is('user_id', null)

  if (sp.type === 'internship' || sp.type === 'full_time') query = query.eq('type', sp.type)
  if (sp.mode === 'onsite' || sp.mode === 'hybrid' || sp.mode === 'remote') query = query.eq('work_mode', sp.mode)
  if (sp.location && clean(sp.location)) query = query.ilike('location', `%${clean(sp.location)}%`)
  if (sp.q && clean(sp.q)) {
    const term = clean(sp.q)
    query = query.or(`title.ilike.%${term}%,company.ilike.%${term}%,jd_text.ilike.%${term}%`)
  }

  const { data: jobs, count, error } = await query
    .order('posted_at', { ascending: false, nullsFirst: false })
    .range(from, from + PAGE_SIZE - 1)
  const total = count ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const link = (p: number) => {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(sp)) if (value && key !== 'page') params.set(key, value)
    params.set('page', String(p))
    return `/jobs?${params.toString()}`
  }
  const field = 'min-w-0 rounded-xl border border-neutral-300 bg-white px-3.5 py-3 text-sm outline-none transition placeholder:text-neutral-400 focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200'

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Job search</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Find your next opportunity</h1>
        <p className="mt-2 text-sm text-neutral-600">Search roles from the company boards JobMatch tracks.</p>
      </div>

      <form action="/jobs" className="grid gap-3 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm md:grid-cols-[1.3fr_1fr_0.8fr_0.9fr_auto] md:items-center">
        <input name="q" defaultValue={sp.q ?? ''} placeholder="Job title, skill, or company" aria-label="Job title, skill, or company" className={field} />
        <input name="location" defaultValue={sp.location ?? ''} placeholder="City or remote" aria-label="City or remote" className={field} />
        <select name="type" defaultValue={sp.type ?? ''} aria-label="Job type" className={field}>
          <option value="">Any type</option>
          <option value="internship">Internship</option>
          <option value="full_time">Full-time</option>
        </select>
        <select name="mode" defaultValue={sp.mode ?? ''} aria-label="Work mode" className={field}>
          <option value="">Any work mode</option>
          <option value="onsite">On-site</option>
          <option value="hybrid">Hybrid</option>
          <option value="remote">Remote</option>
        </select>
        <button className="rounded-xl bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700">Search</button>
      </form>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section>
          <div className="mb-3 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Job listings</h2>
              <p className="mt-0.5 text-sm text-neutral-500">{total} {total === 1 ? 'opening' : 'openings'} found</p>
            </div>
            <span className="hidden text-xs text-neutral-500 sm:inline">Sorted by recently updated</span>
          </div>

          {error && <p className="mb-3 rounded-xl border border-neutral-300 bg-white p-4 text-sm">Could not load jobs. Please try again.</p>}
          <div className="space-y-3">
            {(jobs ?? []).map((job) => (
              <Link key={job.id} href={`/jobs/${job.id}`} className="group block rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-neutral-400 hover:shadow-md sm:p-6">
                <div className="flex items-start gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-neutral-200 bg-neutral-50 text-sm font-bold text-neutral-500">
                    {job.company.trim().slice(0, 1).toUpperCase() || 'J'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-semibold leading-snug tracking-tight group-hover:underline">{job.title}</h3>
                    <p className="mt-1 text-sm font-medium text-neutral-700">{job.company}</p>
                    <p className="mt-2 text-sm text-neutral-600">{[job.location, TYPE_LABEL[job.type] ?? job.type, job.work_mode ? MODE_LABEL[job.work_mode] : null].filter(Boolean).join(' · ')}</p>
                    <span className="mt-4 inline-flex rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-600">View details and fit</span>
                  </div>
                  <span aria-hidden="true" className="hidden text-xl text-neutral-400 transition group-hover:translate-x-0.5 group-hover:text-neutral-950 sm:block">↗</span>
                </div>
              </Link>
            ))}
            {(jobs ?? []).length === 0 && !error && (
              <div className="rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
                <h3 className="font-semibold">No matching openings yet</h3>
                <p className="mt-1 text-sm text-neutral-600">Try a broader title or a nearby location.</p>
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm">
            {page > 1 ? <Link href={link(page - 1)} className="font-medium underline underline-offset-4">← Previous</Link> : <span />}
            <span className="text-neutral-500">Page {page} of {pages}</span>
            {page < pages ? <Link href={link(page + 1)} className="font-medium underline underline-offset-4">Next →</Link> : <span />}
          </div>
        </section>

        <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-neutral-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">Make the search yours</p>
            <h2 className="mt-3 text-lg font-semibold tracking-tight">See how a role fits your profile</h2>
            <p className="mt-2 text-sm leading-6 text-neutral-600">Add your experience to get role suggestions and a clearer view of your strengths.</p>
            <Link href="/dashboard" className="mt-4 inline-flex rounded-xl bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-700">Open dashboard</Link>
          </div>
          <div className="rounded-2xl border border-neutral-200 bg-neutral-100 p-5">
            <h2 className="text-sm font-semibold">About these listings</h2>
            <p className="mt-2 text-sm leading-6 text-neutral-600">JobMatch tracks selected company career boards. Check the employer&apos;s page for the latest details before applying.</p>
          </div>
        </aside>
      </div>
    </main>
  )
}
