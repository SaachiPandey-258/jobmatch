import { config } from 'dotenv'
config({ path: '.env.local' })

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { GoogleGenAI } from '@google/genai'

// Only the queries whose labels you trust. Add others here after you redo them.
const KEEP = [
  'cybersecurity internships india',
  'software engineering intern',
  'data engineer',
  'machine learning internship',
  'python backend developer',
  'data analyst',
  'something with data pipelines',
  'fintech analytics',
  'security automation',
]

const FILE = 'data/eval/query_candidates.csv'
const MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? 'gemini-embedding-2'

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQ = false
  const t = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (inQ) {
      if (c === '"') {
        if (t[i + 1] === '"') { cell += '"'; i++ } else inQ = false
      } else cell += c
    } else if (c === '"') inQ = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++
      row.push(cell); cell = ''
      if (row.some((x) => x !== '')) rows.push(row)
      row = []
    } else cell += c
  }
  if (cell !== '' || row.length) { row.push(cell); if (row.some((x) => x !== '')) rows.push(row) }
  return rows
}

async function keyword(q: string): Promise<string[]> {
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
      return { id: j.id as string, score }
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, 10)
    .map((x) => x.id)
}

async function semantic(q: string): Promise<string[]> {
  const res = await ai.models.embedContent({
    model: MODEL,
    contents: `task: search result | query: ${q}`,
    config: { outputDimensionality: 768 },
  })
  const v = res.embeddings?.[0]?.values
  if (!v) throw new Error('No embedding returned')
  const { data, error } = await supabase.rpc('match_jobs', {
    query_embedding: v, match_count: 10, p_type: null, p_location: null,
  })
  if (error) throw error
  return ((data ?? []) as { id: string }[]).map((j) => j.id)
}

// Reciprocal rank fusion of the two ranked lists
function hybrid(a: string[], b: string[]): string[] {
  const score = new Map<string, number>()
  for (const list of [a, b]) list.forEach((id, i) => score.set(id, (score.get(id) ?? 0) + 1 / (60 + i + 1)))
  return [...score.entries()].sort((x, y) => y[1] - x[1]).slice(0, 10).map(([id]) => id)
}

function metrics(ranked: string[], rel: Set<string>, judged: Set<string>) {
  const top5 = ranked.slice(0, 5)
  const top10 = ranked.slice(0, 10)
  const first = top10.findIndex((id) => rel.has(id))
  return {
    p5: top5.filter((id) => rel.has(id)).length / 5,
    r10: top10.filter((id) => rel.has(id)).length / rel.size,
    mrr: first >= 0 ? 1 / (first + 1) : 0,
    unjudged: top10.filter((id) => !judged.has(id)).length,
  }
}

type M = ReturnType<typeof metrics>
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1)
const f = (x: number) => x.toFixed(2)

async function main() {
  const [header, ...body] = parseCsv(readFileSync(FILE, 'utf8'))
  const qi = header.indexOf('query'), ji = header.indexOf('job_id'), ri = header.indexOf('relevant')
  if (qi < 0 || ji < 0 || ri < 0) throw new Error('CSV needs columns: query, job_id, relevant')

  const judged = new Map<string, Set<string>>()
  const relevant = new Map<string, Set<string>>()
  for (const r of body) {
    const q = r[qi]?.trim(), id = r[ji]?.trim()
    if (!q || !id) continue
    if (!judged.has(q)) { judged.set(q, new Set()); relevant.set(q, new Set()) }
    judged.get(q)!.add(id)
    if (r[ri]?.trim() === '1') relevant.get(q)!.add(id)
  }

  const methods = ['keyword', 'semantic', 'hybrid'] as const
  const all: Record<(typeof methods)[number], M[]> = { keyword: [], semantic: [], hybrid: [] }
  const perQuery: Record<string, unknown>[] = []

  for (const q of KEEP) {
    const rel = relevant.get(q)
    if (!rel || rel.size === 0) { console.log(`Skipping "${q}": no relevant rows found`); continue }
    const k = await keyword(q)
    const s = await semantic(q)
    const h = hybrid(k, s)
    const row: Record<string, unknown> = { query: q, relevant: rel.size }
    for (const [name, ranked] of [['keyword', k], ['semantic', s], ['hybrid', h]] as const) {
      const m = metrics(ranked, rel, judged.get(q)!)
      all[name].push(m)
      row[name] = m
    }
    perQuery.push(row)
    const k_ = row.keyword as M, s_ = row.semantic as M, h_ = row.hybrid as M
    console.log(
      `${q.padEnd(34)} R=${String(rel.size).padStart(2)}  ` +
      `kw P@5 ${f(k_.p5)} R@10 ${f(k_.r10)}  |  sem P@5 ${f(s_.p5)} R@10 ${f(s_.r10)}  |  hyb P@5 ${f(h_.p5)} R@10 ${f(h_.r10)}`
    )
    await sleep(1000)
  }

  const n = all.keyword.length
  const lines = [
    `Retrieval evaluation: ${n} hand-labelled queries`,
    '',
    '| Method | Precision@5 | Recall@10 | MRR | Unjudged in top 10 |',
    '|---|---|---|---|---|',
  ]
  for (const name of methods) {
    const a = all[name]
    lines.push(
      `| ${name} | ${f(mean(a.map((x) => x.p5)))} | ${f(mean(a.map((x) => x.r10)))} | ${f(mean(a.map((x) => x.mrr)))} | ${f(mean(a.map((x) => x.unjudged)))} |`
    )
  }
  const text = lines.join('\n')
  console.log('\n' + text)

  mkdirSync('data/eval/results', { recursive: true })
  writeFileSync('data/eval/results/retrieval.md', text + '\n')
  writeFileSync('data/eval/results/retrieval.json', JSON.stringify(perQuery, null, 2))
  console.log('\nSaved to data/eval/results/')
}

main().catch((e) => {
  console.error('Failed:', e)
  process.exit(1)
})