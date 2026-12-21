import { GoogleGenAI } from '@google/genai'
import type { z } from 'zod'

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })

const MODELS = [
  process.env.GEMINI_MODEL ?? 'gemini-3.8-flash',
  process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-3.5-flash-lite',
]

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

function isRetryable(e: unknown) {
  const status = (e as { status?: number })?.status
  return status === 429 || status === 500 || status === 503 || status === 504
}

export async function generateJson<R>(opts: {
  system: string
  user: string
  schema: z.ZodType<R>
}): Promise<R> {
  let lastError: unknown

  for (const model of MODELS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: opts.user,
          config: {
  systemInstruction: opts.system,
  responseMimeType: 'application/json',
  temperature: 0,
  httpOptions: { timeout: 30000 },
},
        })
        return opts.schema.parse(JSON.parse(response.text ?? ''))
      } catch (e) {
        lastError = e
        // Overloaded or rate limited: wait, then retry. Bad JSON: retry straight away.
        if (isRetryable(e) && attempt < 2) await sleep(1500 * 2 ** attempt)
      }
    }
  }
  throw new Error(`All models failed: ${String(lastError)}`)
}