import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "@/components/shop/CheckoutForm";
import { api, tryApi } from "@/lib/api";
import { kes } from "@/lib/format";
import { requireUser } from "@/lib/session";
import type { Cart, MyOffer, Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  await requireUser("/checkout");
  const [cart, profile, offers] = await Promise.all([api<Cart>("/cart"), tryApi<Profile>("/user/me"), tryApi<MyOffer[]>("/user/offers")]);
  const offer = offers?.[0];
  if (cart.items.length === 0 || cart.items.some((i) => !i.available)) redirect("/bag");

  return (
    <div className="wrap py-10">
      <h1 className="heading text-4xl">Checkout</h1>
      <p className="mt-1 text-sm text-stone">This is a demo shop: payment is simulated and nothing is charged.</p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        <CheckoutForm defaults={{ name: profile?.name ?? "", phone: profile?.phone ?? "", city: profile?.city ?? "", discountCode: offer?.code }} total={cart.total} />
        <aside className="card h-fit p-6 lg:sticky lg:top-28">
          <h2 className="heading text-xl">Your order</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {cart.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3">
                <span><span className="font-medium">{i.name}</span><br /><span className="text-stone">{i.label} × {i.quantity}</span></span>
                <span>{kes(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-stone">Subtotal</dt><dd>{kes(cart.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-stone">Delivery</dt><dd>{cart.shippingFee === 0 ? "Free" : kes(cart.shippingFee)}</dd></div>
            <div className="flex justify-between pt-2 text-base font-semibold"><dt>Total</dt><dd>{kes(cart.total)}</dd></div>
          </dl>
          {offer ? (
            <p className="mt-3 rounded-xl bg-clay-soft p-3 text-xs">
              Your code <b className="font-mono">{offer.code}</b> ({offer.percentOff}% off the products) is filled in below. The discount is taken off when you place the order.
            </p>
          ) : (
            <p className="mt-3 text-xs text-stone">A discount code, if you have one, is applied when you place the order.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
