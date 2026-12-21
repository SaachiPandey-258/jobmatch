import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { extractPdfText } from '@/lib/resume/extractText'
import { sha256 } from '@/lib/resume/hash'
import { generateJson } from '@/lib/llm/client'
import { parsedResumeSchema } from '@/lib/llm/schemas'
import { RESUME_PARSE_SYSTEM } from '@/lib/llm/prompts/resumeParse'

export const runtime = 'nodejs'
const MAX_BYTES = 4 * 1024 * 1024 // Vercel's request body limit is about 4.5 MB

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getClaims()
  const userId = auth?.claims?.sub
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })

  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'File is too large (max 4 MB)' }, { status: 400 })
  }

  const buffer = await file.arrayBuffer()
  const isPdf = new TextDecoder().decode(buffer.slice(0, 5)) === '%PDF-'
  if (!isPdf) {
    return NextResponse.json({ error: 'Please upload a PDF' }, { status: 400 })
  }

  let rawText = ''
  try {
    rawText = (await extractPdfText(buffer)).slice(0, 30000)
  } catch {
    return NextResponse.json({ error: 'Could not read this PDF' }, { status: 422 })
  }
  if (rawText.length < 200) {
    return NextResponse.json(
      { error: 'No readable text found. Is this a scanned PDF? Export it as text-based PDF.' },
      { status: 422 }
    )
  }

  const hash = sha256(rawText.replace(/\s+/g, ' ').trim())

  // Same resume uploaded before: return the saved result, no Gemini call.
  const { data: existing } = await supabase
    .from('resumes')
    .select('id, parsed')
    .eq('user_id', userId)
    .eq('hash', hash)
    .maybeSingle()
  if (existing?.parsed) {
    return NextResponse.json({ resumeId: existing.id, parsed: existing.parsed, cached: true })
  }

  let parsed
  try {
    parsed = await generateJson({
      system: RESUME_PARSE_SYSTEM,
      user: `RESUME TEXT:\n${rawText}`,
      schema: parsedResumeSchema,
    })
  } catch (e) {
    console.error('Resume parse failed:', e)
    return NextResponse.json(
      { error: 'The AI step failed. Wait a minute and try again.' },
      { status: 502 }
    )
  }

  const filePath = `${userId}/${hash}.pdf`
  const { error: uploadError } = await supabase.storage
    .from('resumes')
    .upload(filePath, file, { contentType: 'application/pdf', upsert: true })
  if (uploadError) {
    console.error(uploadError)
    return NextResponse.json({ error: 'Could not store the file' }, { status: 500 })
  }

  const { data: row, error: dbError } = await supabase
    .from('resumes')
    .upsert(
      { user_id: userId, file_path: filePath, file_name: file.name, raw_text: rawText, parsed, hash },
      { onConflict: 'user_id,hash' }
    )
    .select('id')
    .single()
  if (dbError) {
    console.error(dbError)
    return NextResponse.json({ error: 'Could not save the resume' }, { status: 500 })
  }

  return NextResponse.json({ resumeId: row.id, parsed })
}