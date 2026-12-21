import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import TailorPicker from '@/components/TailorPicker'

export default async function TailorPage() {
  const supabase = await createClient()
  const { data: jobs } = await supabase
    .from('jobs')
    .select('id, title, company, type, user_id')
    .eq('is_active', true)
    .order('title')
    .limit(1000)

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <Link href="/dashboard" className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-black">
        ← Dashboard
      </Link>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Resume tools</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Tailor your resume</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-neutral-600">
        Choose a job to bring your most relevant experience forward. Have a posting from elsewhere?{' '}
        <Link href="/jobs/paste" className="font-semibold underline underline-offset-4">Paste the description</Link> first.
      </p>
      <TailorPicker jobs={jobs ?? []} />
    </main>
  )
}
