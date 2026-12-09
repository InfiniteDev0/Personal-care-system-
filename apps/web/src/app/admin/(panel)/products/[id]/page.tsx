import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Pencil } from "lucide-react";
import { DeleteProduct, StockEditor } from "@/components/admin/AdminControls";
import { PageHead } from "@/components/admin/PageHead";
import { PhotoManager } from "@/components/admin/PhotoManager";
import { ProductArt } from "@/components/shop/ProductArt";
import { ApiError, api } from "@/lib/api";
import { DEPARTMENTS, dateTime, kes, label } from "@/lib/format";
import type { ProductDetail } from "@/lib/types";

export const metadata: Metadata = { title: "Product" };

export default async function AdminProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const { saved } = await searchParams;
  let p: ProductDetail;
  try {
    p = await api<ProductDetail>(`/admin/products/${id}`, { as: "admin" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const visible = p.status === "LIVE" || p.status === "SOLD_OUT";
  return (
    <>
      <PageHead title={p.name} sub={`${DEPARTMENTS[p.category]} · ${label(p.subCategory)} · ${label(p.status)} · updated ${dateTime(p.updatedAt)}`}
        actions={<>
          {visible && <Link href={`/products/${p.slug}`} target="_blank" className="btn-ghost"><ExternalLink width={15} height={15} /> View in shop</Link>}
          <Link href={`/admin/products/${p.id}/edit`} className="btn-primary"><Pencil width={15} height={15} /> Edit</Link>
          <DeleteProduct id={p.id} name={p.name} />
        </>} />
      {saved && <p className="mb-4 rounded-xl bg-sage-soft px-4 py-3 text-sm text-sage-deep">Saved.</p>}
      <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
        <div className="aspect-[5/6] overflow-hidden rounded-2xl"><ProductArt category={p.category} subCategory={p.subCategory} name={p.name} image={p.images[0]} /></div>
        <div className="space-y-6">
          <PhotoManager productId={p.id} images={p.images} />
          <section className="card overflow-x-auto">
            <h2 className="p-5 pb-0 font-semibold">Sizes & stock</h2>
            <table className="mt-3 w-full text-sm">
              <thead className="border-b border-line text-left text-xs text-stone uppercase">
                <tr><th className="px-5 py-3 font-semibold">Size</th><th className="px-5 py-3 font-semibold">SKU</th><th className="px-5 py-3 font-semibold">Price</th><th className="px-5 py-3 font-semibold">Customer pays</th><th className="px-5 py-3 text-right font-semibold">Stock</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {p.variants.map((v) => (
                  <tr key={v.sku}>
                    <td className="px-5 py-3 font-medium">{v.label}{v.isDefault && <span className="ml-2 text-xs text-stone">default</span>}</td>
                    <td className="px-5 py-3 text-stone">{v.sku}</td>
                    <td className="px-5 py-3 tabular-nums">{kes(v.price)}</td>
                    <td className="px-5 py-3 tabular-nums">{kes(v.finalPrice)}</td>
                    <td className="px-5 py-3"><StockEditor productId={p.id} sku={v.sku} stock={v.stock} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="card grid gap-4 p-5 text-sm sm:grid-cols-2">
            <Info k="Skin types" v={p.skinTypes.map(label).join(", ")} />
            <Info k="Hair types" v={p.hairTypes.map(label).join(", ")} />
            <Info k="Concerns" v={p.concerns.map(label).join(", ")} />
            <Info k="Key ingredients" v={p.keyIngredients.join(", ")} />
            <Info k="Flags" v={p.flags.map(label).join(", ")} />
            <Info k="Rating" v={p.reviewCount ? `${p.rating.toFixed(1)} from ${p.reviewCount} reviews` : ""} />
            <Info k="Badges" v={[p.isNew && "New", p.isBestSeller && "Best seller", p.discountPercent > 0 && `${p.discountPercent}% off`].filter(Boolean).join(", ")} />
            <Info k="Total stock" v={String(p.totalStock)} />
            <div className="sm:col-span-2"><Info k="Description" v={p.description} /></div>
          </section>
        </div>
      </div>
    </>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return <div><p className="field-label">{k}</p><p>{v || "—"}</p></div>;
}
