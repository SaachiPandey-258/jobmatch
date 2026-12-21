import type { SupabaseClient } from '@supabase/supabase-js'
import { sha256 } from '@/lib/resume/hash'
import type { FitResult } from './score'
const FIT_VERSION = 'v2' // change this whenever the fit prompt changes
type Profile = {
  skills: string[]
  education: { institution: string; degree: string | null; field: string | null; start_year: number | null; end_year: number | null; grade: string | null }[]
  experience: { company: string; role: string; start: string | null; end: string | null; bullets: string[] }[]
  projects: { name: string; description: string; tech: string[] }[]
  certifications: string[]
}

export function profileToText(p: Profile) {
  const lines: string[] = [`Skills: ${p.skills.join(', ')}`]
  for (const e of p.education) {
    lines.push(
      `Education: ${[e.degree, e.field, e.institution, e.start_year, e.end_year, e.grade].filter(Boolean).join(' | ')}`
    )
  }
  for (const x of p.experience) {
    lines.push(
      `Experience: ${x.role} at ${x.company} (${x.start ?? '?'} to ${x.end ?? '?'})\n${x.bullets.map((b) => `- ${b}`).join('\n')}`
    )
  }
  for (const pr of p.projects) {
    lines.push(`Project: ${pr.name} [${pr.tech.join(', ')}]\n${pr.description}`)
  }
  if (p.certifications.length) lines.push(`Certifications: ${p.certifications.join(', ')}`)
  return lines.join('\n')
}

export async function loadFitInputs(supabase: SupabaseClient, userId: string, jobId: string) {
  const [{ data: profile }, { data: job }] = await Promise.all([
    supabase
      .from('profiles')
      .select('skills, education, experience, projects, certifications, onboarded')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase.from('jobs').select('id, title, company, type, jd_text').eq('id', jobId).maybeSingle(),
  ])
  if (!profile?.onboarded) return { error: 'Complete your profile first', status: 400 }
  if (!job) return { error: 'Job not found', status: 404 }

  const profileText = profileToText(profile as Profile)
  return {
    job: job as { id: string; title: string; company: string; type: string; jd_text: string },
    profileText,
    profileHash: sha256(profileText),
    jdHash: sha256(`${FIT_VERSION}:${job.jd_text}`),
  }
}

export async function findCached(
  supabase: SupabaseClient,
  userId: string,
  jobId: string,
  profileHash: string,
  jdHash: string
) {
  const { data } = await supabase
    .from('fit_scores')
    .select('result')
    .eq('user_id', userId)
    .eq('job_id', jobId)
    .eq('profile_hash', profileHash)
    .eq('jd_hash', jdHash)
    .maybeSingle()
  return (data?.result as FitResult | undefined) ?? null
}