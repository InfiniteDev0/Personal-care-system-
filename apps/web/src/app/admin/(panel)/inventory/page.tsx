import type { Metadata } from "next";
import Link from "next/link";
import { StockEditor } from "@/components/admin/AdminControls";
import { PageHead } from "@/components/admin/PageHead";
import { api } from "@/lib/api";
import { DEPARTMENTS, kes } from "@/lib/format";
import type { InventoryRow } from "@/lib/types";

export const metadata: Metadata = { title: "Inventory" };

const LEVEL: Record<string, string> = { OUT: "bg-rose-100 text-rose-800", LOW: "bg-amber-100 text-amber-800", OK: "bg-emerald-50 text-emerald-700" };
const LEVEL_TEXT: Record<string, string> = { OUT: "Sold out", LOW: "Low", OK: "In stock" };

export default async function Inventory({ searchParams }: { searchParams: Promise<{ filter?: string; category?: string }> }) {
  const { filter, category } = await searchParams;
  const rows = await api<InventoryRow[]>("/admin/inventory", { as: "admin", query: { atOrBelow: filter === "low" ? 10 : undefined, category } });
  const link = (f?: string, c?: string) => `/admin/inventory?${new URLSearchParams({ ...(f ? { filter: f } : {}), ...(c ? { category: c } : {}) })}`;
  const tab = (on: boolean) => `rounded-full px-4 py-1.5 ${on ? "bg-sage-deep text-ivory" : "bg-white"}`;
  return (
    <>
      <PageHead title="Inventory" sub="Stock is counted per size, lowest first. Type a new number and press ✓ to restock." />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href={link(undefined, category)} className={tab(filter !== "low")}>All sizes</Link>
        <Link href={link("low", category)} className={tab(filter === "low")}>Low & sold out (≤ 10)</Link>
        <span className="mx-2 w-px bg-line" />
        <Link href={link(filter)} className={tab(!category)}>All departments</Link>
        {Object.entries(DEPARTMENTS).map(([k, v]) => (
          <Link key={k} href={link(filter, k)} className={tab(category === k)}>{v}</Link>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs text-stone uppercase">
            <tr>
              <th className="p-4 font-semibold">Product</th><th className="p-4 font-semibold">Size</th><th className="p-4 font-semibold">SKU</th>
              <th className="p-4 font-semibold">Price</th><th className="p-4 font-semibold">Level</th><th className="p-4 text-right font-semibold">Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.sku} className="hover:bg-[#faf8f4]">
                <td className="p-4">
                  <Link href={`/admin/products/${r.productId}`} className="font-medium hover:text-sage-deep">{r.productName}</Link>
                  <br /><span className="text-xs text-stone">{DEPARTMENTS[r.category]}</span>
                </td>
                <td className="p-4">{r.label}</td>
                <td className="p-4 text-stone">{r.sku}</td>
                <td className="p-4 tabular-nums">{kes(r.price)}</td>
                <td className="p-4"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${LEVEL[r.level]}`}>{LEVEL_TEXT[r.level]}</span></td>
                <td className="p-4"><StockEditor productId={r.productId} sku={r.sku} stock={r.stock} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-stone">Nothing here: every size is well stocked.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
