import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap flex flex-1 flex-col items-center justify-center py-24 text-center">
      <p className="font-display text-7xl text-sage">404</p>
      <h1 className="heading mt-4 text-3xl">We couldn&apos;t find that page</h1>
      <p className="mt-2 max-w-sm text-stone">It may have moved, or the product is no longer available.</p>
      <div className="mt-8 flex gap-3">
        <Link href="/" className="btn-primary">Back to the shop</Link>
        <Link href="/search" className="btn-ghost">Search</Link>
      </div>
    </main>
  );
}
