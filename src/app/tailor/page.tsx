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
    <main className="mx-auto max-w-3xl p-6">
      <Link href="/dashboard" className="text-sm underline">
        ← Dashboard
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Tailor my resume</h1>
      <p className="mt-1 text-sm text-gray-600">
        Pick a job. Found one somewhere else?{' '}
        <Link href="/jobs/paste" className="underline">
          Paste its description
        </Link>{' '}
        and it will appear here.
      </p>
      <TailorPicker jobs={jobs ?? []} />
    </main>
  )
}