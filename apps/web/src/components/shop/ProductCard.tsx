import Link from "next/link";
import { kes, label } from "@/lib/format";
import type { ProductSummary } from "@/lib/types";
import { ProductArt } from "./ProductArt";
import { Stars } from "./bits";
import { QuickAdd, WishlistButton } from "./ShopButtons";

/** A product card for grids and carousels. */
export function ProductCard({ p, saved, loggedIn }: { p: ProductSummary; saved?: boolean; loggedIn: boolean }) {
  const onSale = p.discountPercent > 0;
  return (
    <article className="group relative flex flex-col">
      <Link href={`/products/${p.slug}`} className="relative block aspect-[5/6] overflow-hidden rounded-2xl">
        <ProductArt category={p.category} subCategory={p.subCategory} name={p.name} image={p.image}
          className="transition duration-500 group-hover:scale-[1.03]" />
        <span className="absolute top-3 left-3 flex flex-col gap-1">
          {p.isNew && <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-sage-deep">New</span>}
          {p.isBestSeller && <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-[#7a4a37]">Best seller</span>}
          {onSale && <span className="rounded-full bg-clay px-2.5 py-1 text-[11px] font-semibold text-white">−{p.discountPercent}%</span>}
        </span>
        {!p.inStock && (
          <span className="absolute inset-x-3 bottom-3 rounded-full bg-white/90 py-1.5 text-center text-xs font-semibold text-stone">Sold out</span>
        )}
      </Link>
      <div className="absolute top-3 right-3">
        <WishlistButton productId={p.id} saved={!!saved} loggedIn={loggedIn} />
      </div>
      <div className="mt-3 flex flex-1 flex-col">
        <p className="text-[11px] tracking-wider text-stone uppercase">{label(p.subCategory)}</p>
        <Link href={`/products/${p.slug}`} className="mt-0.5 font-semibold leading-snug text-ink hover:text-sage-deep">
          {p.name}
        </Link>
        {p.reviewCount > 0 && <div className="mt-1"><Stars value={p.rating} count={p.reviewCount} size={12} /></div>}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <p className="text-sm">
            {p.sizeCount > 1 && <span className="text-stone">From </span>}
            <span className="font-semibold">{kes(p.finalPrice)}</span>
            {onSale && <span className="ml-1.5 text-xs text-stone line-through">{kes(p.price)}</span>}
          </p>
          {p.inStock && p.defaultSku && <QuickAdd productId={p.id} sku={p.defaultSku} sizeLabel={p.defaultLabel} loggedIn={loggedIn} />}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ items, savedIds, loggedIn }: { items: ProductSummary[]; savedIds: Set<string>; loggedIn: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
      {items.map((p) => (
        <ProductCard key={p.id} p={p} saved={savedIds.has(p.id)} loggedIn={loggedIn} />
      ))}
    </div>
  );
}
