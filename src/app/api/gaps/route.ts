import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { profileToText } from '@/lib/fit/inputs'
import { atsCoverage } from '@/lib/fit/score'
import { FAMILY_IDS } from '@/lib/gaps/families'
const SYNONYMS: [RegExp, string][] = [
  [/\bml\b|scikit|sklearn|xgboost|tensorflow|pytorch|keras|random forest|neural network/i, 'machine learning'],
  [/pgvector|supabase|postgres/i, 'postgresql'],
  [/\brag\b|gemini|openai|langchain|\bllms?\b|large language/i, 'llm'],
]

function expand(text: string) {
  const extra = SYNONYMS.filter(([re]) => re.test(text)).map(([, s]) => s)
  return extra.length ? `${text}\nAlso evidenced: ${extra.join(', ')}` : text
}
export async function GET(request: Request) {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims?.sub
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const family = new URL(request.url).searchParams.get('family') ?? 'software_engineering'
  if (!FAMILY_IDS.includes(family)) return NextResponse.json({ error: 'Unknown family' }, { status: 400 })

  const [{ data: profile }, { data: demand, error }] = await Promise.all([
    supabase
      .from('profiles')
      .select('skills, education, experience, projects, certifications, onboarded')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('skill_demand_by_family')
      .select('skill, jobs_count, required_count, family_jobs')
      .eq('family', family)
      .order('jobs_count', { ascending: false })
      .limit(25),
  ])
  if (error) {
    console.error('Gaps query failed:', error)
    return NextResponse.json({ error: 'Could not load skill demand' }, { status: 500 })
  }
  if (!profile?.onboarded) return NextResponse.json({ error: 'Complete your profile first' }, { status: 400 })

  const rows = demand ?? []
  const { matched } = atsCoverage(
    rows.map((r) => r.skill as string),
    expand(profileToText(profile as Parameters<typeof profileToText>[0]))
  )
  const have = new Set(matched)
  const familyJobs = Number(rows[0]?.family_jobs ?? 0)

  return NextResponse.json({
    family,
    jobs: familyJobs,
    skills: rows.map((r) => ({
      skill: r.skill as string,
      jobs: Number(r.jobs_count),
      required: Number(r.required_count),
      share: familyJobs ? Math.round((100 * Number(r.jobs_count)) / familyJobs) : 0,
      have: have.has(r.skill as string),
    })),
  })
}