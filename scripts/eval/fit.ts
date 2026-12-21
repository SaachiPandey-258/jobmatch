import './env'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { generateJson } from '@/lib/llm/client'
import { fitSchema } from '@/lib/llm/schemas'
import { FIT_SYSTEM } from '@/lib/llm/prompts/fit'
import { findCached, loadFitInputs } from '@/lib/fit/inputs'
import { buildResult, type FitResult } from '@/lib/fit/score'
import { parseCsv } from './csv'

const FILE = 'data/eval/fit_labels.csv'
const LABELS = ['weak', 'partial', 'good', 'strong']
const BANDS = ['Weak fit', 'Partial fit', 'Good fit', 'Strong fit']
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const stabilityN = Number(process.argv.find((a) => a.startsWith('--stability='))?.split('=')[1] ?? 0)

type Inputs = Exclude<Awaited<ReturnType<typeof loadFitInputs>>, { error: string; status: number }>
type Row = { jobId: string; title: string; company: string; label: number; score: number; band: number }

// Keep this identical to the prompt built in src/app/api/fit/route.ts
async function fresh(inputs: Inputs): Promise<FitResult> {
  const raw = await generateJson({
    system: FIT_SYSTEM,
    user: [
      `JOB TITLE: ${inputs.job.title}`,
      `COMPANY: ${inputs.job.company}`,
      `TYPE: ${inputs.job.type}`,
      `\nJOB DESCRIPTION:\n${inputs.job.jd_text.slice(0, 12000)}`,
      `\nCANDIDATE PROFILE:\n${inputs.profileText}`,
    ].join('\n'),
    schema: fitSchema,
  })
  return buildResult(raw, inputs.profileText)
}

async function getResult(supabase: SupabaseClient, userId: string, jobId: string) {
  const inputs = await loadFitInputs(supabase, userId, jobId)
  if ('error' in inputs) throw new Error(inputs.error)
  let result = await findCached(supabase, userId, jobId, inputs.profileHash, inputs.jdHash)
  const cached = !!result
  if (!result) {
    result = await fresh(inputs)
    const { error } = await supabase.from('fit_scores').upsert(
      { user_id: userId, job_id: jobId, profile_hash: inputs.profileHash, jd_hash: inputs.jdHash, score: result.score, result },
      { onConflict: 'user_id,job_id,profile_hash,jd_hash' }
    )
    if (error) console.warn('  (could not cache:', error.message + ')')
  }
  return { inputs, result, cached }
}

function ranks(xs: number[]): number[] {
  const idx = xs.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0])
  const r = new Array<number>(xs.length)
  let i = 0
  while (i < idx.length) {
    let j = i
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++
    const avg = (i + j) / 2 + 1
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg
    i = j + 1
  }
  return r
}
function pearson(a: number[], b: number[]) {
  const n = a.length
  const ma = a.reduce((s, x) => s + x, 0) / n
  const mb = b.reduce((s, x) => s + x, 0) / n
  let num = 0, da = 0, db = 0
  for (let i = 0; i < n; i++) {
    num += (a[i] - ma) * (b[i] - mb)
    da += (a[i] - ma) ** 2
    db += (b[i] - mb) ** 2
  }
  return da && db ? num / Math.sqrt(da * db) : 0
}
const spearman = (a: number[], b: number[]) => pearson(ranks(a), ranks(b))
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1)
const f = (x: number, d = 2) => x.toFixed(d)

