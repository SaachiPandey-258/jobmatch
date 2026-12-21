import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import RolePlan from '@/components/RolePlan'

export default async function PlanPage() {
  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub

  const { data } = userId
    ? await supabase.from('desired_roles').select('*').eq('user_id', userId).limit(30)
    : { data: [] as Record<string, unknown>[] }
  const titles = [
    ...new Set(
      ((data ?? []) as Record<string, unknown>[])
        .map((r) => String(r.title ?? r.role ?? r.name ?? '').trim())
        .filter(Boolean)
    ),
  ]

  return (
    <main className="mx-auto max-w-3xl p-6">
      <Link href="/dashboard" className="text-sm underline">
        ← Dashboard
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Plan for my roles</h1>
      <p className="mt-1 text-sm text-gray-600">
        For each role you saved: what similar jobs ask for, what you are missing, and what to do about it.
      </p>
      <RolePlan roles={titles} />
    </main>
  )
}