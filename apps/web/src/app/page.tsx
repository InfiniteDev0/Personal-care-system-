import { Suspense } from "react";
import { API_URL, ML_URL, checkHealth } from "@/lib/services";

// Phase 1 home: the brand + a "building status" board.
// The real shop home page arrives in Phase 4.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-16">
      <p className="text-xs tracking-[0.35em] text-stone uppercase">Personal Care</p>
      <h1 className="mt-3 font-display text-6xl tracking-tight text-ink sm:text-7xl">DEWLANE</h1>
      <p className="mt-3 text-lg text-sage-deep">Care, made personal.</p>

      <section className="mt-12 w-full max-w-md rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-sm text-stone">Building status</h2>
        <ul className="mt-4 space-y-3">
          <Row name="Next.js site (this page)" up detail="running" />
          <Suspense fallback={<Row name="Java API" detail="checking…" />}>
            <Status name="Java API" url={`${API_URL}/api/health`} />
          </Suspense>
          <Suspense fallback={<Row name="Python AI" detail="checking…" />}>
            <Status name="Python AI" url={`${ML_URL}/health`} />
          </Suspense>
        </ul>
      </section>
    </main>
  );
}

async function Status({ name, url }: { name: string; url: string }) {
  const h = await checkHealth(name, url);
  return <Row name={h.name} up={h.up} detail={h.detail} />;
}

function Row({ name, up, detail }: { name: string; up?: boolean; detail: string }) {
  const dot = up === undefined ? "bg-mist" : up ? "bg-sage" : "bg-clay";
  return (
    <li className="flex items-center justify-between text-sm">
      <span className="flex items-center gap-3">
        <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
        {name}
      </span>
      <span className="text-stone">{detail}</span>
    </li>
  );
}
