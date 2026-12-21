import type { TailoredResume } from '@/lib/tailor/build'

const range = (a: string | null, b: string | null) => [a, b].filter(Boolean).join(' to ')

export default function ResumeView({ r, name, contact }: { r: TailoredResume; name: string; contact: string }) {
  const h3 = 'mt-5 border-b border-neutral-300 pb-1 text-xs font-semibold uppercase tracking-[0.12em]'
  return (
    <article className="rounded-2xl border border-neutral-200 bg-white p-6 text-[13px] leading-relaxed shadow-sm sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <h2 className="text-2xl font-bold tracking-tight">{name || 'Your name'}</h2>
      {contact && <p className="mt-1 text-neutral-600">{contact}</p>}
      {r.summary && <p className="mt-3">{r.summary}</p>}

      <h3 className={h3}>Skills</h3>
      <p className="mt-1">{r.skills.join(', ')}</p>

      {r.experience.length > 0 && (
        <>
          <h3 className={h3}>Experience</h3>
          {r.experience.map((e, i) => (
            <div key={i} className="mt-2">
              <p className="font-medium">
                {e.role}, {e.company} <span className="font-normal text-gray-600">{range(e.start, e.end)}</span>
              </p>
              <ul className="list-disc pl-5">
                {e.bullets.map((b, j) => (
                  <li key={j}>{b.text}</li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}

      {r.projects.length > 0 && (
        <>
          <h3 className={h3}>Projects</h3>
          {r.projects.map((p, i) => (
            <div key={i} className="mt-2">
              <p className="font-medium">
                {p.name} <span className="font-normal text-gray-600">{p.tech.join(', ')}</span>
              </p>
              <p>{p.text}</p>
            </div>
          ))}
        </>
      )}

      {r.education.length > 0 && (
        <>
          <h3 className={h3}>Education</h3>
          {r.education.map((e, i) => (
            <p key={i} className="mt-1">
              {[e.degree, e.field, e.institution, range(e.start_year?.toString() ?? null, e.end_year?.toString() ?? null), e.grade]
                .filter(Boolean)
                .join(' | ')}
            </p>
          ))}
        </>
      )}

      {r.certifications.length > 0 && (
        <>
          <h3 className={h3}>Certifications</h3>
          <p className="mt-1">{r.certifications.join(', ')}</p>
        </>
      )}
    </article>
  )
}
