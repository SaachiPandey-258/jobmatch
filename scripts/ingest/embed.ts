import { config } from 'dotenv'
config({ path: '.env.local' })

import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { GoogleGenAI } from '@google/genai'

const MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? 'gemini-embedding-2'
const BATCH = 10

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const sha = (s: string) => createHash('sha256').update(s).digest('hex')

type Job = {
  id: string
  title: string
  company: string
  location: string | null
  jd_text: string | null
  embedded_hash: string | null
}

function docText(j: Job) {
  return `title: ${j.title} | text: ${j.company}. ${j.location ?? ''}\n${(j.jd_text ?? '').slice(0, 6000)}`
}

async function embedBatch(texts: string[]): Promise<number[][]> {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await ai.models.embedContent({
        model: MODEL,
        // one Content per text, so we get one embedding per text
        contents: texts.map((t) => ({ parts: [{ text: t }] })),
        config: { outputDimensionality: 768 },
      })
      const out = (res.embeddings ?? []).map((e) => e.values ?? [])
      if (out.length !== texts.length || out.some((v) => v.length !== 768)) {
        throw new Error(`Expected ${texts.length} embeddings of 768 dims, got ${out.length}`)
      }
      return out
    } catch (e) {
      console.error(`Embedding attempt ${attempt} failed:`, e instanceof Error ? e.message : e)
      if (attempt === 4) throw e
      await sleep(attempt * 5000)
    }
  }
  throw new Error('unreachable')
}

async function main() {
  for (const k of ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'GEMINI_API_KEY']) {
    if (!process.env[k]) throw new Error(`Missing ${k} in .env.local`)
  }

  const jobs: Job[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('jobs')
      .select('id, title, company, location, jd_text, embedded_hash')
      .eq('is_active', true)
      .is('user_id', null)
      .order('id')
      .range(from, from + 999)
    if (error) throw error
    jobs.push(...(data as Job[]))
    if (!data || data.length < 1000) break
  }

  const todo = jobs
    .map((j) => {
      const text = docText(j)
      return { job: j, text, hash: sha(`${MODEL}:${text}`) }
    })
    .filter((x) => x.job.embedded_hash !== x.hash)

  console.log(`${jobs.length} active jobs, ${todo.length} need embedding`)

  let done = 0
  for (let i = 0; i < todo.length; i += BATCH) {
    const chunk = todo.slice(i, i + BATCH)
    const vectors = await embedBatch(chunk.map((c) => c.text))

    await Promise.all(
      chunk.map(async (c, idx) => {
        const { error } = await supabase
          .from('jobs')
          .update({ embedding: JSON.stringify(vectors[idx]), embedded_hash: c.hash })
          .eq('id', c.job.id)
        if (error) throw error
      })
    )

    done += chunk.length
    console.log(`Embedded ${done}/${todo.length}`)
    await sleep(1000)
  }

  console.log('Done.')
}

main().catch((e) => {
  console.error('Embed failed:', e)
  process.exit(1)
})