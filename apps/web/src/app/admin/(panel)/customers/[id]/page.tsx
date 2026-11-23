import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelOfferButton, SendOfferToOne } from "@/components/admin/AiControls";
import { PageHead } from "@/components/admin/PageHead";
import { OFFER_TONE, OFFER_WORD, RiskBadge } from "@/components/admin/Risk";
import { ApiError, api } from "@/lib/api";
import { dateTime, kes, label, shortDate, STATUS_TONE } from "@/lib/format";
import type { CustomerDetail } from "@/lib/types";

export const metadata: Metadata = { title: "Customer" };

export default async function AdminCustomer({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let d: CustomerDetail;
  try {
    d = await api<CustomerDetail>(`/admin/customers/${id}`, { as: "admin" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const p = d.profile;
  const stats: [string, string][] = [
    ["Orders", String(p.orderCount)],
    ["Total spent", kes(p.totalSpent)],
    ["Tenure", `${p.tenureDays} days`],
    ["Devices registered", String(p.devicesRegistered)],
  ];
  return (
    <>
      <PageHead title={p.name} sub={`${p.email} · customer #${p.id}`} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k} className="card p-5"><p className="text-sm text-stone">{k}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{v}</p></div>
        ))}
      </div>
      <section className="card mt-6 grid gap-6 p-6 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-semibold">Churn risk</h2>
            <RiskBadge level={d.churn?.riskLevel ?? null} probability={d.churn?.probability} />
          </div>
          {d.churn ? (
            <>
              <p className="mt-1 text-xs text-stone">Chance of no order in the next 60 days · {d.churn.modelVersion}, scored {dateTime(d.churn.scoredAt)}</p>
              <p className="mt-4 text-sm font-medium">Why the AI thinks so</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-stone">
                {d.churn.reasons.map((r) => <li key={r}>{r}</li>)}
              </ul>
            </>
          ) : (
            <p className="mt-2 text-sm text-stone">Not scored: the AI only scores customers with at least one paid order.</p>
          )}
        </div>
        <div>
          <h2 className="mb-3 font-semibold">Retention code</h2>
          <SendOfferToOne userId={p.id} waitingCode={d.offers.find((o) => o.status === "SENT")?.code} />
          {d.offers.length > 0 && (
            <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
              {d.offers.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 py-2">
                  <span><span className="font-mono text-sage-deep">{o.code}</span> · {o.percentOff}%<br /><span className="text-xs text-stone">sent {shortDate(o.sentAt)}{o.redeemedAt ? `, used ${shortDate(o.redeemedAt)}` : ""}</span></span>
                  <span className="flex items-center gap-1">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${OFFER_TONE[o.status]}`}>{OFFER_WORD[o.status]}</span>
                    {o.status === "SENT" && <CancelOfferButton id={o.id} code={o.code} />}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.4fr]">
        <section className="card space-y-4 p-6 text-sm">
          <h2 className="font-semibold">Profile</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt className="text-stone">Gender</dt><dd>{p.gender ? label(p.gender) : "—"}</dd>
            <dt className="text-stone">Age</dt><dd>{p.age ?? "—"}</dd>
            <dt className="text-stone">City</dt><dd>{[p.city, p.country].filter(Boolean).join(", ") || "—"}</dd>
            <dt className="text-stone">Phone</dt><dd>{p.phone ?? "—"}</dd>
            <dt className="text-stone">Skin type</dt><dd>{p.skinType ? label(p.skinType) : "—"}</dd>
            <dt className="text-stone">Hair type</dt><dd>{p.hairType ? label(p.hairType) : "—"}</dd>
            <dt className="text-stone">Concerns</dt><dd>{p.concerns.map(label).join(", ") || "—"}</dd>
            <dt className="text-stone">Prefers</dt><dd>{p.preferredCategories.map(label).join(", ") || "—"}</dd>
            <dt className="text-stone">Member since</dt><dd>{shortDate(p.memberSince)}</dd>
            <dt className="text-stone">Last login</dt><dd>{dateTime(p.lastLoginAt)}</dd>
            <dt className="text-stone">Last order</dt><dd>{dateTime(p.lastOrderAt)}</dd>
          </dl>
          <div>
            <p className="field-label">Devices</p>
            <ul className="space-y-1">
              {p.devices.map((dv, i) => (
                <li key={i}>{label(dv.type)} · {dv.os} · {dv.browser} <span className="text-stone">(last seen {shortDate(dv.lastSeen)})</span></li>
              ))}
              {p.devices.length === 0 && <li className="text-stone">None recorded</li>}
            </ul>
          </div>
        </section>
        <section className="card p-6">
          <h2 className="font-semibold">Orders</h2>
          {d.orders.length === 0 ? <p className="mt-3 text-sm text-stone">No orders yet.</p> : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {d.orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between py-3 hover:text-sage-deep">
                    <span><span className="font-medium">{o.orderNumber}</span><br /><span className="text-stone">{dateTime(o.createdAt)} · {o.itemCount} items</span></span>
                    <span className="flex items-center gap-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[o.status]}`}>{label(o.status)}</span>
                      <span className="font-semibold tabular-nums">{kes(o.total)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
