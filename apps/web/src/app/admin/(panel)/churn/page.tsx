import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { AutoWinbackForm, CancelOfferButton, ChurnTable, RescoreButton } from "@/components/admin/AiControls";
import { PageHead } from "@/components/admin/PageHead";
import { OFFER_TONE, OFFER_WORD } from "@/components/admin/Risk";
import { Pager } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { dateTime, shortDate } from "@/lib/format";
import { flat } from "@/lib/shop-data";
import type { AutoWinback, ChurnRow, ChurnSummary, OfferRow, Page } from "@/lib/types";

export const metadata: Metadata = { title: "Churn risk" };

const LEVELS = [
  { key: "HIGH", label: "High risk", note: "≥ 65% chance" },
  { key: "MEDIUM", label: "Medium", note: "35–65%" },
  { key: "LOW", label: "Low", note: "< 35%" },
  { key: "ALL", label: "Everyone", note: "" },
] as const;

export default async function ChurnPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = flat(await searchParams);
  const risk = (p.risk ?? "HIGH").toUpperCase();
  const [summary, rows, offers, auto] = await Promise.all([
    api<ChurnSummary>("/admin/churn/summary", { as: "admin" }),
    api<Page<ChurnRow>>("/admin/churn", { as: "admin", query: { risk, q: p.q, page: p.page, size: 20 } }),
    api<Page<OfferRow>>("/admin/offers", { as: "admin", query: { size: 8 } }),
    api<AutoWinback>("/admin/offers/auto", { as: "admin" }),
  ]);
  const count = (k: string) => (k === "HIGH" ? summary.high : k === "MEDIUM" ? summary.medium : k === "LOW" ? summary.low : summary.scored);
  const href = (extra: Record<string, string>) => `/admin/churn?${new URLSearchParams({ ...p, page: "0", ...extra })}`;

  return (
    <>
      <PageHead title="Churn risk"
        sub={summary.scoredAt
          ? `${summary.scored} customers scored ${dateTime(summary.scoredAt)} by ${summary.modelVersion}. Risk = chance of no order in the next 60 days.`
          : "Nobody has been scored yet."}
        actions={<RescoreButton />} />

      {!summary.scoredAt ? (
        <div className="card p-8 text-sm">
          <p className="font-semibold">The AI hasn&apos;t scored anyone yet.</p>
          <p className="mt-1 text-stone">
            Start the AI server (<code>pnpm dev:ml</code>, after <code>pnpm ml:train</code>) and press <b>Rescore now</b>.
            The server also scores everyone by itself every 6 hours.
          </p>
        </div>
      ) : (
        <>
          {/* level tabs, each with its count */}
          <nav aria-label="Risk level" className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {LEVELS.map((l) => (
              <Link key={l.key} href={href({ risk: l.key })} aria-current={risk === l.key ? "page" : undefined}
                className={`card p-4 transition ${risk === l.key ? "ring-2 ring-sage-deep" : "hover:-translate-y-0.5"}`}>
                <p className="text-sm text-stone">{l.label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{count(l.key)}</p>
                {l.note && <p className="text-xs text-stone">{l.note}</p>}
              </Link>
            ))}
          </nav>

          <Form action="/admin/churn" className="mb-4 flex gap-2">
            <input type="hidden" name="risk" value={risk} />
            <input name="q" defaultValue={p.q} placeholder="Name, email or city" className="field max-w-xs" />
            <button className="btn-soft">Search</button>
          </Form>

          <ChurnTable rows={rows.items} />
          <Pager page={rows.page} totalPages={rows.totalPages} href={(page) => `/admin/churn?${new URLSearchParams({ ...p, risk, page: String(page) })}`} />
        </>
      )}

      <section className="card mt-8 p-6">
        <h2 className="flex items-center gap-2 font-semibold">
          <span className={`size-2 rounded-full ${auto.enabled ? "bg-emerald-500" : "bg-stone/40"}`} />
          Auto win-back {auto.enabled ? "is on" : "is off"}
        </h2>
        <p className="mt-1 mb-4 max-w-2xl text-sm text-stone">
          {auto.enabled
            ? `After every scoring run, each customer who has just become high risk gets ${auto.percentOff}% off for ${auto.validDays} days (unless a code is already waiting). Customers who stay high risk aren't sent a second one.`
            : "When it's on, every scoring run sends a code to the customers who have just become high risk, so a new leaver is caught the day it happens."}
        </p>
        <AutoWinbackForm settings={auto} />
      </section>

      <section className="card mt-8 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Latest retention codes</h2>
          <span className="text-sm text-stone">{offers.total} sent in total</span>
        </div>
        {offers.items.length === 0 ? (
          <p className="mt-3 text-sm text-stone">No codes sent yet. Tick customers above and send them a discount.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {offers.items.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  <span className="font-mono text-sage-deep">{o.code}</span> · {o.percentOff}% off ·{" "}
                  <Link href={`/admin/customers/${o.userId}`} className="hover:text-sage-deep">{o.customerName ?? `#${o.userId}`}</Link>
                  <br /><span className="text-xs text-stone">Sent {shortDate(o.sentAt)}{o.auto ? " by auto win-back" : ""} · {o.redeemedAt ? `used ${shortDate(o.redeemedAt)}` : `ends ${shortDate(o.expiresAt)}`}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${OFFER_TONE[o.status]}`}>{OFFER_WORD[o.status]}</span>
                  {o.status === "SENT" && <CancelOfferButton id={o.id} code={o.code} />}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
