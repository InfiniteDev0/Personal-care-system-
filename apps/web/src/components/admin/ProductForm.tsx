"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import { saveProduct } from "@/lib/actions/admin";
import { Submit } from "@/components/ui/Submit";
import { FLAGS, HAIR_TYPES, label, SKIN_TYPES } from "@/lib/format";
import type { Category, ProductDetail } from "@/lib/types";

type Size = { sku: string; size: string; unit: string; price: string; stock: string };

/** Add or edit a product. Sizes are a small editable table; each size has its own price and stock. */
export function ProductForm({ product, categories }: { product?: ProductDetail; categories: Category[] }) {
  const [state, action] = useActionState(saveProduct.bind(null, product?.id ?? null), undefined);
  const [category, setCategory] = useState(product?.category ?? categories[0]?.slug ?? "skincare");
  const subs = categories.find((c) => c.slug === category)?.subCategories ?? [];
  const [sizes, setSizes] = useState<Size[]>(
    product?.variants.map((v) => ({ sku: v.sku, size: String(v.size), unit: v.unit, price: String(v.price), stock: String(v.stock) })) ??
      [{ sku: "", size: "50", unit: "ml", price: "", stock: "0" }],
  );
  const [def, setDef] = useState(Math.max(0, product?.variants.findIndex((v) => v.isDefault) ?? 0));
  const set = (i: number, k: keyof Size, v: string) => setSizes(sizes.map((s, j) => (j === i ? { ...s, [k]: v } : s)));

  const check = (name: string, value: string, on: boolean, text: string) => (
    <label key={value} className="pill relative">
      <input type="checkbox" name={name} value={value} defaultChecked={on} />
      <span>{text}</span>
    </label>
  );

  return (
    <form action={action} className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <section className="card space-y-4 p-6">
          <h2 className="font-semibold">Basics</h2>
          <div>
            <label htmlFor="name" className="field-label">Name</label>
            <input id="name" name="name" required minLength={2} maxLength={200} defaultValue={product?.name} className="field" />
          </div>
          <div>
            <label htmlFor="tagline" className="field-label">Tagline</label>
            <input id="tagline" name="tagline" maxLength={120} defaultValue={product?.tagline ?? ""} className="field" placeholder="One short line under the name" />
          </div>
          <div>
            <label htmlFor="description" className="field-label">Description</label>
            <textarea id="description" name="description" rows={4} maxLength={4000} defaultValue={product?.description} className="field" />
          </div>
          <div>
            <label htmlFor="howToUse" className="field-label">How to use</label>
            <textarea id="howToUse" name="howToUse" rows={2} maxLength={1000} defaultValue={product?.howToUse} className="field" />
          </div>
        </section>

        <section className="card space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Sizes, prices & stock</h2>
            <button type="button" className="btn-soft !py-1.5" disabled={sizes.length >= 6}
              onClick={() => setSizes([...sizes, { sku: "", size: "", unit: "ml", price: "", stock: "0" }])}>
              <Plus width={14} height={14} /> Add size
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-stone uppercase">
                <th className="pb-2 font-semibold">Default</th><th className="pb-2 font-semibold">Size</th><th className="pb-2 font-semibold">Unit</th>
                <th className="pb-2 font-semibold">Price (KES)</th><th className="pb-2 font-semibold">Stock</th><th className="pb-2 font-semibold">SKU</th><th />
              </tr></thead>
              <tbody>
                {sizes.map((s, i) => (
                  <tr key={i} className="align-middle">
                    <td className="py-1.5 pr-2"><input type="radio" name="vDefault" value={i} checked={def === i} onChange={() => setDef(i)} aria-label="Default size" className="accent-[var(--sage-deep)]" /></td>
                    <td className="py-1.5 pr-2"><input name="vSize" type="number" min={1} max={5000} required value={s.size} onChange={(e) => set(i, "size", e.target.value)} className="field w-24" aria-label="Size" /></td>
                    <td className="py-1.5 pr-2">
                      <select name="vUnit" value={s.unit} onChange={(e) => set(i, "unit", e.target.value)} className="field w-20" aria-label="Unit">
                        <option value="ml">ml</option><option value="g">g</option>
                      </select>
                    </td>
                    <td className="py-1.5 pr-2"><input name="vPrice" type="number" min={1} step="0.01" required value={s.price} onChange={(e) => set(i, "price", e.target.value)} className="field w-28" aria-label="Price" /></td>
                    <td className="py-1.5 pr-2"><input name="vStock" type="number" min={0} required value={s.stock} onChange={(e) => set(i, "stock", e.target.value)} className="field w-24" aria-label="Stock" /></td>
                    <td className="py-1.5 pr-2 text-xs text-stone">
                      <input type="hidden" name="vSku" value={s.sku} />{s.sku || "made on save"}
                    </td>
                    <td className="py-1.5">
                      <button type="button" aria-label="Remove size" disabled={sizes.length === 1}
                        onClick={() => { setSizes(sizes.filter((_, j) => j !== i)); setDef(0); }}
                        className="grid h-8 w-8 place-items-center rounded-lg text-stone hover:bg-clay-soft disabled:opacity-30"><X width={14} height={14} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card space-y-5 p-6">
          <h2 className="font-semibold">Who it&apos;s for</h2>
          <fieldset><legend className="field-label">Skin types</legend>
            <div className="flex flex-wrap gap-2">{SKIN_TYPES.map((s) => check("skinTypes", s, !!product?.skinTypes.includes(s), label(s)))}</div>
          </fieldset>
          <fieldset><legend className="field-label">Hair types</legend>
            <div className="flex flex-wrap gap-2">{HAIR_TYPES.map((h) => check("hairTypes", h, !!product?.hairTypes.includes(h), label(h)))}</div>
          </fieldset>
          <fieldset><legend className="field-label">Flags</legend>
            <div className="flex flex-wrap gap-2">{FLAGS.map((f) => check("flags", f, !!product?.flags.includes(f), label(f)))}</div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="concerns" className="field-label">Concerns (comma separated)</label>
              <input id="concerns" name="concerns" defaultValue={product?.concerns.join(", ")} className="field" placeholder="acne, hydration" />
            </div>
            <div>
              <label htmlFor="keyIngredients" className="field-label">Key ingredients (comma separated)</label>
              <input id="keyIngredients" name="keyIngredients" defaultValue={product?.keyIngredients.join(", ")} className="field" placeholder="Niacinamide 10%, Zinc PCA" />
            </div>
            <div>
              <label htmlFor="tags" className="field-label">Tags (comma separated)</label>
              <input id="tags" name="tags" defaultValue={product?.tags.join(", ")} className="field" />
            </div>
            <div>
              <label htmlFor="attributes" className="field-label">Details (one “Name: value” per line)</label>
              <textarea id="attributes" name="attributes" rows={3} className="field"
                defaultValue={Object.entries(product?.attributes ?? {}).map(([k, v]) => `${k}: ${v}`).join("\n")} placeholder={"Texture: Light gel\nFinish: Dewy"} />
            </div>
          </div>
        </section>
      </div>

      <aside className="space-y-6">
        <section className="card space-y-4 p-6">
          <h2 className="font-semibold">Publishing</h2>
          <div>
            <label htmlFor="status" className="field-label">Status</label>
            <select id="status" name="status" defaultValue={product?.status ?? "DRAFT"} className="field">
              <option value="DRAFT">Draft (hidden)</option>
              <option value="LIVE">Live</option>
              <option value="SOLD_OUT">Sold out (visible, not buyable)</option>
              <option value="DISCONTINUED">Discontinued (hidden)</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isNew" defaultChecked={product?.isNew} className="accent-[var(--sage-deep)]" /> Mark as New</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isBestSeller" defaultChecked={product?.isBestSeller} className="accent-[var(--sage-deep)]" /> Mark as Best seller</label>
          <div>
            <label htmlFor="discountPercent" className="field-label">Discount %</label>
            <input id="discountPercent" name="discountPercent" type="number" min={0} max={90} defaultValue={product?.discountPercent ?? 0} className="field" />
          </div>
        </section>
        <section className="card space-y-4 p-6">
          <h2 className="font-semibold">Department</h2>
          <div>
            <label htmlFor="category" className="field-label">Department</label>
            <select id="category" name="category" value={category} onChange={(e) => setCategory(e.target.value)} className="field">
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="subCategory" className="field-label">Type</label>
            <select id="subCategory" name="subCategory" key={category} defaultValue={product?.category === category ? product.subCategory : subs[0]?.slug} className="field">
              {subs.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
            </select>
          </div>
        </section>
        {state?.error && <p className="rounded-xl bg-clay-soft px-4 py-3 text-sm text-[#8a3f2c]" role="alert">{state.error}</p>}
        <div className="flex gap-2">
          <Submit className="btn-primary flex-1" pendingText="Saving…">{product ? "Save changes" : "Create product"}</Submit>
          <Link href={product ? `/admin/products/${product.id}` : "/admin/products"} className="btn-ghost">Cancel</Link>
        </div>
      </aside>
    </form>
  );
}
