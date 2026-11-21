"use client";

import Link from "next/link";

/** Shown when a page crashes (for example the Java API is down). "Try again" re-renders the page. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const kitchenClosed = error.message?.includes("kitchen is closed");
  return (
    <main className="wrap flex flex-1 flex-col items-center justify-center py-24 text-center">
      <p className="font-display text-6xl text-clay">Oops</p>
      <h1 className="heading mt-4 text-3xl">{kitchenClosed ? "The shop is taking a short break" : "Something went wrong"}</h1>
      <p className="mt-2 max-w-md text-stone">
        {kitchenClosed ? "We can't reach our servers right now. Please try again in a moment." : "Please try again. If it keeps happening, come back a little later."}
      </p>
      <div className="mt-8 flex gap-3">
        <button onClick={reset} className="btn-primary">Try again</button>
        <Link href="/" className="btn-ghost">Home</Link>
      </div>
    </main>
  );
}
