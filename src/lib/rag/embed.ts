import { GoogleGenAI } from '@google/genai'

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { timeout: 30000 },
})
const MODEL = process.env.GEMINI_EMBEDDING_MODEL ?? 'gemini-embedding-2'

export async function embedQuery(text: string): Promise<number[]> {
  const res = await ai.models.embedContent({
    model: MODEL,
    contents: `task: search result | query: ${text.slice(0, 6000)}`,
    config: { outputDimensionality: 768 },
  })
  const v = res.embeddings?.[0]?.values
  if (!v || v.length !== 768) throw new Error('Bad embedding response')
  return v
}