import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import RoleSuggestions from '@/components/RoleSuggestions'
import { Link } from 'lucide-react'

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
    <main className="mx-auto max-w-4xl p-8">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="mt-2 text-gray-600">Signed in as {String(claims.email ?? '')}</p>
      <form action="/auth/signout" method="post" className="mt-6">
        <button className="rounded border px-4 py-2">Sign out</button>
      </form>
            <a href="/onboarding" className="ml-3 text-sm underline">Edit profile</a>
      <RoleSuggestions />
            <a href="/jobs" className="ml-3 text-sm underline">Browse jobs</a>
        <Link href="/tailor" className="underline">Tailor my resume</Link>
    </main>
  )
}