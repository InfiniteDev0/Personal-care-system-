"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { deleteProduct, setOrderStatus, setStock } from "@/lib/actions/admin";
import { label } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

/** The admin's small interactive controls: inline stock editing, order status, delete. */

export function StockEditor({ productId, sku, stock }: { productId: string; sku: string; stock: number }) {
  const [value, setValue] = useState(String(stock));
  const [pending, start] = useTransition();
  const changed = value !== String(stock) && value !== "";
  return (
    <form className="flex items-center justify-end gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        const n = Number(value);
        if (!Number.isInteger(n) || n < 0) return toast.error("Stock must be 0 or more");
        start(async () => {
          const r = await setStock(productId, sku, n);
          (r.ok ? toast.success : toast.error)(r.message);
        });
      }}>
      <input type="number" min={0} max={100000} value={value} onChange={(e) => setValue(e.target.value)} aria-label={`Stock for ${sku}`}
        className="w-20 rounded-lg border border-line bg-white px-2 py-1 text-right text-sm tabular-nums focus:border-sage focus:outline-none" />
      <button type="submit" disabled={!changed || pending} aria-label="Save stock"
        className="grid h-8 w-8 place-items-center rounded-lg bg-sage-soft text-sage-deep disabled:opacity-30">
        {pending ? <Loader2 className="animate-spin" width={14} height={14} /> : <Check width={14} height={14} />}
      </button>
    </form>
  );
}

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ["PAID", "CANCELLED"],
  PAID: ["PROCESSING", "CANCELLED", "REFUNDED"],
  PROCESSING: ["SHIPPED", "CANCELLED", "REFUNDED"],
  SHIPPED: ["DELIVERED", "REFUNDED"],
  DELIVERED: ["REFUNDED"],
  CANCELLED: [],
  REFUNDED: [],
};

export function OrderStatusButtons({ orderId, status }: { orderId: number; status: OrderStatus }) {
  const [pending, start] = useTransition();
  const options = NEXT[status];
  if (options.length === 0) return <p className="text-sm text-stone">This order is closed.</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((s) => {
        const risky = s === "CANCELLED" || s === "REFUNDED";
        return (
          <button key={s} type="button" disabled={pending} className={risky ? "btn-danger" : "btn-primary"}
            onClick={() => {
              if (risky && !confirm(`Mark this order ${s.toLowerCase()}? The stock goes back on the shelf.`)) return;
              start(async () => {
                const r = await setOrderStatus(orderId, s);
                (r.ok ? toast.success : toast.error)(r.message);
              });
            }}>
            {pending && <Loader2 className="animate-spin" width={14} height={14} />}
            Mark {label(s).toLowerCase()}
          </button>
        );
      })}
    </div>
  );
}

export function DeleteProduct({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} className="btn-danger"
      onClick={() => {
        if (!confirm(`Delete “${name}”? Its reviews and any bag or wishlist rows go too. Past orders keep their copy.`)) return;
        start(async () => {
          const r = await deleteProduct(id);
          if (r && !r.ok) toast.error(r.message);
        });
      }}>
      {pending ? <Loader2 className="animate-spin" width={15} height={15} /> : <Trash2 width={15} height={15} />} Delete
    </button>
  );
}
