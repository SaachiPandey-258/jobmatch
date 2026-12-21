import Link from 'next/link'

const searches = ['Software engineer', 'Data analyst', 'Machine learning', 'Product designer', 'Internships']

export default function Home() {
  return (
    <main className="flex-1">
      <section className="border-b border-neutral-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20">
          <div className="max-w-3xl">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.16em] text-neutral-500">A clearer way to find your next role</p>
            <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl">
              Find work that fits <span className="text-neutral-500">where you&apos;re headed.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-neutral-600 sm:text-lg">
              Search opportunities, see how your experience lines up, and make a plan for what comes next.
            </p>
          </div>

          <form action="/jobs" className="mt-9 grid max-w-5xl gap-3 rounded-2xl border border-neutral-200 bg-white p-3 shadow-[0_16px_44px_-30px_rgba(0,0,0,0.35)] sm:grid-cols-[1fr_0.8fr_auto] sm:items-end">
            <label className="min-w-0 px-2 py-1">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">What</span>
              <input name="q" placeholder="Job title, skill, or company" className="w-full border-0 bg-transparent text-sm outline-none placeholder:text-neutral-400" />
            </label>
            <label className="min-w-0 border-t border-neutral-200 px-2 py-3 sm:border-l sm:border-t-0 sm:py-1 sm:pl-5">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-neutral-500">Where</span>
              <input name="location" placeholder="City or remote" className="w-full border-0 bg-transparent text-sm outline-none placeholder:text-neutral-400" />
            </label>
            <button className="rounded-xl bg-neutral-950 px-7 py-3.5 text-sm font-semibold text-white transition hover:bg-neutral-700">
              Find jobs
            </button>
          </form>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-neutral-500">Popular searches</span>
            {searches.map((search) => (
              <Link key={search} href={`/jobs?q=${encodeURIComponent(search)}`} className="rounded-full border border-neutral-300 px-3.5 py-2 text-sm text-neutral-700 transition hover:border-neutral-950 hover:bg-neutral-50">
                {search}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-4 px-5 py-10 sm:px-8 md:grid-cols-3 md:py-14">
        <Link href="/jobs" className="group rounded-2xl border border-neutral-200 bg-white p-6 transition hover:-translate-y-0.5 hover:border-neutral-400 hover:shadow-lg">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">01 / Discover</span>
          <h2 className="mt-7 text-xl font-semibold tracking-tight">Search with direction</h2>
          <p className="mt-2 text-sm leading-6 text-neutral-600">Explore jobs and internships by role, skill, location, and work mode.</p>
          <span className="mt-5 inline-block text-sm font-semibold underline decoration-neutral-300 underline-offset-4 group-hover:decoration-black">Browse openings</span>
        </Link>
        <Link href="/dashboard" className="group rounded-2xl border border-neutral-200 bg-white p-6 transition hover:-translate-y-0.5 hover:border-neutral-400 hover:shadow-lg">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">02 / Understand</span>
          <h2 className="mt-7 text-xl font-semibold tracking-tight">Know where you stand</h2>
          <p className="mt-2 text-sm leading-6 text-neutral-600">Compare your profile with a job and see the evidence behind the fit.</p>
          <span className="mt-5 inline-block text-sm font-semibold underline decoration-neutral-300 underline-offset-4 group-hover:decoration-black">Open your dashboard</span>
        </Link>
        <Link href="/gaps" className="group rounded-2xl border border-neutral-200 bg-white p-6 transition hover:-translate-y-0.5 hover:border-neutral-400 hover:shadow-lg">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">03 / Build</span>
          <h2 className="mt-7 text-xl font-semibold tracking-tight">Turn gaps into a plan</h2>
          <p className="mt-2 text-sm leading-6 text-neutral-600">See which skills appear across tracked job postings for roles you want.</p>
          <span className="mt-5 inline-block text-sm font-semibold underline decoration-neutral-300 underline-offset-4 group-hover:decoration-black">Explore skill demand</span>
        </Link>
      </section>
    </main>
  )
}
