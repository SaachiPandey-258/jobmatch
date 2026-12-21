import Link from 'next/link'
import { redirect } from 'next/navigation'
import ChatPanel from '@/components/ChatPanel'
import { createClient } from '@/lib/supabase/server'

export default async function ChatPage() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect('/login')

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-8">
      <Link href="/dashboard" className="text-sm underline">
        ← Dashboard
      </Link>
      <h1 className="text-2xl font-semibold">Ask JobMatch</h1>
      <ChatPanel />
    </main>
  )
}