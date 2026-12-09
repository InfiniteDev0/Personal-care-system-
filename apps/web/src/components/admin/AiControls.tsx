"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Gift, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { cancelOffer, rescoreChurn, saveAutoWinback, sendOffers, startTraining, trainingStatus } from "@/lib/actions/admin";
import { kes, shortDate } from "@/lib/format";
import type { AutoWinback, ChurnRow } from "@/lib/types";
import { RiskBadge } from "./Risk";

/** The admin's AI buttons: rescore, retrain, pick at-risk customers and send them a code, cancel a code, auto win-back. */

export function RescoreButton({ label = "Rescore now" }: { label?: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className="btn-soft" disabled={pending}
      onClick={() => start(async () => {
        const r = await rescoreChurn();
        (r.ok ? toast.success : toast.error)(r.message);
      })}>
      {pending ? <Loader2 className="animate-spin" width={15} height={15} /> : <RefreshCw width={15} height={15} />}
      {pending ? "Scoring every customer…" : label}
    </button>
  );
}

/**
 * "Retrain models": the AI server retrains both models in the background (about 15 s) while the
 * old ones keep answering. We ask how it's going every 3 s and reload the page when it's ready.
 */
export function RetrainButton({ disabled }: { disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const poll = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(poll.current), []);

  const follow = async () => {
    const s = await trainingStatus();
    if (s.state === "training") {
      poll.current = setTimeout(follow, 3000);
      return;
    }
    setBusy(false);
    if (s.state === "ready") toast.success(`Retrained in ${s.seconds ?? "?"} s. The scores below are the new models'.`);
    else toast.error(s.error ?? "Retraining failed.");
  };

  return (
    <button type="button" className="btn-soft" disabled={disabled || busy}
      onClick={async () => {
        if (!confirm("Retrain both models on today's data? The shop keeps using the current ones until it's done.")) return;
        setBusy(true);
        const s = await startTraining();
        if (s.state === "failed") {
          setBusy(false);
          toast.error(s.error ?? "Couldn't start retraining.");
        } else {
          poll.current = setTimeout(follow, 3000);
        }
      }}>
      {busy ? <Loader2 className="animate-spin" width={15} height={15} /> : <Sparkles width={15} height={15} />}
      {busy ? "Retraining…" : "Retrain models"}
    </button>
  );
}

