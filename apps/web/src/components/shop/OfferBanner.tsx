"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Copy, Gift, X } from "lucide-react";
import { toast } from "sonner";
import { dismissOffer } from "@/lib/actions/shop";
import { shortDate } from "@/lib/format";
import type { MyOffer } from "@/lib/types";

/** "A gift for you": a retention code the admin sent. Closing it hides the banner; the code still works at checkout. */
export function OfferBanner({ offer }: { offer: MyOffer }) {
  const [gone, setGone] = useState(false);
  const [, start] = useTransition();
  if (gone) return null;
  return (
    <div className="wrap pt-6">
      <div className="relative flex flex-col gap-3 rounded-2xl bg-clay-soft p-5 pr-12 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-[#8a3f2c]"><Gift width={18} height={18} /></span>
          <div>
            <p className="font-semibold">{offer.percentOff}% off your next order</p>
            <p className="text-sm text-ink/75">{offer.message ?? "A little thank-you from Dewlane."}{offer.expiresAt && ` Valid until ${shortDate(offer.expiresAt)}.`}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 font-mono text-sm font-semibold"
            onClick={() => navigator.clipboard?.writeText(offer.code).then(() => toast.success("Code copied"), () => {})}>
            {offer.code} <Copy width={14} height={14} />
          </button>
          <Link href="/bag" className="btn-primary">Use it</Link>
        </div>
        <button type="button" aria-label="Close" className="absolute top-3 right-3 rounded-full p-1.5 text-ink/60 hover:bg-white/70"
          onClick={() => { setGone(true); start(() => dismissOffer(offer.id)); }}>
          <X width={16} height={16} />
        </button>
      </div>
    </div>
  );
}
