import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CircleCheck, Smartphone } from "lucide-react";
import { ApiError, api } from "@/lib/api";
import { dateTime, kes, label, STATUS_TONE } from "@/lib/format";
import { requireUser } from "@/lib/session";
import type { Order } from "@/lib/types";

export const metadata: Metadata = { title: "Your order" };

const METHOD: Record<string, string> = { MPESA: "M-Pesa", CARD: "Card", CASH_ON_DELIVERY: "Cash on delivery" };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string }> }) {
  const { id } = await params;
  const { placed } = await searchParams;
  await requireUser(`/orders/${id}`);
  if (!/^\d+$/.test(id)) notFound();
  let o: Order;
  try {
    o = await api<Order>(`/orders/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  return (
    <div className="wrap max-w-3xl py-10">
      {placed && (
        <div className="mb-8 rounded-[2rem] bg-sage-soft p-8 text-center">
          <CircleCheck className="mx-auto text-sage-deep" width={44} height={44} strokeWidth={1.5} />
          <h1 className="heading mt-3 text-3xl">Thank you, {o.shippingName?.split(" ")[0]}!</h1>
          <p className="mt-2 text-stone">Your order <b className="text-ink">{o.orderNumber}</b> is confirmed.</p>
          {o.payment?.method === "MPESA" && (
            <p className="mx-auto mt-4 flex max-w-md items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm">
              <Smartphone width={16} height={16} className="text-sage-deep" />
              Simulated M-Pesa payment to {o.payment.mpesaPhone}, receipt {o.payment.reference}
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Order</p>
          <h2 className="heading text-3xl">{o.orderNumber}</h2>
          <p className="text-sm text-stone">Placed {dateTime(o.createdAt)}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_TONE[o.status]}`}>{label(o.status)}</span>
      </div>

      <div className="card mt-6 divide-y divide-line">
        {o.items.map((i) => (
          <div key={i.sku} className="flex justify-between gap-4 p-4 text-sm">
            <div>
              <p className="font-medium">{i.productName}</p>
              <p className="text-stone">{i.variantLabel} · {i.quantity} × {kes(i.unitPrice)}</p>
            </div>
            <p className="font-medium">{kes(i.lineTotal)}</p>
          </div>
        ))}
        <dl className="space-y-2 p-4 text-sm">
          <div className="flex justify-between"><dt className="text-stone">Subtotal</dt><dd>{kes(o.subtotal)}</dd></div>
          {o.discountAmount > 0 && <div className="flex justify-between text-sage-deep"><dt>Discount</dt><dd>−{kes(o.discountAmount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-stone">Delivery</dt><dd>{o.shippingFee === 0 ? "Free" : kes(o.shippingFee)}</dd></div>
          <div className="flex justify-between pt-2 text-base font-semibold"><dt>Total</dt><dd>{kes(o.total)}</dd></div>
        </dl>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="card p-5 text-sm">
          <p className="field-label">Delivering to</p>
          <p className="font-medium">{o.shippingName}</p>
          <p className="text-stone">{o.shippingAddress}<br />{o.shippingCity}, {o.shippingCountry}<br />{o.shippingPhone}</p>
        </div>
        <div className="card p-5 text-sm">
          <p className="field-label">Payment</p>
          <p className="font-medium">{o.payment ? METHOD[o.payment.method] : "—"}</p>
          <p className="text-stone">
            {o.payment?.method === "CARD" && `Card ending ${o.payment.cardLast4}`}
            {o.payment?.method === "MPESA" && `${o.payment.mpesaPhone}`}
            {o.payment?.method === "CASH_ON_DELIVERY" && "Pay the courier when it arrives"}
            <br />Ref {o.payment?.reference} · {label(o.payment?.status)}
          </p>
        </div>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/account?tab=orders" className="btn-ghost">All my orders</Link>
        <Link href="/shop" className="btn-primary">Keep shopping</Link>
      </div>
    </div>
  );
}
