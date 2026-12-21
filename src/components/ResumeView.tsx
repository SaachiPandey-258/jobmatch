import type { TailoredResume } from '@/lib/tailor/build'

const range = (a: string | null, b: string | null) => [a, b].filter(Boolean).join(' to ')

export default function ResumeView({ r, name, contact }: { r: TailoredResume; name: string; contact: string }) {
  const h3 = 'mt-4 border-b text-xs font-semibold uppercase tracking-wide'
  return (
    <article className="mt-6 rounded border p-8 text-[13px] leading-snug print:mt-0 print:border-0 print:p-0">
      <h2 className="text-xl font-semibold">{name || 'Your name'}</h2>
      <p className="text-gray-700">{contact}</p>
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