import { createClient } from '@/lib/supabase/server'
import type { Profile } from '@/lib/tailor/build'

type Claims = { sub?: string; email?: string; user_metadata?: { full_name?: string; name?: string } }

export async function authUser() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const c = (data?.claims ?? {}) as Claims
  return {
    supabase,
    userId: c.sub,
    header: { name: c.user_metadata?.full_name ?? c.user_metadata?.name ?? '', email: c.email ?? '' },
  }
}

export async function loadProfile(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<Profile | null> {
  const { data } = await supabase
    .from('profiles')
    .select('skills, education, experience, projects, certifications, onboarded')
    .eq('user_id', userId)
    .maybeSingle()
  if (!data?.onboarded) return null
  return {
    skills: data.skills ?? [],
    education: data.education ?? [],
    experience: data.experience ?? [],
    projects: data.projects ?? [],
    certifications: data.certifications ?? [],
  }
}