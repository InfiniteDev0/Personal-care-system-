"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart, Loader2, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { addToBag, removeLine, setQuantity, toggleWishlist, track } from "@/lib/actions/shop";
import { kes } from "@/lib/format";
import type { Variant } from "@/lib/types";

/**
 * The interactive buttons of the shop. They run in the browser ("use client"), but the
 * real work happens in Server Actions, which call the Java API with the shopper's token.
 */

function useGuestRedirect() {
  const router = useRouter();
  return () => {
    toast("Please sign in first", { description: "Your bag and wishlist are saved to your account." });
    router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
  };
}

export function WishlistButton({ productId, saved, loggedIn, big }: { productId: string; saved: boolean; loggedIn: boolean; big?: boolean }) {
  const [pending, start] = useTransition();
  // Shows the new heart at once; the server confirms (or React rolls it back) when the action finishes
  const [on, setOn] = useOptimistic(saved);
  const toLogin = useGuestRedirect();
  return (
    <button
      type="button"
      aria-label={on ? "Remove from wishlist" : "Save to wishlist"}
      aria-pressed={on}
      disabled={pending}
      onClick={() => {
        if (!loggedIn) return toLogin();
        start(async () => {
          setOn(!on);
          const r = await toggleWishlist(productId, on);
          toast(r.message);
        });
      }}
      className={
        big
          ? "btn-ghost !px-4"
          : "grid h-9 w-9 place-items-center rounded-full bg-white/90 text-ink shadow-sm transition hover:scale-105"
      }
    >
      <Heart className={on ? "fill-clay text-clay" : ""} width={big ? 18 : 16} height={big ? 18 : 16} />
      {big && <span>{on ? "Saved" : "Save"}</span>}
    </button>
  );
}

export function QuickAdd({ productId, sku, sizeLabel, loggedIn }: { productId: string; sku: string; sizeLabel: string | null; loggedIn: boolean }) {
  const [pending, start] = useTransition();
  const toLogin = useGuestRedirect();
  return (
    <button
      type="button"
      aria-label={`Add ${sizeLabel ?? ""} to bag`}
      disabled={pending}
      onClick={() => {
        if (!loggedIn) return toLogin();
        start(async () => {
          const r = await addToBag(productId, sku, 1);
          if (r.ok) toast.success(r.message, { description: sizeLabel ?? undefined });
          else toast.error(r.message);
        });
      }}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sage-soft text-sage-deep transition hover:bg-sage-deep hover:text-ivory"
    >
      {pending ? <Loader2 className="animate-spin" width={16} height={16} /> : <Plus width={16} height={16} />}
    </button>
  );
}

/** The product page's size picker + quantity + "Add to bag". */
export function AddToBag({ productId, variants, loggedIn }: { productId: string; variants: Variant[]; loggedIn: boolean }) {
  const first = variants.find((v) => v.isDefault && v.inStock) ?? variants.find((v) => v.inStock) ?? variants[0];
  const [sku, setSku] = useState(first?.sku);
  const [qty, setQty] = useState(1);
  const [pending, start] = useTransition();
  const toLogin = useGuestRedirect();
  const v = variants.find((x) => x.sku === sku) ?? first;
  const max = Math.min(20, v?.stock ?? 0);

  return (
    <div>
      <p className="field-label">Size</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Size">
        {variants.map((x) => (
          <button
            key={x.sku}
            type="button"
            role="radio"
            aria-checked={x.sku === sku}
            disabled={!x.inStock}
            onClick={() => { setSku(x.sku); setQty(1); }}
            className={`rounded-2xl border px-4 py-2.5 text-left text-sm transition ${
              x.sku === sku ? "border-sage-deep bg-sage-deep text-ivory" : "border-line bg-white hover:border-sage"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            <span className="block font-semibold">{x.label}</span>
            <span className={`block text-xs ${x.sku === sku ? "text-ivory/80" : "text-stone"}`}>
              {x.inStock ? kes(x.finalPrice) : "Sold out"}
            </span>
          </button>
        ))}
      </div>

      {v && (
        <p className="mt-3 text-xs text-stone">
          {v.stock === 0 ? "Sold out in this size" : v.stock <= 10 ? `Only ${v.stock} left in ${v.label}` : `In stock · ${v.label}`}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-full border border-line bg-white">
          <button type="button" aria-label="Less" className="grid h-11 w-11 place-items-center disabled:opacity-30"
            disabled={qty <= 1} onClick={() => setQty(qty - 1)}><Minus width={16} height={16} /></button>
          <span className="w-8 text-center font-semibold" aria-live="polite">{qty}</span>
          <button type="button" aria-label="More" className="grid h-11 w-11 place-items-center disabled:opacity-30"
            disabled={qty >= max} onClick={() => setQty(qty + 1)}><Plus width={16} height={16} /></button>
        </div>
        <button
          type="button"
          className="btn-primary h-11 flex-1 sm:flex-none sm:px-10"
          disabled={pending || !v?.inStock}
          onClick={() => {
            if (!loggedIn) return toLogin();
            if (!v) return;
            start(async () => {
              const r = await addToBag(productId, v.sku, qty);
              if (r.ok) toast.success(r.message, { description: `${qty} × ${v.label}` });
              else toast.error(r.message);
            });
          }}
        >
          {pending ? <Loader2 className="animate-spin" width={18} height={18} /> : <ShoppingBag width={18} height={18} />}
          {v?.inStock ? `Add to bag · ${kes((v?.finalPrice ?? 0) * qty)}` : "Sold out"}
        </button>
      </div>
    </div>
  );
}

/** Quantity and remove controls on one bag line. */
export function BagLineControls({ itemId, quantity, max }: { itemId: number; quantity: number; max: number }) {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) toast.error(r.message);
    });
  return (
    <div className="flex items-center gap-3">
      <div className={`flex items-center rounded-full border border-line bg-white ${pending ? "opacity-60" : ""}`}>
        <button type="button" aria-label="Less" className="grid h-8 w-8 place-items-center disabled:opacity-30"
          disabled={pending || quantity <= 1} onClick={() => run(() => setQuantity(itemId, quantity - 1))}><Minus width={14} height={14} /></button>
        <span className="w-6 text-center text-sm font-semibold">{quantity}</span>
        <button type="button" aria-label="More" className="grid h-8 w-8 place-items-center disabled:opacity-30"
          disabled={pending || quantity >= Math.min(20, max)} onClick={() => run(() => setQuantity(itemId, quantity + 1))}><Plus width={14} height={14} /></button>
      </div>
      <button type="button" aria-label="Remove" disabled={pending} onClick={() => run(() => removeLine(itemId))}
        className="grid h-8 w-8 place-items-center rounded-full text-stone hover:bg-clay-soft hover:text-[#8a3f2c]">
        <Trash2 width={15} height={15} />
      </button>
    </div>
  );
}

/** Logs one click for the AI when a page opens (product views, searches). Renders nothing. */
export function TrackView(props: Parameters<typeof track>[0]) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track({ ...props, page: window.location.pathname + window.location.search });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
