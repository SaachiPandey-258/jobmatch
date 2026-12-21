// Checks the chat assistant's FIRST tool choice on 20 labelled prompts.
// Usage: npm run eval:agent            (one pass)
//        npm run eval:agent -- --runs=3
// Tools are never executed, so nothing is read from or written to Supabase.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { config } from 'dotenv'
import { FunctionCallingConfigMode, GoogleGenAI } from '@google/genai'

config({ path: '.env.local' })

const NONE = 'none' // the assistant should answer without a tool

// ok = every first step that is reasonable. Review these BEFORE the first run, then leave them alone.
const CASES: { prompt: string; ok: string[] }[] = [
  { prompt: 'Show me Python internships in Bengaluru', ok: ['search_jobs'] },
  { prompt: 'Any openings at Razorpay?', ok: ['search_jobs'] },
  { prompt: 'List remote full-time jobs that mention SQL', ok: ['search_jobs'] },
  { prompt: 'Find jobs with Kubernetes in the description', ok: ['search_jobs'] },
  { prompt: 'Which jobs suit my background?', ok: ['semantic_search_jobs', 'get_my_profile'] },
  { prompt: 'Find roles where I would work on making AI products safer for users', ok: ['semantic_search_jobs'] },
  { prompt: 'I like a mix of analysis and talking to customers. What jobs are like that?', ok: ['semantic_search_jobs'] },
  { prompt: 'Find jobs similar to a product analyst role at an early-stage startup', ok: ['semantic_search_jobs'] },
  { prompt: 'Tell me about job 3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b', ok: ['get_job'] },
  { prompt: 'What was my saved fit score for job 7a1c9d2e-8b3f-4c5d-a6e7-0f1a2b3c4d5e?', ok: ['get_job'] },
  { prompt: 'What skills are on my resume?', ok: ['get_my_profile'] },
  { prompt: 'Summarise my work experience in two lines', ok: ['get_my_profile'] },
  { prompt: 'Which roles have I saved?', ok: ['get_my_roles'] },
  { prompt: 'Which roles should I target?', ok: ['get_my_profile', 'get_my_roles'] },
  { prompt: 'What should I learn to become a data analyst?', ok: ['get_role_gaps'] },
  { prompt: 'Which skills am I missing for business analyst roles?', ok: ['get_role_gaps'] },
  { prompt: 'Which certifications would help me get a machine learning engineer job?', ok: ['get_role_gaps'] },
  { prompt: 'Thanks, that helps!', ok: [NONE] },
  { prompt: 'What does "hybrid" mean in a job posting?', ok: [NONE] },
  { prompt: 'Write me a poem about the sea', ok: [NONE] },
]

// Reads the live system prompt, so the eval cannot drift from the app.
function loadSystem(): string {
  for (const file of ['src/lib/chat/system.ts', 'src/app/api/chat/route.ts']) {
    if (!existsSync(file)) continue
    const m = readFileSync(file, 'utf8').match(/const\s+SYSTEM\w*\s*(?::\s*string\s*)?=\s*`((?:\\.|[^`\\])*)`/)
    if (!m) continue
    if (m[1].includes('${')) throw new Error(`The SYSTEM prompt in ${file} contains \${...}, so it cannot be read as plain text`)
    console.log(`System prompt: ${file} (${m[1].length} characters)`)
    return m[1].replace(/\\([`\\$])/g, '$1').replace(/\\n/g, '\n')
  }
  throw new Error('No SYSTEM prompt found in src/lib/chat/system.ts or src/app/api/chat/route.ts')
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function main() {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is missing from .env.local')
  const runs = Math.max(1, Number(process.argv.find((a) => a.startsWith('--runs='))?.split('=')[1] ?? 1) || 1)
  const system = loadSystem()
  const { declarations } = await import('../../src/lib/chat/tools')

  const known = new Set([NONE, ...declarations.map((d) => d.name)])
  const unknown = CASES.flatMap((c) => c.ok).filter((t) => !known.has(t))
  if (unknown.length) throw new Error(`Not declared in tools.ts: ${[...new Set(unknown)].join(', ')}`)

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  const models = [
    process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite',
    process.env.GEMINI_FALLBACK_MODEL_2 || 'gemini-3.6-flash',
  ]

  async function firstTool(prompt: string): Promise<{ tool: string; model: string } | null> {
    for (let round = 0; round < 2; round++) {
      for (const model of models) {
        try {
          const res = await ai.models.generateContent({
            model,
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            config: {
              systemInstruction: system,
              tools: [{ functionDeclarations: declarations }],
              toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.AUTO } },
            },
          })
          const tool = res.functionCalls?.[0]?.name
          if (tool) return { tool, model }
          if (res.text?.trim()) return { tool: NONE, model }
          console.log(`  ${model}: empty reply, trying the next model`)
        } catch (e) {
          console.log(`  ${model}: ${String((e as Error).message).slice(0, 90)}`)
        }
      }
      if (round === 0) await sleep(30_000)
    }
    return null
  }

  type Row = { run: number; prompt: string; expected: string; got: string; model: string; pass: boolean | null }
  const rows: Row[] = []
  for (let run = 1; run <= runs; run++) {
    for (const [i, c] of CASES.entries()) {
      const r = await firstTool(c.prompt)
      const pass = r ? c.ok.includes(r.tool) : null
      rows.push({ run, prompt: c.prompt, expected: c.ok.join(' or '), got: r?.tool ?? 'no response', model: r?.model ?? '-', pass })
      console.log(`${pass === null ? 'SKIP' : pass ? 'PASS' : 'MISS'}  ${run}.${i + 1}  ${c.prompt}  ->  ${r?.tool ?? 'no response'}`)
      await sleep(6_000) // free-tier rate limit
    }
  }

  const answered = rows.filter((r) => r.pass !== null)
  const passed = answered.filter((r) => r.pass).length
  const skipped = rows.length - answered.length
  const used = [...new Set(answered.map((r) => r.model))].map((m) => `${m} (${answered.filter((r) => r.model === m).length})`).join(', ')
  const summary =
    `First tool choice correct: ${passed}/${answered.length}` +
    (answered.length ? ` (${Math.round((100 * passed) / answered.length)}%)` : '') +
    `; ${CASES.length} prompts x ${runs} run(s); ${skipped} skipped because no model responded.`
  const misses = answered.filter((r) => !r.pass)

  const cell = (s: string) => s.replace(/\|/g, '\\|')
  const md = [
    '# Chat tool-choice evaluation', '', summary, '', `Models: ${used || 'none'}`, '',
    '| Run | Prompt | Expected | Got | Model | Result |', '|---:|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.run} | ${cell(r.prompt)} | ${r.expected} | ${r.got} | ${r.model} | ${r.pass === null ? 'skipped' : r.pass ? 'pass' : 'MISS'} |`), '',
  ].join('\n')
  mkdirSync('data/eval/results', { recursive: true })
  writeFileSync('data/eval/results/agent_tools.md', md)
  writeFileSync('data/eval/results/agent_tools.json', JSON.stringify({ runs, summary, rows }, null, 2))

  console.log(`\n${summary}\nModels: ${used || 'none'}`)
  for (const m of misses) console.log(`MISS: "${m.prompt}" expected ${m.expected}, got ${m.got}`)
  console.log('Saved data/eval/results/agent_tools.md')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
