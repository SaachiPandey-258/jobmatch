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
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <Link href="/dashboard" className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-black">
        ← Dashboard
      </Link>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Career planning</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Plan for your roles</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
        Choose a saved role to see skills from similar jobs, learning suggestions, and project ideas.
      </p>
      <RolePlan roles={titles} />
    </main>
  )
}
