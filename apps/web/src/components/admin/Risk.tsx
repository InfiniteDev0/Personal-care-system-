import { AlertTriangle, CircleCheck, Eye } from "lucide-react";
import type { OfferStatus, RiskLevel } from "@/lib/types";

/**
 * Churn risk badge. Always the word + an icon + the chance, so it never relies on colour alone.
 * HIGH >= 65% chance of no order in the next 60 days, MEDIUM >= 35%, LOW below.
 */
const TONE: Record<RiskLevel, { cls: string; icon: React.ReactNode; text: string }> = {
  HIGH: { cls: "bg-rose-50 text-rose-800 ring-rose-200", icon: <AlertTriangle width={13} height={13} />, text: "High" },
  MEDIUM: { cls: "bg-amber-50 text-amber-800 ring-amber-200", icon: <Eye width={13} height={13} />, text: "Medium" },
  LOW: { cls: "bg-emerald-50 text-emerald-800 ring-emerald-200", icon: <CircleCheck width={13} height={13} />, text: "Low" },
};

export function RiskBadge({ level, probability }: { level: RiskLevel | null; probability?: number | null }) {
  if (!level) return <span className="text-xs text-stone" title="No paid orders yet, so the AI has nothing to judge">Not scored</span>;
  const t = TONE[level];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${t.cls}`}>
      {t.icon} {t.text}
      {probability != null && <span className="font-normal tabular-nums">· {Math.round(probability * 100)}%</span>}
    </span>
  );
}

export const OFFER_TONE: Record<OfferStatus, string> = {
  SENT: "bg-sage-soft text-sage-deep",
  REDEEMED: "bg-emerald-100 text-emerald-800",
  EXPIRED: "bg-stone-100 text-stone-600",
  CANCELLED: "bg-rose-50 text-rose-700",
};

export const OFFER_WORD: Record<OfferStatus, string> = {
  SENT: "Waiting",
  REDEEMED: "Used",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
};

export function pct(n: number | null | undefined, digits = 0) {
  return n == null ? "—" : `${(n * 100).toFixed(digits)}%`;
}
