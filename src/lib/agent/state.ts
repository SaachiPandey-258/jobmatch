import { Annotation } from '@langchain/langgraph'
import type { TailoredResume, TailorReport } from '@/lib/tailor/build'

export type JobHit = { id: string; title: string; company: string; location: string | null; similarity: number }
export type Scored = JobHit & { score: number | null; band: string | null; summary: string | null; missing: string[] }
export type Tailored = {
  jobId: string
  title: string
  company: string
  resume: TailoredResume
  report: TailorReport
  attempts: number
  retry: boolean
  flagged: boolean
}
export type CertHit = { name: string; provider: string; level: string; covers: string[] }
export type RoleGap = { role: string; basedOn: number; missing: string[]; certs: CertHit[] }
export type Report = {
  status: 'approved' | 'discarded'
  roles: string[]
  approved: { id: string; title: string; company: string; score: number | null }[]
  tailored: Tailored[]
  gaps: RoleGap[]
  notes: string[]
}

const keep = <T>(init: () => T) => Annotation<T>({ reducer: (_a: T, b: T) => b, default: init })

export const AgentState = Annotation.Root({
  userId: keep(() => ''),
  roles: keep(() => [] as string[]),
  skipJobIds: keep(() => [] as string[]),
  jobs: keep(() => [] as JobHit[]),
  scored: keep(() => [] as Scored[]),
  tailored: Annotation<Record<string, Tailored>>({
    reducer: (a, b) => ({ ...a, ...b }),
    default: () => ({}),
  }),
  gaps: keep(() => [] as RoleGap[]),
  approved: keep(() => false),
  approvedIds: keep(() => [] as string[]),
  report: keep(() => null as Report | null),
  notes: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
})

export type S = typeof AgentState.State