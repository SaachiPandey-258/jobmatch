import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

const PAGE_SIZE = 20

type SearchParams = { q?: string; type?: string; location?: string; mode?: string; page?: string }

const clean = (s: string) => s.replace(/[,()%*\\]/g, ' ').trim()
const TYPE_LABEL: Record<string, string> = {
  internship: 'Internship',
  full_time: 'Full-time',
  other: 'Other',
}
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
  if (sp.mode === 'onsite' || sp.mode === 'hybrid' || sp.mode === 'remote') {
    query = query.eq('work_mode', sp.mode)
  }
  if (sp.location && clean(sp.location)) query = query.ilike('location', `%${clean(sp.location)}%`)
  if (sp.q && clean(sp.q)) {
    const s = clean(sp.q)
    query = query.or(`title.ilike.%${s}%,company.ilike.%${s}%,jd_text.ilike.%${s}%`)
  }

  const { data: jobs, count, error } = await query
    .order('posted_at', { ascending: false, nullsFirst: false })
    .range(from, from + PAGE_SIZE - 1)

  const total = count ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const link = (p: number) => {
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries(sp)) if (v && k !== 'page') params.set(k, v)
    params.set('page', String(p))
    return `/jobs?${params.toString()}`
  }

  const field = 'rounded border px-3 py-2 text-sm'

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Find jobs and internships</h1>
        <Link href="/dashboard" className="text-sm underline">
          Dashboard
        </Link>
      </div>

      <form className="grid gap-3 sm:grid-cols-5">
        <input
          name="q"
          defaultValue={sp.q ?? ''}
          placeholder="Role, company or skill"
          className={`${field} sm:col-span-2`}
        />
        <input name="location" defaultValue={sp.location ?? ''} placeholder="City" className={field} />
        <select name="type" defaultValue={sp.type ?? ''} className={field}>
          <option value="">Any type</option>
          <option value="internship">Internship</option>
          <option value="full_time">Full-time</option>
        </select>
        <select name="mode" defaultValue={sp.mode ?? ''} className={field}>
          <option value="">Any work mode</option>
          <option value="onsite">On-site</option>
          <option value="hybrid">Hybrid</option>
          <option value="remote">Remote</option>
        </select>
        <button className="rounded bg-black px-4 py-2 text-sm text-white sm:col-span-5 sm:w-32">
          Search
        </button>
      </form>

      {error && <p className="text-sm text-red-600">Could not load jobs.</p>}
      <p className="text-sm text-gray-600">{total} jobs found</p>

      <div className="grid gap-3">
        {(jobs ?? []).map((j) => (
          <Link
            key={j.id}
            href={`/jobs/${j.id}`}
            className="block space-y-1 rounded border p-4 hover:bg-gray-50"
          >
            <h2 className="font-medium">{j.title}</h2>
            <p className="text-sm text-gray-700">
              {j.company}
              {j.location ? ` · ${j.location}` : ''}
            </p>
            <p className="text-xs text-gray-500">
              {TYPE_LABEL[j.type] ?? j.type}
              {j.work_mode ? ` · ${MODE_LABEL[j.work_mode]}` : ''}
            </p>
          </Link>
        ))}
      </div>

      <div className="flex items-center justify-between text-sm">
        {page > 1 ? <Link href={link(page - 1)} className="underline">← Previous</Link> : <span />}
        <span className="text-gray-500">Page {page} of {pages}</span>
        {page < pages ? <Link href={link(page + 1)} className="underline">Next →</Link> : <span />}
      </div>
    </main>
  )
}