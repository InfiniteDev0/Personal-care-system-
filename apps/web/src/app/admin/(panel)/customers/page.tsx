import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { PageHead } from "@/components/admin/PageHead";
import { RiskBadge } from "@/components/admin/Risk";
import { Pager } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { kes, label, shortDate } from "@/lib/format";
import { flat } from "@/lib/shop-data";
import type { CustomerRow, Page } from "@/lib/types";

export const metadata: Metadata = { title: "Customers" };

export default async function Customers({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = flat(await searchParams);
  const data = await api<Page<CustomerRow>>("/admin/customers", { as: "admin", query: { ...p, size: 20 } });
  return (
    <>
      <PageHead title="Customers" sub={`${data.total} customer${data.total === 1 ? "" : "s"} · risk = the AI's chance they place no order in the next 60 days`} />
      <Form action="/admin/customers" className="mb-4 flex gap-2">
        <input name="q" defaultValue={p.q} placeholder="Name, email or city" className="field max-w-xs" />
        <button className="btn-soft">Search</button>
      </Form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs text-stone uppercase">
            <tr>
              <th className="p-4 font-semibold">Customer</th><th className="p-4 font-semibold">City</th><th className="p-4 font-semibold">Skin / hair</th>
              <th className="p-4 font-semibold">Member since</th><th className="p-4 font-semibold">Orders</th><th className="p-4 font-semibold">Spent</th>
              <th className="p-4 font-semibold">Devices</th><th className="p-4 font-semibold">Churn risk</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.items.map((c) => (
              <tr key={c.id} className="hover:bg-[#faf8f4]">
                <td className="p-4">
                  <Link href={`/admin/customers/${c.id}`} className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sage-soft text-xs font-semibold text-sage-deep">
                      {c.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
                    </span>
                    <span><span className="font-medium hover:text-sage-deep">{c.name}</span><br /><span className="text-xs text-stone">{c.email}</span></span>
                  </Link>
                </td>
                <td className="p-4">{c.city ?? "—"}</td>
                <td className="p-4 text-stone">{[c.skinType && label(c.skinType), c.hairType && label(c.hairType)].filter(Boolean).join(" / ") || "—"}</td>
                <td className="p-4 text-stone">{shortDate(c.memberSince)}</td>
                <td className="p-4">{c.orders}</td>
                <td className="p-4 tabular-nums">{kes(c.totalSpent)}</td>
                <td className="p-4">{c.devices}</td>
                <td className="p-4"><RiskBadge level={c.riskLevel} probability={c.churnProbability} /></td>
              </tr>
            ))}
            {data.items.length === 0 && <tr><td colSpan={8} className="p-8 text-center text-stone">No customers match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={data.page} totalPages={data.totalPages} href={(page) => `/admin/customers?${new URLSearchParams({ ...p, page: String(page) })}`} />
    </>
  );
}
