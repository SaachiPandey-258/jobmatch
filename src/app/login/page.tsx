'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    const { data, error } =
      mode === 'login'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${location.origin}/auth/callback` },
          })

    setLoading(false)
    if (error) return setMessage(error.message)

    if (data.session) {
      router.push('/dashboard')
      router.refresh()
    } else {
      setMessage('Check your email to confirm your account, then log in.')
    }
  }

  async function handleGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${location.origin}/auth/callback` },
    })
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 items-start justify-center px-5 py-10 sm:px-8 sm:py-16">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-neutral-500">Welcome to JobMatch</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">
          {mode === 'login' ? 'Sign in to continue' : 'Create your account'}
        </h1>
        <p className="mt-2 text-sm leading-6 text-neutral-600">Save roles, compare jobs with your profile, and plan your next steps.</p>

        <button onClick={handleGoogle} className="mt-6 w-full rounded-xl border border-neutral-300 px-4 py-3 text-sm font-semibold transition hover:bg-neutral-50">
          Continue with Google
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-neutral-500"><span className="h-px flex-1 bg-neutral-200" />or use email<span className="h-px flex-1 bg-neutral-200" /></div>

        <form onSubmit={handleEmail} className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium">
            Email
            <input type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-neutral-300 px-3.5 py-3 font-normal outline-none placeholder:text-neutral-400 focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Password
            <input type="password" required minLength={6} placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-neutral-300 px-3.5 py-3 font-normal outline-none placeholder:text-neutral-400 focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200" />
          </label>
          <button disabled={loading} className="w-full rounded-xl bg-neutral-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50">
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        {message && <p role="status" className="mt-4 rounded-xl border border-neutral-300 bg-neutral-50 p-3 text-sm leading-5 text-neutral-700">{message}</p>}

        <button onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="mt-5 text-sm font-medium underline underline-offset-4">
          {mode === 'login' ? 'New here? Create an account' : 'Already have an account? Sign in'}
        </button>
      </div>
    </main>
  )
}
