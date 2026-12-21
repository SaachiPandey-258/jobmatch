import { config } from 'dotenv'
config({ path: '.env.local' })

import { existsSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const OUT = 'data/eval/fit_labels.csv'
const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5)

async function main() {
  if (existsSync(OUT)) throw new Error(`${OUT} already exists. Delete it first if you want a new sample.`)

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data, error } = await supabase
    .from('jobs')
    .select('id, title, company, type, location, user_id')
    .eq('is_active', true)
    .limit(2000)
  if (error) throw error
  const rows = data ?? []

  const pasted = rows.filter((r) => r.user_id)
  const shared = rows.filter((r) => !r.user_id)
  const interns = shuffle(shared.filter((r) => r.type === 'internship')).slice(0, 8)
  const taken = new Set([...pasted, ...interns].map((r) => r.id))
  const rest = shuffle(shared.filter((r) => !taken.has(r.id))).slice(0, Math.max(0, 40 - pasted.length - interns.length))
  const picked = [...pasted, ...interns, ...rest]

  const lines = ['job_id,my_label,title,company,type,location,link']
  for (const r of picked) {
    lines.push(
      [r.id, '', r.title, r.company, r.type, r.location, `http://localhost:3000/jobs/${r.id}`].map(esc).join(',')
    )
  }
  writeFileSync(OUT, lines.join('\n') + '\n')
  console.log(`Wrote ${picked.length} jobs to ${OUT} (${pasted.length} pasted by you)`)
}

main().catch((e) => {
  console.error('Failed:', e)
  process.exit(1)
})