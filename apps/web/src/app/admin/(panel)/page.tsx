import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { CategoryBars, SalesColumns, type MonthPoint } from "@/components/admin/Charts";
import { PageHead } from "@/components/admin/PageHead";
import { api } from "@/lib/api";
import { dateTime, DEPARTMENTS, kes, label, STATUS_TONE } from "@/lib/format";
import type { DashboardStats, InventoryRow, OrderSummary, Page } from "@/lib/types";

export const metadata: Metadata = { title: "Admin dashboard" };

export default async function Dashboard() {
  const [s, low, recent] = await Promise.all([
    api<DashboardStats>("/admin/dashboard/stats", { as: "admin" }),
    api<InventoryRow[]>("/admin/inventory", { as: "admin", query: { atOrBelow: 10 } }),
    api<Page<OrderSummary>>("/admin/orders", { as: "admin", query: { size: 6 } }),
  ]);

  // The last 12 months, with empty months filled in (the API only returns months that had sales)
  const byMonth = new Map(s.salesByMonth.map((m) => [m.month, m]));
  const months: MonthPoint[] = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const m = byMonth.get(key);
    months.push({ month: key, label: d.toLocaleString("en", { month: "short", timeZone: "UTC" }), sales: m?.sales ?? 0, orders: m?.orders ?? 0 });
  }

  return (
    <>
      <PageHead title="Dashboard" sub={`Last ${s.activeDays} days compared with the ${s.activeDays} days before`} />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat title="Total sales" value={kes(s.totalSales)} trend={[s.salesLast30, s.salesPrev30]} note={`${kes(s.salesLast30)} in the last 30 days`} />
        <Stat title="Orders" value={String(s.orderCount)} trend={[s.ordersLast30, s.ordersPrev30]} note={`Average ${kes(s.averageOrder)}`} />
        <Stat title="Active users" value={String(s.activeUsers)} trend={[s.activeUsers, s.activePrev30]} note="Customers who visited in 30 days" />
        <Stat title="Customers" value={String(s.customers)} note={`${s.newCustomers} new in 30 days`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card p-6">
          <h2 className="text-sm text-stone">Sales by month (KES)</h2>
          <div className="mt-4"><SalesColumns data={months} /></div>
        </section>
        <section className="card p-6">
          <h2 className="text-sm text-stone">Top departments by revenue</h2>
          <div className="mt-5">
            {s.topCategories.length === 0 ? (
              <p className="text-sm text-stone">No sales yet. Revenue per department appears after the first orders.</p>
            ) : (
              <CategoryBars data={s.topCategories.map((c) => ({ name: DEPARTMENTS[c.category] ?? label(c.category), revenue: c.revenue, units: c.units }))} />
            )}
          </div>
          <ChurnCard c={s.churn} />
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm text-stone">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm font-semibold text-sage-deep">All orders →</Link>
          </div>
          {recent.items.length === 0 ? <p className="mt-4 text-sm text-stone">No orders yet.</p> : (
            <ul className="mt-3 divide-y divide-line">
              {recent.items.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-sage-deep">
                    <span><span className="font-medium">{o.orderNumber}</span><br /><span className="text-stone">{o.customerName} · {dateTime(o.createdAt)}</span></span>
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
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm text-stone">Low stock ({s.lowStockVariants} size{s.lowStockVariants === 1 ? "" : "s"} at 10 or fewer)</h2>
            <Link href="/admin/inventory?filter=low" className="text-sm font-semibold text-sage-deep">Inventory →</Link>
          </div>
          {low.length === 0 ? <p className="mt-4 text-sm text-stone">Everything is well stocked.</p> : (
            <ul className="mt-3 divide-y divide-line">
              {low.slice(0, 6).map((r) => (
                <li key={r.sku} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span><Link href={`/admin/products/${r.productId}`} className="font-medium hover:text-sage-deep">{r.productName}</Link><br /><span className="text-stone">{r.label} · {r.sku}</span></span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.level === "OUT" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>
                    {r.stock === 0 ? "Sold out" : `${r.stock} left`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

/** The churn rate that really happened, next to the AI's forecast for the next 60 days. */
function ChurnCard({ c }: { c: DashboardStats["churn"] }) {
  return (
    <div className="mt-6 rounded-xl bg-[#f6f4ef] p-4 text-sm">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold">Churn rate</p>
        <p className="text-2xl font-semibold tabular-nums">{c.churnRate == null ? "—" : `${Math.round(c.churnRate * 100)}%`}</p>
      </div>
      <p className="text-stone">
        {c.base === 0 ? "No customers old enough to judge yet."
          : `${c.lapsed} of ${c.base} customers who had bought before haven't ordered in ${c.windowDays} days.`}
      </p>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
        <p className="text-stone">
          {c.risk.scoredAt ? <>AI forecast: <b className="text-ink">{c.risk.high}</b> high and <b className="text-ink">{c.risk.medium}</b> medium risk</> : "The AI hasn't scored customers yet."}
        </p>
        <Link href="/admin/churn" className="shrink-0 font-semibold text-sage-deep">Churn risk →</Link>
      </div>
    </div>
  );
}

/** A stat tile: label, big number, and a trend badge (last 30 days vs the 30 before, with an icon so it isn't colour-only). */
function Stat({ title, value, trend, note }: { title: string; value: string; trend?: [number, number]; note?: string }) {
  let badge = null;
  if (trend) {
    const [now, before] = trend;
    const pct = before === 0 ? (now > 0 ? 100 : 0) : Math.round(((now - before) / before) * 100);
    const up = pct > 0, flat = pct === 0;
    const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
    badge = (
      <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${flat ? "bg-stone-100 text-stone-600" : up ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
        <Icon width={13} height={13} /> {flat ? "0%" : `${up ? "+" : ""}${pct}%`}
      </span>
    );
  }
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-stone">{title}</p>
        {badge}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums sm:text-3xl">{value}</p>
      {note && <p className="mt-1 text-xs text-stone">{note}</p>}
    </div>
  );
}
