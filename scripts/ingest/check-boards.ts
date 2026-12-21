// Tests candidate company boards and reports how many India, engineering and intern roles each has.
// Run: npx tsx scripts/ingest/check-boards.ts

type Job = { title: string; location: string }
type Ats = 'greenhouse' | 'lever' | 'ashby'
type GreenhouseJob = { title?: string; location?: { name?: string } }
type LeverJob = { text?: string; categories?: { location?: string } }
type AshbyJob = { title?: string; location?: string }

// Guesses. Boards that don't exist just print "not found".
const CANDIDATES: Record<Ats, string[]> = {
  greenhouse: [
    'razorpaysoftwareprivatelimited', 'postman', 'browserstack', 'uniphore', 'thoughtspot', 'druva',
    'chargebee', 'freshworks', 'sprinklr', 'cleartax', 'mindtickle', 'whatfix', 'clevertap', 'moengage',
    'lenskart', 'urbancompany', 'gupshup', 'icertis', 'zeta', 'groww', 'dream11', 'sharechat', 'slice',
    'jupiter', 'navi', 'cars24', 'spinny', 'delhivery', 'flipkart', 'myntra',
  ],
  lever: [
    'cred', 'meesho', 'paytm', 'spotdraft', 'mindtickle', 'clevertap', 'cleartax', 'zeta', 'gojek',
    'upgrad', 'dunzo', 'rapido', 'vedantu', 'khatabook', 'okcredit', 'zopper', 'plivo', 'exotel', 'yellowai',
  ],
  ashby: ['sarvam', 'zepto', 'krutrim', 'neysa', 'razorpay', 'phonepe', 'groww', 'scaler', 'atlan', 'hasura'],
}

const INDIA = /india|bengaluru|bangalore|mumbai|delhi|gurgaon|gurugram|noida|hyderabad|pune|chennai|kolkata|ahmedabad|jaipur|kochi|chandigarh/i
const TECH = /engineer|developer|sde|software|security|data scien|machine learning|\bml\b|\bai\b|devops|sre|backend|frontend|full.?stack|analyst|\bqa\b/i
const INTERN = /\bintern(ship)?s?\b|trainee|apprentice/i

async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) })
  if (!res.ok) return null
  return (await res.json()) as T
}

async function load(ats: Ats, token: string): Promise<Job[] | null> {
  try {
    if (ats === 'greenhouse') {
      const d = await getJson<{ jobs?: GreenhouseJob[] }>(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs`)
      return d?.jobs?.map((j) => ({ title: j.title ?? '', location: j.location?.name ?? '' })) ?? null
    }
    if (ats === 'lever') {
      const d = await getJson<LeverJob[]>(`https://api.lever.co/v0/postings/${token}?mode=json`)
      return Array.isArray(d)
        ? d.map((j) => ({ title: j.text ?? '', location: j.categories?.location ?? '' }))
        : null
    }
    const d = await getJson<{ jobs?: AshbyJob[] }>(`https://api.ashbyhq.com/posting-api/job-board/${token}`)
    return d?.jobs?.map((j) => ({ title: j.title ?? '', location: j.location ?? '' })) ?? null
  } catch {
    return null
  }
}

async function main() {
  const rows: { ats: Ats; token: string; total: number; india: number; tech: number; intern: number }[] = []

  for (const ats of Object.keys(CANDIDATES) as Ats[]) {
    for (const token of CANDIDATES[ats]) {
      const jobs = await load(ats, token)
      if (!jobs) {
        console.log(`${ats.padEnd(10)} ${token.padEnd(34)} not found`)
        continue
      }
      const india = jobs.filter((j) => INDIA.test(j.location))
      const row = {
        ats,
        token,
        total: jobs.length,
        india: india.length,
        tech: india.filter((j) => TECH.test(j.title) && !INTERN.test(j.title)).length,
        intern: india.filter((j) => INTERN.test(j.title)).length,
      }
      rows.push(row)
      console.log(
        `${ats.padEnd(10)} ${token.padEnd(34)} total ${String(row.total).padStart(4)}  india ${String(row.india).padStart(4)}  tech ${String(row.tech).padStart(3)}  interns ${String(row.intern).padStart(3)}`
      )
      await new Promise((r) => setTimeout(r, 300))
    }
  }

  console.log('\nBoards with India roles, best first:')
  rows
    .filter((r) => r.india > 0)
    .sort((a, b) => b.tech + b.intern * 2 - (a.tech + a.intern * 2))
    .forEach((r) => console.log(`${r.ats}/${r.token}  tech ${r.tech}  interns ${r.intern}  india ${r.india}`))
}

main()
