'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import type { Education, Experience, ParsedResume, Project } from '@/lib/llm/schemas'

type ExperienceDraft = Omit<Experience, 'bullets'> & { bulletsText: string }
type ProjectDraft = Omit<Project, 'tech'> & { techText: string }

const WORK_MODES = [
  { value: 'onsite', label: 'On-site' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'remote', label: 'Remote' },
]
const JOB_TYPES = [
  { value: 'internship', label: 'Internship' },
  { value: 'full_time', label: 'Full-time job' },
]

const toList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)
const toLines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean)
const toYear = (s: string) => (s === '' ? null : Number(s))
const orNull = (s: string) => (s === '' ? null : s)

function update<T>(list: T[], i: number, patch: Partial<T>): T[] {
  return list.map((item, idx) => (idx === i ? { ...item, ...patch } : item))
}

export default function OnboardingForm({ parsed }: { parsed: ParsedResume }) {
  const router = useRouter()
  const [name, setName] = useState(parsed.name ?? '')
  const [education, setEducation] = useState<Education[]>(parsed.education)
  const [experience, setExperience] = useState<ExperienceDraft[]>(
    parsed.experience.map(({ bullets, ...e }) => ({ ...e, bulletsText: bullets.join('\n') }))
  )
  const [projects, setProjects] = useState<ProjectDraft[]>(
    parsed.projects.map(({ tech, ...p }) => ({ ...p, techText: tech.join(', ') }))
  )
  const [skills, setSkills] = useState(parsed.skills.join(', '))
  const [certs, setCerts] = useState(parsed.certifications.join(', '))
  const [locations, setLocations] = useState('')
  const [workModes, setWorkModes] = useState<string[]>([])
  const [jobTypes, setJobTypes] = useState<string[]>(['internship'])
  const [minStipend, setMinStipend] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const toggle = (list: string[], v: string, set: (x: string[]) => void) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const res = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: name,
        education: education.filter((x) => x.institution.trim()),
        experience: experience
          .filter((x) => x.company.trim() || x.role.trim())
          .map(({ bulletsText, ...x }) => ({ ...x, bullets: toLines(bulletsText) })),
        projects: projects
          .filter((x) => x.name.trim())
          .map(({ techText, ...x }) => ({ ...x, tech: toList(techText) })),
        skills: toList(skills),
        certifications: toList(certs),
        locations: toList(locations),
        work_modes: workModes,
        job_types: jobTypes,
        min_stipend: minStipend ? Number(minStipend) : null,
      }),
    })
    setSaving(false)
    if (!res.ok) {
      const j = await res.json().catch(() => ({}))
      return setError(j.error ?? 'Could not save')
    }
    router.push('/dashboard')
    router.refresh()
  }

  const field = 'w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-3 text-sm outline-none placeholder:text-neutral-400 focus:border-neutral-950 focus:ring-2 focus:ring-neutral-200'
  const card = 'space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4'
  const section = 'space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5'
  const heading = 'text-lg font-semibold tracking-tight'
  const link = 'text-sm font-medium underline underline-offset-4'

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <p className="rounded-xl border border-neutral-200 bg-white p-4 text-sm leading-6 text-neutral-700">
        We read your resume. Check each section, fix anything wrong, and add or remove entries.
      </p>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Full name</span>
        <input required value={name} onChange={(e) => setName(e.target.value)} className={field} />
      </label>

      <section className={section}>
        <h2 className={heading}>Education</h2>
        {education.map((ed, i) => (
          <div key={i} className={card}>
            <input
              placeholder="Institution"
              value={ed.institution}
              onChange={(e) => setEducation(update(education, i, { institution: e.target.value }))}
              className={field}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Degree"
                value={ed.degree ?? ''}
                onChange={(e) => setEducation(update(education, i, { degree: orNull(e.target.value) }))}
                className={field}
              />
              <input
                placeholder="Field of study"
                value={ed.field ?? ''}
                onChange={(e) => setEducation(update(education, i, { field: orNull(e.target.value) }))}
                className={field}
              />
              <input
                type="number"
                placeholder="Start year"
                value={ed.start_year ?? ''}
                onChange={(e) => setEducation(update(education, i, { start_year: toYear(e.target.value) }))}
                className={field}
              />
              <input
                type="number"
                placeholder="End year"
                value={ed.end_year ?? ''}
                onChange={(e) => setEducation(update(education, i, { end_year: toYear(e.target.value) }))}
                className={field}
              />
            </div>
            <input
              placeholder="Grade (CGPA, %)"
              value={ed.grade ?? ''}
              onChange={(e) => setEducation(update(education, i, { grade: orNull(e.target.value) }))}
              className={field}
            />
            <button type="button" className={link} onClick={() => setEducation(education.filter((_, k) => k !== i))}>
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className={link}
          onClick={() =>
            setEducation([
              ...education,
              { institution: '', degree: null, field: null, start_year: null, end_year: null, grade: null },
            ])
          }
        >
          + Add education
        </button>
      </section>

      <section className={section}>
        <h2 className={heading}>Experience</h2>
        {experience.map((ex, i) => (
          <div key={i} className={card}>
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder="Company"
                value={ex.company}
                onChange={(e) => setExperience(update(experience, i, { company: e.target.value }))}
                className={field}
              />
              <input
                placeholder="Role"
                value={ex.role}
                onChange={(e) => setExperience(update(experience, i, { role: e.target.value }))}
                className={field}
              />
              <input
                placeholder="Start (e.g. 2025-06)"
                value={ex.start ?? ''}
                onChange={(e) => setExperience(update(experience, i, { start: orNull(e.target.value) }))}
                className={field}
              />
              <input
                placeholder="End (or Present)"
                value={ex.end ?? ''}
                onChange={(e) => setExperience(update(experience, i, { end: orNull(e.target.value) }))}
                className={field}
              />
            </div>
            <textarea
              rows={4}
              placeholder="What you did (one point per line)"
              value={ex.bulletsText}
              onChange={(e) => setExperience(update(experience, i, { bulletsText: e.target.value }))}
              className={field}
            />
            <button type="button" className={link} onClick={() => setExperience(experience.filter((_, k) => k !== i))}>
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className={link}
          onClick={() =>
            setExperience([...experience, { company: '', role: '', start: null, end: null, bulletsText: '' }])
          }
        >
          + Add experience
        </button>
      </section>

      <section className={section}>
        <h2 className={heading}>Projects</h2>
        {projects.map((p, i) => (
          <div key={i} className={card}>
            <input
              placeholder="Project name"
              value={p.name}
              onChange={(e) => setProjects(update(projects, i, { name: e.target.value }))}
              className={field}
            />
            <textarea
              rows={3}
              placeholder="What it does and what you built"
              value={p.description}
              onChange={(e) => setProjects(update(projects, i, { description: e.target.value }))}
              className={field}
            />
            <input
              placeholder="Tech used (comma separated)"
              value={p.techText}
              onChange={(e) => setProjects(update(projects, i, { techText: e.target.value }))}
              className={field}
            />
            <button type="button" className={link} onClick={() => setProjects(projects.filter((_, k) => k !== i))}>
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className={link}
          onClick={() => setProjects([...projects, { name: '', description: '', techText: '' }])}
        >
          + Add project
        </button>
      </section>

      <label className="block space-y-2 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
        <span className={heading}>Skills</span>
        <textarea rows={3} value={skills} onChange={(e) => setSkills(e.target.value)} className={field} />
        <span className="text-xs text-neutral-500">Add skills separated by commas.</span>
      </label>

      <label className="block space-y-2 rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
        <span className={heading}>Certifications <span className="text-sm font-normal text-neutral-500">(optional)</span></span>
        <textarea rows={2} value={certs} onChange={(e) => setCerts(e.target.value)} className={field} />
        <span className="text-xs text-neutral-500">Add certifications separated by commas.</span>
      </label>

      <section className={section}>
        <h2 className={heading}>What are you looking for?</h2>

        <label className="block space-y-1">
          <span className="text-sm font-medium">Preferred locations (comma separated)</span>
          <input
            placeholder="Mumbai, Bengaluru, Remote"
            value={locations}
            onChange={(e) => setLocations(e.target.value)}
            className={field}
          />
        </label>

        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">Work mode</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {WORK_MODES.map((m) => (
              <label key={m.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={workModes.includes(m.value)}
                  onChange={() => toggle(workModes, m.value, setWorkModes)}
                  className="size-4 accent-neutral-950"
                />
                {m.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-1">
          <legend className="text-sm font-medium">Looking for</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {JOB_TYPES.map((t) => (
              <label key={t.value} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={jobTypes.includes(t.value)}
                  onChange={() => toggle(jobTypes, t.value, setJobTypes)}
                  className="size-4 accent-neutral-950"
                />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block space-y-1">
          <span className="text-sm font-medium">Minimum stipend or salary (₹ per month, optional)</span>
          <input
            type="number"
            min={0}
            value={minStipend}
            onChange={(e) => setMinStipend(e.target.value)}
            className={field}
          />
        </label>
      </section>

      {error && <p role="alert" className="rounded-xl border border-neutral-300 bg-white p-3 text-sm text-neutral-700">{error}</p>}

      <button
        disabled={saving || jobTypes.length === 0}
        className="rounded-xl bg-neutral-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-700 disabled:opacity-50"
      >
        {saving ? 'Saving…' : 'Save and continue'}
      </button>
    </form>
  )
}
