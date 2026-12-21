import { config } from 'dotenv'
config({ path: '.env.local' })

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { GoogleGenAI } from '@google/genai'

const IN = 'data/eval/queries.txt'
const OUT = 'data/eval/query_candidates.csv'
const MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? 'gemini-embedding-2'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5)

type Hit = { id: string; title: string; company: string }

async function keyword(q: string): Promise<Hit[]> {
  const words = q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 2).slice(0, 6)
  if (!words.length) return []
  const { data, error } = await supabase
    .from('jobs')
    .select('id, title, company, jd_text')
    .eq('is_active', true)
    .is('user_id', null)
    .or(words.flatMap((w) => [`title.ilike.%${w}%`, `company.ilike.%${w}%`, `jd_text.ilike.%${w}%`]).join(','))
    .limit(60)
  if (error) throw error
  return (data ?? [])
    .map((j) => {
      const t = (j.title ?? '').toLowerCase()
      const b = (j.jd_text ?? '').toLowerCase()
      const score = words.reduce((s, w) => s + (t.includes(w) ? 3 : 0) + (b.includes(w) ? 1 : 0), 0)
      return { j, score }
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, 10)
    .map(({ j }) => ({ id: j.id, title: j.title, company: j.company }))
}

async function semantic(q: string): Promise<Hit[]> {
  const res = await ai.models.embedContent({
    model: MODEL,
    contents: `task: search result | query: ${q}`,
    config: { outputDimensionality: 768 },
  })
  const v = res.embeddings?.[0]?.values
  if (!v) throw new Error('No embedding returned')
  const { data, error } = await supabase.rpc('match_jobs', {
    query_embedding: v,
    match_count: 10,
    p_type: null,
    p_location: null,
  })
  if (error) throw error
  return ((data ?? []) as Hit[]).map((j) => ({ id: j.id, title: j.title, company: j.company }))
}

async function main() {
  if (!existsSync(IN)) throw new Error(`Create ${IN} first, with one search per line.`)
  if (existsSync(OUT)) throw new Error(`${OUT} already exists. Delete it first if you want to regenerate.`)

  const queries = readFileSync(IN, 'utf8').split('\n').map((s) => s.trim()).filter(Boolean)
  const lines = ['query,job_id,relevant,title,company,link']

  for (const q of queries) {
    const [k, s] = await Promise.all([keyword(q), semantic(q)])
    const pool = new Map<string, Hit>()
    for (const h of [...k, ...s]) pool.set(h.id, h)
    for (const h of shuffle([...pool.values()])) {
      lines.push([q, h.id, '', h.title, h.company, `http://localhost:3000/jobs/${h.id}`].map(esc).join(','))
    }
    console.log(`${q}: ${pool.size} candidates`)
    await sleep(1000)
  }
  writeFileSync(OUT, lines.join('\n') + '\n')
  console.log(`Wrote ${OUT}`)
}

main().catch((e) => {
  console.error('Failed:', e)
  process.exit(1)
})