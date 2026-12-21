import Link from 'next/link'

export default function Home() {
  return (
    <main className="mx-auto mt-32 max-w-xl p-6 text-center">
      <h1 className="text-4xl font-bold">JobMatch</h1>
      <p className="mt-3 text-gray-600">Jobs and internships matched to your resume.</p>
      <Link href="/login" className="mt-6 inline-block rounded bg-black px-5 py-2 text-white">
        Get started
      </Link>
    </main>
  )
}