/** Auto win-back: switch it on and choose the code it sends to customers who just became high risk. */
export function AutoWinbackForm({ settings }: { settings: AutoWinback }) {
  const [state, action, pending] = useActionState(saveAutoWinback, undefined);
  useEffect(() => {
    if (state) (state.ok ? toast.success : toast.error)(state.message);
  }, [state]);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 text-sm">
      <label className="flex h-10 items-center gap-2 rounded-full bg-[#f6f4ef] px-4">
        <input type="checkbox" name="enabled" defaultChecked={settings.enabled} className="size-4 accent-[#2f4a3a]" /> Send automatically
      </label>
      <div>
        <label htmlFor="autoPercent" className="field-label">Discount</label>
        <select id="autoPercent" name="percentOff" defaultValue={settings.percentOff} className="field">
          {[10, 15, 20, 25, 30].map((p) => <option key={p} value={p}>{p}% off</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="autoDays" className="field-label">Valid for</label>
        <select id="autoDays" name="validDays" defaultValue={settings.validDays} className="field">
          {[7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}
        </select>
      </div>
      <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}

export function CancelOfferButton({ id, code }: { id: number; code: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-label={`Cancel ${code}`}
      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-stone hover:bg-rose-50 hover:text-rose-700"
      onClick={() => {
        if (!confirm(`Cancel ${code}? The customer can no longer use it.`)) return;
        start(async () => {
          const r = await cancelOffer(id);
          (r.ok ? toast.success : toast.error)(r.message);
        });
      }}>
      {pending ? <Loader2 className="animate-spin" width={12} height={12} /> : <X width={12} height={12} />} Cancel
    </button>
  );
}

/** Percent, how long, and an optional message. Shared by the churn list and a customer's page. */
function OfferFields({ compact }: { compact?: boolean }) {
  return (
    <div className={`grid gap-3 ${compact ? "" : "sm:grid-cols-[auto_auto_1fr]"}`}>
      <div>
        <label htmlFor="percentOff" className="field-label">Discount</label>
        <select id="percentOff" name="percentOff" defaultValue="15" className="field">
          {[10, 15, 20, 25, 30].map((p) => <option key={p} value={p}>{p}% off</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="validDays" className="field-label">Valid for</label>
        <select id="validDays" name="validDays" defaultValue="14" className="field">
          {[7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="message" className="field-label">Message (optional)</label>
        <input id="message" name="message" maxLength={255} className="field" placeholder="We miss you! Here's a little something." />
      </div>
    </div>
  );
}

function useResultToast(state: Awaited<ReturnType<typeof sendOffers>>) {
  useEffect(() => {
    if (state) (state.ok ? toast.success : toast.error)(state.message);
  }, [state]);
}

/**
 * The churn list with a tick box per customer. Ticked customers + the offer fields go to
 * sendOffers() in one form; Java skips anyone who already has a code waiting.
 */
export function ChurnTable({ rows }: { rows: ChurnRow[] }) {
  const [state, action, pending] = useActionState(sendOffers, undefined);
  const [ticked, setPicked] = useState<Set<number>>(new Set());
  useResultToast(state);

  // Only customers without a waiting code can be picked. After sending, the page refreshes, those
  // customers now have a code, so their ticks drop out here by themselves.
  const free = rows.filter((r) => !r.activeOfferCode).map((r) => r.userId);
  const picked = new Set(free.filter((id) => ticked.has(id)));
  const allPicked = free.length > 0 && free.every((id) => picked.has(id));
  const toggle = (id: number) => setPicked((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return (
    <form action={action}>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs text-stone uppercase">
            <tr>
              <th className="w-10 p-4">
                <input type="checkbox" aria-label="Tick everyone on this page without a code" checked={allPicked} disabled={free.length === 0}
                  onChange={() => setPicked(allPicked ? new Set() : new Set(free))} className="h-4 w-4 accent-[#2f5d46]" />
              </th>
              <th className="p-4 font-semibold">Customer</th>
              <th className="p-4 font-semibold">Risk</th>
              <th className="p-4 font-semibold">Why the AI thinks so</th>
              <th className="p-4 font-semibold">Orders</th>
              <th className="p-4 font-semibold">Last order</th>
              <th className="p-4 font-semibold">Offer</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.userId} className={picked.has(r.userId) ? "bg-sage-soft/40" : "hover:bg-[#faf8f4]"}>
                <td className="p-4 align-top">
                  <input type="checkbox" name="userId" value={r.userId} checked={picked.has(r.userId)} onChange={() => toggle(r.userId)}
                    disabled={!!r.activeOfferCode} aria-label={`Pick ${r.name}`} className="h-4 w-4 accent-[#2f5d46]" />
                </td>
                <td className="p-4 align-top">
                  <Link href={`/admin/customers/${r.userId}`} className="font-medium hover:text-sage-deep">{r.name}</Link>
                  <br /><span className="text-xs text-stone">{r.email}{r.city ? ` · ${r.city}` : ""}</span>
                </td>
                <td className="p-4 align-top"><RiskBadge level={r.riskLevel} probability={r.probability} /></td>
                <td className="p-4 align-top">
                  <ul className="space-y-0.5 text-xs text-stone">
                    {r.reasons.map((why) => <li key={why}>{why}</li>)}
                  </ul>
                </td>
                <td className="p-4 align-top tabular-nums">{r.orders}<br /><span className="text-xs text-stone">{kes(r.totalSpent)}</span></td>
                <td className="p-4 align-top text-stone">{shortDate(r.lastOrderAt)}</td>
                <td className="p-4 align-top">
                  {r.activeOfferCode
                    ? <span className="rounded-full bg-sage-soft px-2.5 py-0.5 font-mono text-xs whitespace-nowrap text-sage-deep" title={`${r.activeOfferPercent}% off, waiting to be used`}>{r.activeOfferCode}</span>
                    : <span className="text-xs text-stone">—</span>}
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-stone">No customers match.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="sticky bottom-4 z-10 mt-4">
        <div className={`card flex flex-col gap-4 p-5 shadow-lg lg:flex-row lg:items-end ${picked.size ? "ring-2 ring-sage-deep" : ""}`}>
          <div className="flex-1"><OfferFields /></div>
          <button className="btn-primary h-11 shrink-0" disabled={pending || picked.size === 0}>
            {pending ? <Loader2 className="animate-spin" width={15} height={15} /> : <Gift width={15} height={15} />}
            {picked.size === 0 ? "Tick customers to send a code" : `Send code to ${picked.size} customer${picked.size === 1 ? "" : "s"}`}
          </button>
        </div>
        {state?.codes && state.codes.length > 0 && (
          <p className="mt-2 text-xs text-stone">
            Sent: {state.codes.map((c) => `${c.name} (${c.code})`).join(", ")}
          </p>
        )}
      </div>
    </form>
  );
}

/** One customer's "send a code" box (their admin page). */
export function SendOfferToOne({ userId, waitingCode }: { userId: number; waitingCode?: string | null }) {
  const [state, action, pending] = useActionState(sendOffers, undefined);
  useResultToast(state);
  if (waitingCode) {
    return <p className="text-sm text-stone">A code is already waiting for this customer: <span className="font-mono text-sage-deep">{waitingCode}</span>. Cancel it below to send a different one.</p>;
  }
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="userId" value={userId} />
      <OfferFields compact />
      <button className="btn-primary" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" width={15} height={15} /> : <Gift width={15} height={15} />} Send a retention code
      </button>
    </form>
  );
}
