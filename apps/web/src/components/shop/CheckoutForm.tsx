"use client";

import { useActionState, useState } from "react";
import { Banknote, CreditCard, Smartphone } from "lucide-react";
import { checkout } from "@/lib/actions/shop";
import { Submit } from "@/components/ui/Submit";
import { kes } from "@/lib/format";
import type { PaymentMethod } from "@/lib/types";

const METHODS: { value: PaymentMethod; title: string; text: string; icon: React.ReactNode }[] = [
  { value: "MPESA", title: "M-Pesa", text: "We send a (simulated) payment prompt to your phone", icon: <Smartphone width={20} height={20} /> },
  { value: "CARD", title: "Card", text: "Visa or Mastercard (only the last 4 digits are kept)", icon: <CreditCard width={20} height={20} /> },
  { value: "CASH_ON_DELIVERY", title: "Cash on delivery", text: "Pay the courier when your order arrives", icon: <Banknote width={20} height={20} /> },
];

export function CheckoutForm({ defaults, total }: { defaults: { name: string; phone: string; city: string; discountCode?: string }; total: number }) {
  const [state, action] = useActionState(checkout, undefined);
  const [method, setMethod] = useState<PaymentMethod>("MPESA");

  return (
    <form action={action} className="space-y-6">
      <section className="card space-y-4 p-6">
        <h2 className="heading text-xl">Delivery details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="shippingName" className="field-label">Full name</label>
            <input id="shippingName" name="shippingName" required maxLength={120} autoComplete="name" defaultValue={defaults.name} className="field" />
          </div>
          <div>
            <label htmlFor="shippingPhone" className="field-label">Phone</label>
            <input id="shippingPhone" name="shippingPhone" type="tel" required autoComplete="tel" placeholder="07xx xxx xxx" defaultValue={defaults.phone} className="field" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="shippingAddress" className="field-label">Address</label>
            <input id="shippingAddress" name="shippingAddress" required maxLength={255} autoComplete="street-address" placeholder="Street, building, apartment" className="field" />
          </div>
          <div>
            <label htmlFor="shippingCity" className="field-label">Town / city</label>
            <input id="shippingCity" name="shippingCity" required maxLength={80} autoComplete="address-level2" defaultValue={defaults.city} placeholder="Nairobi" className="field" />
          </div>
          <div>
            <label className="field-label">Country</label>
            <input value="Kenya" readOnly className="field bg-cream" aria-label="Country" />
          </div>
        </div>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="heading text-xl">Payment</h2>
        <div className="grid gap-3" role="radiogroup" aria-label="Payment method">
          {METHODS.map((m) => (
            <label key={m.value}
              className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-4 transition ${method === m.value ? "border-sage-deep bg-sage-soft/60" : "border-line hover:border-sage"}`}>
              <input type="radio" name="paymentMethod" value={m.value} checked={method === m.value} onChange={() => setMethod(m.value)} className="accent-[var(--sage-deep)]" />
              <span className="grid h-10 w-10 place-items-center rounded-full bg-white text-sage-deep">{m.icon}</span>
              <span><span className="block font-semibold">{m.title}</span><span className="text-sm text-stone">{m.text}</span></span>
            </label>
          ))}
        </div>
        {method === "MPESA" && (
          <div>
            <label htmlFor="mpesaPhone" className="field-label">M-Pesa number</label>
            <input id="mpesaPhone" name="mpesaPhone" type="tel" required placeholder="0712 345 678" defaultValue={defaults.phone} className="field"
              pattern="^(\+?254|0)(7|1)[0-9]{8}$" title="A Kenyan mobile number, e.g. 0712345678" />
          </div>
        )}
        {method === "CARD" && (
          <div className="grid gap-4 sm:grid-cols-[1fr_120px_100px]">
            <div>
              <label htmlFor="cardNumber" className="field-label">Card number</label>
              <input id="cardNumber" name="cardNumber" inputMode="numeric" required placeholder="4242 4242 4242 4242" autoComplete="cc-number" className="field"
                pattern="[0-9 ]{12,23}" title="12 to 19 digits" />
            </div>
            <div>
              <label htmlFor="exp" className="field-label">Expiry</label>
              <input id="exp" placeholder="MM/YY" autoComplete="cc-exp" className="field" />
            </div>
            <div>
              <label htmlFor="cvc" className="field-label">CVC</label>
              <input id="cvc" placeholder="123" autoComplete="cc-csc" className="field" />
            </div>
            <p className="text-xs text-stone sm:col-span-3">Demo only: expiry and CVC are never sent; we keep just the last 4 digits.</p>
          </div>
        )}
        <div>
          <label htmlFor="discountCode" className="field-label">Discount code (optional)</label>
          <input id="discountCode" name="discountCode" maxLength={32} placeholder="CARE-XXXXXXXX" defaultValue={defaults.discountCode} className="field uppercase sm:max-w-xs" />
        </div>
      </section>

      {state?.error && <p className="rounded-xl bg-clay-soft px-4 py-3 text-sm text-[#8a3f2c]" role="alert">{state.error}</p>}
      <Submit className="btn-primary w-full py-3.5 text-base" pendingText="Placing your order…">
        {method === "CASH_ON_DELIVERY" ? "Place order" : `Pay ${kes(total)}`}
      </Submit>
    </form>
  );
}
