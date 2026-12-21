import Link from 'next/link'

const links = [
  { href: '/jobs', label: 'Find jobs' },
  { href: '/gaps', label: 'Skills in demand' },
  { href: '/plan', label: 'Role plans' },
  { href: '/tailor', label: 'Tailor resume' },
]

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="JobMatch home">
          <span className="grid size-8 place-items-center rounded-lg bg-neutral-950 text-xs font-bold tracking-tight text-white">JM</span>
          <span className="text-lg font-bold tracking-tight">JobMatch</span>
        </Link>
        <nav aria-label="Main navigation" className="hidden min-w-0 items-center gap-3 md:flex xl:gap-6">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="shrink-0 whitespace-nowrap text-sm font-medium text-neutral-600 transition hover:text-black">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          <Link href="/chat" className="whitespace-nowrap rounded-full bg-neutral-950 px-3 py-2 text-xs font-semibold text-white transition hover:bg-neutral-700 sm:px-4 sm:text-sm">
            Ask JobMatch
          </Link>
          <Link href="/dashboard" className="shrink-0 rounded-full border border-neutral-300 px-3 py-2 text-xs font-semibold transition hover:bg-neutral-100 sm:px-4 sm:text-sm">
            <span className="sm:hidden">Account</span>
            <span className="hidden sm:inline">My account</span>
          </Link>
        </div>
      </div>
      <nav aria-label="Main navigation" className="flex gap-5 overflow-x-auto border-t border-neutral-100 px-5 py-2.5 md:hidden sm:px-8">
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="shrink-0 whitespace-nowrap text-xs font-medium text-neutral-600 transition hover:text-black">
            {link.label}
          </Link>
        ))}
      </nav>
    </header>
  )
}