async function main() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data: profs, error: pe } = await supabase.from('profiles').select('user_id').eq('onboarded', true).limit(5)
  if (pe) throw pe
  if (!profs?.length) throw new Error('No onboarded profile found')
  if (profs.length > 1) console.warn(`Found ${profs.length} onboarded profiles, using the first.`)
  const userId = profs[0].user_id as string

  const [header, ...body] = parseCsv(readFileSync(FILE, 'utf8'))
  const ji = header.indexOf('job_id'), li = header.indexOf('my_label')
  if (ji < 0 || li < 0) throw new Error('CSV needs columns job_id and my_label')
  const labelled = new Map<string, number>()
  for (const r of body) {
    const id = r[ji]?.trim()
    const l = LABELS.indexOf((r[li] ?? '').trim().toLowerCase())
    if (id && l >= 0) labelled.set(id, l)
  }
  console.log(`${labelled.size} labelled jobs. Scoring (cached ones are instant)...`)

  const rows: Row[] = []
  let failed = 0, i = 0
  for (const [jobId, label] of labelled) {
    i++
    try {
      const { inputs, result, cached } = await getResult(supabase, userId, jobId)
      const band = BANDS.findIndex((b) => result.band.startsWith(b.split(' ')[0]))
      rows.push({ jobId, title: inputs.job.title, company: inputs.job.company, label, score: result.score, band })
      console.log(`[${i}/${labelled.size}] mine=${LABELS[label].padEnd(7)} app=${String(result.score).padStart(3)} (${result.band})  ${inputs.job.title.slice(0, 50)}${cached ? '' : '  [new]'}`)
      if (!cached) await sleep(1500)
    } catch (e) {
      failed++
      console.warn(`[${i}/${labelled.size}] FAILED ${jobId}:`, e instanceof Error ? e.message : e)
    }
  }
  if (rows.length < 5) throw new Error('Too few scored jobs to evaluate')

  // Metrics
  const rho = spearman(rows.map((r) => r.score), rows.map((r) => r.label))
  const exact = rows.filter((r) => r.band === r.label).length / rows.length
  const within1 = rows.filter((r) => Math.abs(r.band - r.label) <= 1).length / rows.length
  const pos = rows.filter((r) => r.label >= 2)
  const neg = rows.filter((r) => r.label === 0)
  let auc = NaN
  if (pos.length && neg.length) {
    let s = 0
    for (const p of pos) for (const n of neg) s += p.score > n.score ? 1 : p.score === n.score ? 0.5 : 0
    auc = s / (pos.length * neg.length)
  }
  const confusion = LABELS.map((_, l) => BANDS.map((_, b) => rows.filter((r) => r.label === l && r.band === b).length))
  const byLabel = LABELS.map((name, l) => {
    const s = rows.filter((r) => r.label === l).map((r) => r.score)
    return s.length ? `| ${name} | ${s.length} | ${f(mean(s), 0)} | ${Math.min(...s)} to ${Math.max(...s)} |` : `| ${name} | 0 | - | - |`
  })
  const worst = [...rows]
    .map((r) => ({ ...r, gap: Math.abs(r.band - r.label) }))
    .filter((r) => r.gap >= 2)
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 8)

  // Optional: run-to-run stability
  let stabilityLine = ''
  if (stabilityN > 0) {
    const step = Math.max(1, Math.floor(rows.length / stabilityN))
    const picks = rows.filter((_, k) => k % step === 0).slice(0, stabilityN)
    const diffs: number[] = []
    for (const p of picks) {
      try {
        const inputs = await loadFitInputs(supabase, userId, p.jobId)
        if ('error' in inputs) continue
        const again = await fresh(inputs)
        diffs.push(Math.abs(again.score - p.score))
        console.log(`stability: ${p.title.slice(0, 40)}  first=${p.score} again=${again.score}`)
        await sleep(1500)
      } catch (e) {
        console.warn('stability run failed:', e instanceof Error ? e.message : e)
      }
    }
    if (diffs.length) stabilityLine = `Run-to-run stability on ${diffs.length} jobs: mean absolute difference ${f(mean(diffs), 1)} points (max ${Math.max(...diffs)}) out of 100`
  }

  const out = [
    `Fit-score evaluation: ${rows.length} jobs labelled by me (${failed} failed to score)`,
    '',
    `- Spearman rank correlation (app score vs my label): ${f(rho)}`,
    `- Band agrees exactly with my label: ${f(exact * 100, 0)}%`,
    `- Band within one level of my label: ${f(within1 * 100, 0)}%`,
    `- Chance a strong/good job outscores a weak one (AUC, ${pos.length} vs ${neg.length} jobs): ${f(auc)}`,
    ...(stabilityLine ? ['- ' + stabilityLine] : []),
    '',
    '| My label | Jobs | Mean app score | Range |',
    '|---|---|---|---|',
    ...byLabel,
    '',
    'Confusion matrix (rows = my label, columns = app band: weak, partial, good, strong)',
    ...confusion.map((r, l) => `${LABELS[l].padEnd(8)} ${r.map((n) => String(n).padStart(3)).join(' ')}`),
    '',
    'Biggest disagreements (two or more levels apart):',
    ...(worst.length
      ? worst.map((r) => `- mine=${LABELS[r.label]}, app=${BANDS[r.band]} (${r.score}/100): ${r.title}, ${r.company}`)
      : ['- none']),
  ].join('\n')

  console.log('\n' + out)
  mkdirSync('data/eval/results', { recursive: true })
  writeFileSync('data/eval/results/fit.md', out + '\n')
  writeFileSync('data/eval/results/fit_runs.json', JSON.stringify(rows, null, 2))
  console.log('\nSaved to data/eval/results/')
}

main().catch((e) => {
  console.error('Failed:', e)
  process.exit(1)
})