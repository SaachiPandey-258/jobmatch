import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import RoleSuggestions from '@/components/RoleSuggestions'
import Link from 'next/link'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('onboarded')
    .eq('user_id', claims.sub)
    .maybeSingle()

  if (!profile?.onboarded) redirect('/onboarding')

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Your workspace</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="mt-1 text-sm text-neutral-600">Signed in as {String(claims.email ?? '')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/agent" className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold underline underline-offset-4 hover:bg-neutral-100">Weekly job hunt agent</Link>
          <Link href="/onboarding" className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-neutral-100">Edit profile</Link>
          <form action="/auth/signout" method="post">
            <button className="rounded-xl bg-neutral-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-700">Sign out</button>
          </form>
        </div>
      </div>

      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        {[
          { href: '/jobs', title: 'Browse openings', body: 'Search roles by title, place, and work mode.' },
          { href: '/gaps', title: 'Explore skill demand', body: 'See skills often requested in tracked jobs.' },
          { href: '/tailor', title: 'Tailor your resume', body: 'Bring relevant experience to the front.' },
        ].map((item) => (
          <Link key={item.href} href={item.href} className="rounded-2xl border border-neutral-200 bg-white p-5 transition hover:border-neutral-400 hover:shadow-sm">
            <h2 className="font-semibold tracking-tight">{item.title} <span aria-hidden="true">↗</span></h2>
            <p className="mt-1 text-sm leading-6 text-neutral-600">{item.body}</p>
          </Link>
        ))}
      </div>
      <RoleSuggestions />
    </main>
  )
}
