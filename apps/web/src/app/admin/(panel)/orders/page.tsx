import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { PageHead } from "@/components/admin/PageHead";
import { Pager } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { dateTime, kes, label, STATUS_TONE } from "@/lib/format";
import { flat } from "@/lib/shop-data";
import type { OrderSummary, Page } from "@/lib/types";

export const metadata: Metadata = { title: "Orders" };

const STATUSES = ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = flat(await searchParams);
  const data = await api<Page<OrderSummary>>("/admin/orders", { as: "admin", query: { ...p, size: 20 } });
  return (
    <>
      <PageHead title="Orders" sub={`${data.total} order${data.total === 1 ? "" : "s"}`} />
      <Form action="/admin/orders" className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={p.q} placeholder="Order number or name" className="field max-w-xs" />
        <select name="status" defaultValue={p.status ?? ""} className="field w-auto">
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <button className="btn-soft">Filter</button>
      </Form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs text-stone uppercase">
            <tr>
              <th className="p-4 font-semibold">Order</th><th className="p-4 font-semibold">Customer</th><th className="p-4 font-semibold">Placed</th>
              <th className="p-4 font-semibold">Items</th><th className="p-4 font-semibold">Total</th><th className="p-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.items.map((o) => (
              <tr key={o.id} className="hover:bg-[#faf8f4]">
                <td className="p-4"><Link href={`/admin/orders/${o.id}`} className="font-medium hover:text-sage-deep">{o.orderNumber}</Link></td>
                <td className="p-4"><Link href={`/admin/customers/${o.userId}`} className="hover:text-sage-deep">{o.customerName}</Link></td>
                <td className="p-4 text-stone">{dateTime(o.createdAt)}</td>
                <td className="p-4">{o.itemCount}</td>
                <td className="p-4 font-medium tabular-nums">{kes(o.total)}</td>
                <td className="p-4"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[o.status]}`}>{label(o.status)}</span></td>
              </tr>
            ))}
            {data.items.length === 0 && (
              <tr><td colSpan={6} className="p-8 text-center text-stone">No orders yet. They appear here as soon as a customer checks out.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={data.page} totalPages={data.totalPages} href={(page) => `/admin/orders?${new URLSearchParams({ ...p, page: String(page) })}`} />
    </>
  );
}
