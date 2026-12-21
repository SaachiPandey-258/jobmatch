import { config } from 'dotenv'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { fetchAshby, fetchGreenhouse, fetchLever, isIndia } from './sources'

config({ path: '.env.local' })

type Company = { name: string; source: 'greenhouse' | 'lever' | 'ashby'; token: string }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Missing Supabase variables in .env.local')

  const supabase = createClient(url, key)
  const companies: Company[] = JSON.parse(readFileSync('scripts/companies.json', 'utf8'))
  const runStart = new Date().toISOString()
  let total = 0

  for (const c of companies) {
    try {
      const all =
        c.source === 'greenhouse'
          ? await fetchGreenhouse(c.name, c.token)
          : c.source === 'lever'
            ? await fetchLever(c.name, c.token)
            : await fetchAshby(c.name, c.token)

      const india = all.filter((j) => isIndia(j.location) && j.jd_text.length > 0)
      const unique = [...new Map(india.map((j) => [j.external_id, j])).values()]
      const rows = unique.map((j) => ({ ...j, is_active: true, fetched_at: runStart }))

      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await supabase
          .from('jobs')
          .upsert(rows.slice(i, i + 200), { onConflict: 'source,external_id' })
        if (error) throw new Error(error.message)
      }

      // Anything from this company we did not see this run has been taken down.
      await supabase
        .from('jobs')
        .update({ is_active: false })
        .eq('source', c.source)
        .eq('company', c.name)
        .lt('fetched_at', runStart)

      total += rows.length
      console.log(`${c.name}: ${all.length} jobs on board, ${rows.length} in India`)
    } catch (e) {
      console.log(`${c.name}: FAILED - ${e instanceof Error ? e.message : String(e)}`)
    }
    await sleep(500)
  }
  console.log(`Done. ${total} India jobs saved.`)
}

main()