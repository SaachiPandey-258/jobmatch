import Link from 'next/link'
import { redirect } from 'next/navigation'
import ChatPanel from '@/components/ChatPanel'
import { createClient } from '@/lib/supabase/server'

export default async function ChatPage() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect('/login')

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
      <Link href="/dashboard" className="text-sm font-medium text-neutral-600 underline underline-offset-4 hover:text-black">
        ← Dashboard
      </Link>
      <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Personal job search</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Ask JobMatch</h1>
      <p className="mb-5 mt-2 text-sm leading-6 text-neutral-600">Ask about roles, job listings, or how your profile fits. You choose whether to save any suggestions.</p>
      <ChatPanel />
    </main>
  )
}
