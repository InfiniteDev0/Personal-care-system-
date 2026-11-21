import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingBag, Truck } from "lucide-react";
import { ProductArt } from "@/components/shop/ProductArt";
import { BagLineControls } from "@/components/shop/ShopButtons";
import { EmptyState } from "@/components/shop/bits";
import { api } from "@/lib/api";
import { kes, label } from "@/lib/format";
import { requireUser } from "@/lib/session";
import type { Cart } from "@/lib/types";

export const metadata: Metadata = { title: "Your bag" };

export default async function BagPage() {
  await requireUser("/bag");
  const cart = await api<Cart>("/cart");
  const blocked = cart.items.some((i) => !i.available);
  const progress = Math.min(100, Math.round((cart.subtotal / cart.freeShippingFrom) * 100));

  if (cart.items.length === 0) {
    return (
      <div className="wrap max-w-2xl py-16">
        <EmptyState icon={<ShoppingBag width={24} height={24} />} title="Your bag is empty"
          text="Find something that suits your skin, hair or mood."
          action={<Link href="/shop" className="btn-primary">Start shopping</Link>} />
      </div>
    );
  }

  return (
    <div className="wrap py-10">
      <h1 className="heading text-4xl">Your bag</h1>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="space-y-3">
          {cart.items.map((i) => (
            <li key={i.id} className={`card flex gap-4 p-4 ${i.available ? "" : "opacity-70"}`}>
              <Link href={i.slug ? `/products/${i.slug}` : "#"} className="h-28 w-24 shrink-0 overflow-hidden rounded-xl">
                <ProductArt category={i.category ?? "skincare"} subCategory="" name={i.name} image={i.image} />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] tracking-wider text-stone uppercase">{label(i.category)}</p>
                    {i.slug ? <Link href={`/products/${i.slug}`} className="font-semibold hover:text-sage-deep">{i.name}</Link> : <p className="font-semibold">{i.name}</p>}
                    <p className="text-sm text-stone">{i.label} · {kes(i.unitPrice)} each</p>
                  </div>
                  <p className="font-semibold">{kes(i.lineTotal)}</p>
                </div>
                {!i.available && (
                  <p className="mt-2 text-sm text-[#8a3f2c]">{i.stock === 0 ? "Sold out in this size. Please remove it." : `Only ${i.stock} left. Lower the quantity to continue.`}</p>
                )}
                <div className="mt-auto pt-3"><BagLineControls itemId={i.id} quantity={i.quantity} max={Math.max(i.stock, i.quantity)} /></div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="card h-fit space-y-4 p-6 lg:sticky lg:top-28">
          <h2 className="heading text-xl">Summary</h2>
          <div className="rounded-xl bg-sage-soft p-3 text-sm text-sage-deep">
            <p className="flex items-center gap-2 font-medium"><Truck width={16} height={16} />
              {cart.amountToFreeShipping > 0 ? `Add ${kes(cart.amountToFreeShipping)} for free delivery` : "You've unlocked free delivery"}
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-sage-deep" style={{ width: `${progress}%` }} />
            </div>
          </div>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-stone">Subtotal ({cart.itemCount} item{cart.itemCount === 1 ? "" : "s"})</dt><dd>{kes(cart.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-stone">Delivery</dt><dd>{cart.shippingFee === 0 ? "Free" : kes(cart.shippingFee)}</dd></div>
            <div className="flex justify-between border-t border-line pt-3 text-base font-semibold"><dt>Total</dt><dd>{kes(cart.total)}</dd></div>
          </dl>
          {blocked ? (
            <p className="rounded-xl bg-clay-soft p-3 text-sm text-[#8a3f2c]">Fix the items marked above to check out.</p>
          ) : (
            <Link href="/checkout" className="btn-primary w-full py-3">Checkout</Link>
          )}
          <Link href="/shop" className="block text-center text-sm text-stone hover:text-ink">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
