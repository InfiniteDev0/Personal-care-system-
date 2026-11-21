import type { Metadata } from "next";
import Link from "next/link";
import Form from "next/form";
import { Plus } from "lucide-react";
import { PageHead } from "@/components/admin/PageHead";
import { ProductArt } from "@/components/shop/ProductArt";
import { Pager } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { DEPARTMENTS, kes, label } from "@/lib/format";
import { flat } from "@/lib/shop-data";
import type { Page, ProductSummary } from "@/lib/types";

export const metadata: Metadata = { title: "Products" };

const STATUS: Record<string, string> = {
  LIVE: "bg-emerald-50 text-emerald-700", DRAFT: "bg-stone-100 text-stone-600",
  SOLD_OUT: "bg-amber-50 text-amber-800", DISCONTINUED: "bg-rose-50 text-rose-700",
};

export default async function Products({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = flat(await searchParams);
  const data = await api<Page<ProductSummary>>("/admin/products", { as: "admin", query: { ...p, size: 20 } });
  const href = (page: number) => `/admin/products?${new URLSearchParams({ ...p, page: String(page) })}`;
  return (
    <>
      <PageHead title="Products" sub={`${data.total} products`} actions={<Link href="/admin/products/new" className="btn-primary"><Plus width={16} height={16} /> Add product</Link>} />
      {p.deleted && <p className="mb-4 rounded-xl bg-sage-soft px-4 py-3 text-sm text-sage-deep">Product deleted.</p>}
      <Form action="/admin/products" className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={p.q} placeholder="Search name or SKU" className="field max-w-xs" />
        <select name="category" defaultValue={p.category ?? ""} className="field w-auto">
          <option value="">All departments</option>
          {Object.entries(DEPARTMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select name="status" defaultValue={p.status ?? ""} className="field w-auto">
          <option value="">Any status</option>
          {Object.keys(STATUS).map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <button className="btn-soft">Filter</button>
      </Form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs text-stone uppercase">
            <tr><th className="p-4 font-semibold">Product</th><th className="p-4 font-semibold">Department</th><th className="p-4 font-semibold">From</th><th className="p-4 font-semibold">Sizes</th><th className="p-4 font-semibold">Rating</th><th className="p-4 font-semibold">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.items.map((x) => (
              <tr key={x.id} className="hover:bg-[#faf8f4]">
                <td className="p-4">
                  <Link href={`/admin/products/${x.id}`} className="flex items-center gap-3">
                    <span className="h-12 w-10 shrink-0 overflow-hidden rounded-lg"><ProductArt category={x.category} subCategory={x.subCategory} name={x.name} image={x.image} /></span>
                    <span><span className="font-medium hover:text-sage-deep">{x.name}</span><br /><span className="text-xs text-stone">{label(x.subCategory)}</span></span>
                  </Link>
                </td>
                <td className="p-4">{DEPARTMENTS[x.category]}</td>
                <td className="p-4 tabular-nums">{kes(x.price)}{x.discountPercent > 0 && <span className="ml-1 text-xs text-clay">−{x.discountPercent}%</span>}</td>
                <td className="p-4">{x.sizeCount}{!x.inStock && <span className="ml-2 text-xs text-rose-700">out</span>}</td>
                <td className="p-4">{x.reviewCount > 0 ? `${x.rating.toFixed(1)} (${x.reviewCount})` : "—"}</td>
                <td className="p-4"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[x.status] ?? ""}`}>{label(x.status)}</span></td>
              </tr>
            ))}
            {data.items.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-stone">No products match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={data.page} totalPages={data.totalPages} href={href} />
    </>
  );
}
