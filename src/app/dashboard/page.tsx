import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (!claims) redirect('/login')

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="mt-2 text-gray-600">Signed in as {String(claims.email ?? '')}</p>
      <form action="/auth/signout" method="post" className="mt-6">
        <button className="rounded border px-4 py-2">Sign out</button>
      </form>
    </main>
  )
}