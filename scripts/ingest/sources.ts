export type NormalisedJob = {
  source: 'greenhouse' | 'lever' | 'ashby'
  external_id: string
  company: string
  title: string
  type: 'internship' | 'full_time' | 'other'
  location: string | null
  work_mode: 'onsite' | 'hybrid' | 'remote' | null
  jd_text: string
  apply_url: string
  posted_at: string | null
}

const INDIA =
  /india|bengaluru|bangalore|mumbai|delhi|gurugram|gurgaon|noida|hyderabad|pune|chennai|kolkata|ahmedabad|jaipur|kochi|chandigarh|indore/i

export const isIndia = (loc: string | null | undefined) => !!loc && INDIA.test(loc)

function decodeEntities(s: string) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

export function htmlToText(html: string, escaped = false) {
  const src = escaped ? decodeEntities(html) : html
  const text = src
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<\s*(br|\/p|\/li|\/h[1-6]|\/div|\/ul|\/ol)\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  return decodeEntities(text)
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n\n')
    .trim()
}

function classifyType(title: string, commitment?: string | null): NormalisedJob['type'] {
  if (/\bintern(ship)?s?\b/i.test(title) || /intern/i.test(commitment ?? '')) return 'internship'
  if (/contract|part[\s-]?time|temporary|freelance/i.test(commitment ?? '')) return 'other'
  return 'full_time'
}

function normaliseMode(value?: string | null, fallback = ''): NormalisedJob['work_mode'] {
  const v = `${value ?? ''} ${fallback}`.toLowerCase()
  if (v.includes('hybrid')) return 'hybrid'
  if (v.includes('remote')) return 'remote'
  if (v.includes('on-site') || v.includes('onsite') || v.includes('on site')) return 'onsite'
  return null
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return (await res.json()) as T
}

type GhJob = {
  id: number
  title: string
  location?: { name?: string }
  absolute_url: string
  updated_at?: string
  content?: string
}

export async function fetchGreenhouse(name: string, token: string): Promise<NormalisedJob[]> {
  const data = await getJson<{ jobs: GhJob[] }>(
    `https://boards-api.greenhouse.io/v1/boards/${token}/jobs?content=true`
  )
  return data.jobs.map(
    (j): NormalisedJob => ({
      source: 'greenhouse',
      external_id: String(j.id),
      company: name,
      title: j.title.trim(),
      type: classifyType(j.title),
      location: j.location?.name ?? null,
      work_mode: normaliseMode(null, `${j.location?.name ?? ''} ${j.title}`),
      jd_text: htmlToText(j.content ?? '', true),
      apply_url: j.absolute_url,
      posted_at: j.updated_at ?? null,
    })
  )
}

type LeverPosting = {
  id: string
  text: string
  categories?: { location?: string; commitment?: string; allLocations?: string[] }
  workplaceType?: string
  descriptionPlain?: string
  additionalPlain?: string
  lists?: { text: string; content: string }[]
  hostedUrl: string
  createdAt?: number
}

export async function fetchLever(name: string, site: string): Promise<NormalisedJob[]> {
  const data = await getJson<LeverPosting[]>(`https://api.lever.co/v0/postings/${site}?mode=json`)
  return data.map((p): NormalisedJob => {
    const locs = p.categories?.allLocations?.length
      ? p.categories.allLocations
      : [p.categories?.location].filter((x): x is string => !!x)
    const jd = [
      p.descriptionPlain,
      ...(p.lists ?? []).map((l) => `${l.text}\n${htmlToText(l.content)}`),
      p.additionalPlain,
    ]
      .filter(Boolean)
      .join('\n\n')
    return {
      source: 'lever',
      external_id: p.id,
      company: name,
      title: p.text.trim(),
      type: classifyType(p.text, p.categories?.commitment),
      location: locs.join(' / ') || null,
      work_mode: normaliseMode(p.workplaceType, locs.join(' ')),
      jd_text: jd,
      apply_url: p.hostedUrl,
      posted_at: p.createdAt ? new Date(p.createdAt).toISOString() : null,
    }
  })
}

type AshbyJob = {
  title: string
  location?: string
  secondaryLocations?: { location?: string }[]
  workplaceType?: string
  employmentType?: string
  publishedAt?: string
  jobUrl: string
  descriptionPlain?: string
  isListed?: boolean
  address?: unknown
}

export async function fetchAshby(name: string, board: string): Promise<NormalisedJob[]> {
  const data = await getJson<{ jobs: AshbyJob[] }>(
    `https://api.ashbyhq.com/posting-api/job-board/${board}`
  )
  return data.jobs
    .filter((j) => j.isListed !== false)
    .map((j): NormalisedJob => {
      let location = [j.location, ...(j.secondaryLocations ?? []).map((s) => s.location)]
        .filter(Boolean)
        .join(' / ')
      if (!isIndia(location) && /india/i.test(JSON.stringify(j.address ?? {}))) {
        location = `${location} / India`
      }
      return {
        source: 'ashby',
        external_id: j.jobUrl, // Ashby's list has no separate id field
        company: name,
        title: j.title.trim(),
        type: classifyType(j.title, j.employmentType),
        location: location || null,
        work_mode: normaliseMode(j.workplaceType),
        jd_text: j.descriptionPlain ?? '',
        apply_url: j.jobUrl,
        posted_at: j.publishedAt ?? null,
      }
    })
}