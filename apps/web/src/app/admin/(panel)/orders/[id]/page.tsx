import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderStatusButtons } from "@/components/admin/AdminControls";
import { PageHead } from "@/components/admin/PageHead";
import { ApiError, api } from "@/lib/api";
import { dateTime, kes, label, STATUS_TONE } from "@/lib/format";
import type { Order } from "@/lib/types";

export const metadata: Metadata = { title: "Order" };

const METHOD: Record<string, string> = { MPESA: "M-Pesa", CARD: "Card", CASH_ON_DELIVERY: "Cash on delivery" };

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let o: Order;
  try {
    o = await api<Order>(`/admin/orders/${id}`, { as: "admin" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  return (
    <>
      <PageHead title={o.orderNumber} sub={`Placed ${dateTime(o.createdAt)} · last change ${dateTime(o.updatedAt)}`}
        actions={<span className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS_TONE[o.status]}`}>{label(o.status)}</span>} />
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs text-stone uppercase">
              <tr>
                <th className="p-4 font-semibold">Item</th><th className="p-4 font-semibold">Size</th><th className="p-4 font-semibold">Qty</th>
                <th className="p-4 font-semibold">Price</th><th className="p-4 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {o.items.map((i) => (
                <tr key={i.sku}>
                  <td className="p-4">
                    <Link href={`/admin/products/${i.productId}`} className="font-medium hover:text-sage-deep">{i.productName}</Link>
                    <br /><span className="text-xs text-stone">{i.sku}</span>
                  </td>
                  <td className="p-4">{i.variantLabel}</td>
                  <td className="p-4">{i.quantity}</td>
                  <td className="p-4 tabular-nums">{kes(i.unitPrice)}</td>
                  <td className="p-4 text-right tabular-nums">{kes(i.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="space-y-1.5 border-t border-line p-4 text-sm">
            <div className="flex justify-between"><dt className="text-stone">Subtotal</dt><dd>{kes(o.subtotal)}</dd></div>
            {o.discountAmount > 0 && <div className="flex justify-between"><dt className="text-stone">Discount</dt><dd>−{kes(o.discountAmount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-stone">Delivery</dt><dd>{o.shippingFee === 0 ? "Free" : kes(o.shippingFee)}</dd></div>
            <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd>{kes(o.total)}</dd></div>
          </dl>
        </section>
        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Move this order along</h2>
            <OrderStatusButtons orderId={o.id} status={o.status} />
            <p className="mt-3 text-xs text-stone">Cancelling or refunding puts the stock back on the shelf.</p>
          </section>
          <section className="card space-y-1 p-5 text-sm">
            <p className="field-label">Customer & delivery</p>
            <Link href={`/admin/customers/${o.userId}`} className="font-medium hover:text-sage-deep">{o.shippingName}</Link>
            <p className="text-stone">{o.shippingPhone}<br />{o.shippingAddress}<br />{o.shippingCity}, {o.shippingCountry}</p>
          </section>
          <section className="card space-y-1 p-5 text-sm">
            <p className="field-label">Payment (simulated)</p>
            <p className="font-medium">{o.payment ? METHOD[o.payment.method] : "—"} · {label(o.payment?.status)}</p>
            <p className="text-stone">
              Ref {o.payment?.reference}
              {o.payment?.mpesaPhone && <><br />Phone {o.payment.mpesaPhone}</>}
              {o.payment?.cardLast4 && <><br />Card ending {o.payment.cardLast4}</>}
              {o.payment?.paidAt && <><br />Paid {dateTime(o.payment.paidAt)}</>}
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
