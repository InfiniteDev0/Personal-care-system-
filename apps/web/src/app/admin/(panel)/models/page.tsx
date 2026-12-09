import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import { RescoreButton, RetrainButton } from "@/components/admin/AiControls";
import { MeterBars } from "@/components/admin/Charts";
import { PageHead } from "@/components/admin/PageHead";
import { pct } from "@/components/admin/Risk";
import { api } from "@/lib/api";
import { CHART, CHART_2 } from "@/lib/chart-colors";
import { dateTime, kes, label } from "@/lib/format";
import type { ModelHealth, ModelMetrics, Scores } from "@/lib/types";

export const metadata: Metadata = { title: "Model health" };

const CHURN_NAMES: Record<string, string> = {
  baseline_recency_rule: "Simple rule (no order for N days)",
  logistic_regression: "Logistic Regression",
  random_forest: "Random Forest",
};

const REC_NAMES: Record<string, string> = {
  random: "Random guess",
  popularity: "Most popular",
  collaborative: "Customers like you",
  content: "Similar products",
  profile: "Skin & hair profile",
  hybrid: "Hybrid (all four blended)",
};

/** What each score means, in one line (shown under the number). */
const MEANING: Record<string, string> = {
  accuracy: "Share of customers it labelled right",
  precision: "When it says “will leave”, how often it’s right",
  recall: "Share of real leavers it caught",
  f1: "Balance of precision and recall",
  roc_auc: "Ranks a leaver above a stayer (0.5 = coin flip)",
  pr_auc: "How clean the top of the risk list is",
  brier: "Gap between the risk % and what happened (lower is better)",
  precision_at_5: "Of the top 5 picks, share they really bought",
  precision_at_10: "Of the top 10 picks, share they really bought",
  recall_at_10: "Share of their next buys found in the top 10",
  hit_rate_at_10: "Customers with at least one real buy in the top 10",
  ndcg_at_10: "Real buys near the top count more (1 = all at the top)",
  coverage: "Share of the shelf that turns up in someone's top 10",
};

/** Scores read as plain numbers; the rest are shares shown as percentages. */
const DECIMAL = new Set(["roc_auc", "pr_auc", "brier", "ndcg_at_10"]);
const show = (k: string, v: number | undefined) => (v == null ? "—" : DECIMAL.has(k) ? v.toFixed(k === "brier" ? 3 : 2) : pct(v));

export default async function ModelHealthPage() {
  const h = await api<ModelHealth>("/admin/models", { as: "admin" });
  const m = h.metrics?.churn?.results && h.metrics.recommender?.results ? h.metrics : null;   // full scorecards, or show the saved ones
  return (
    <>
      <PageHead title="Model health" sub="How good the two AI models are, and whether the AI server is answering."
        actions={<div className="flex flex-wrap gap-2"><RetrainButton disabled={!h.server.modelsLoaded} /><RescoreButton /></div>} />
      <ServerCard h={h} />
      {m ? <><ChurnSection m={m.churn} /><RecommenderSection m={m.recommender} /></> : <SavedScores h={h} />}
      <History h={h} />
      <OffersSection h={h} />
    </>
  );
}

function ServerCard({ h }: { h: ModelHealth }) {
  const s = h.server;
  const ok = s.reachable && s.modelsLoaded;
  return (
    <section className={`card flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between ${ok ? "" : "ring-2 ring-amber-300"}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full ${ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
          {ok ? <CircleCheck width={18} height={18} /> : <CircleAlert width={18} height={18} />}
        </span>
        <div className="text-sm">
          <p className="font-semibold">{ok ? "AI server online" : s.reachable ? "AI server online, models not loaded" : "AI server offline"}</p>
          {ok ? (
            <p className="text-stone">{s.churnModel} + {s.recommenderModel} · data up to {dateTime(s.dataAsOf)} · {s.customersScored} customers scored</p>
          ) : (
            <p className="text-stone">{s.problem ?? "No answer."} The shop is safe: it shows best sellers and simple “similar” items until the AI is back.</p>
          )}
        </div>
      </div>
      <p className="text-xs text-stone sm:text-right">
        Latest churn run: {h.churn.scoredAt ? dateTime(h.churn.scoredAt) : "never"}
        <br /><Link href="/admin/churn" className="font-semibold text-sage-deep">{h.churn.high} high · {h.churn.medium} medium · {h.churn.low} low →</Link>
      </p>
    </section>
  );
}

function Tiles({ scores, keys }: { scores: Scores; keys: string[] }) {
  return (
    <div className={`grid grid-cols-2 gap-3 md:grid-cols-3 ${keys.length > 6 ? "xl:grid-cols-4" : ""}`}>
      {keys.map((k) => (
        <div key={k} className="rounded-2xl bg-[#f6f4ef] p-4">
          <p className="text-xs text-stone">{metricName(k)}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{show(k, scores[k])}</p>
          <p className="mt-1 text-[11px] leading-snug text-stone">{MEANING[k]}</p>
        </div>
      ))}
    </div>
  );
}

function ChurnSection({ m }: { m: ModelMetrics["churn"] }) {
  const chosen = m.results[m.model];
  const order = ["baseline_recency_rule", "logistic_regression", "random_forest"].filter((k) => m.results[k]);
  const c = chosen?.confusion_test;
  const top = m.importance.slice(0, 8);
  const most = Math.max(...top.map((f) => f.importance), 0.0001);
  return (
    <section className="card mt-6 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="heading text-2xl">Churn model</h2>
        <p className="text-xs text-stone">{m.version} · trained {dateTime(m.trained_at)} · {m.customers} customers, {pct(m.churn_rate)} churned · tested on {m.test_customers} it never saw</p>
      </div>
      <p className="mt-1 mb-4 text-sm text-stone">Winner: <b className="text-ink">{CHURN_NAMES[m.model] ?? label(m.model)}</b>. Scores on the hidden test customers:</p>
      {chosen && <Tiles scores={chosen.test} keys={["accuracy", "precision", "recall", "f1", "roc_auc", "pr_auc", "brier"]} />}

      <h3 className="mt-8 mb-2 font-semibold">The contest</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-line text-left text-xs text-stone uppercase">
            <tr><th className="py-2 pr-4 font-semibold">Model</th>{["Accuracy", "Precision", "Recall", "F1", "ROC-AUC", "Cross-checked ROC-AUC"].map((t) => <th key={t} className="py-2 pr-4 font-semibold">{t}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            {order.map((k) => {
              const r = m.results[k];
              return (
                <tr key={k} className={k === m.model ? "font-semibold" : ""}>
                  <td className="py-2 pr-4 font-sans">{CHURN_NAMES[k] ?? label(k)}{k === m.model && " ✓"}</td>
                  <td className="py-2 pr-4">{pct(r.test.accuracy)}</td>
                  <td className="py-2 pr-4">{pct(r.test.precision)}</td>
                  <td className="py-2 pr-4">{pct(r.test.recall)}</td>
                  <td className="py-2 pr-4">{pct(r.test.f1)}</td>
                  <td className="py-2 pr-4">{r.test.roc_auc?.toFixed(3)}</td>
                  <td className="py-2 pr-4">{r.cv_mean ? `${r.cv_mean.roc_auc.toFixed(3)} ± ${r.cv_std?.roc_auc.toFixed(3)}` : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-stone">
        {m.results.baseline_recency_rule?.description && <>The rule: {m.results.baseline_recency_rule.description}. </>}
        The winner is picked by the cross-checked score (5 rounds on the training customers), not the single test.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="font-semibold">Did “high risk” really mean high?</h3>
          <p className="mb-4 text-xs text-stone">Share of customers at each level who really placed no order in the next {m.window_days} days.</p>
          <MeterBars title="Real churn rate by risk level" data={(["HIGH", "MEDIUM", "LOW"] as const).map((k) => ({
            label: `${label(k)} risk`, value: m.risk_level_churn_rate[k] ?? 0, display: pct(m.risk_level_churn_rate[k]),
            tip: k === "HIGH" ? `chance ≥ ${pct(m.risk_thresholds.HIGH)}` : k === "MEDIUM" ? `chance ${pct(m.risk_thresholds.MEDIUM)}–${pct(m.risk_thresholds.HIGH)}` : `chance < ${pct(m.risk_thresholds.MEDIUM)}`,
          }))} />
          {c && (
            <>
              <h3 className="mt-8 font-semibold">Test customers, sorted by the model</h3>
              <table className="mt-3 w-full max-w-sm text-center text-sm">
                <thead><tr className="text-xs text-stone"><th /><th className="pb-1 font-normal">Really left</th><th className="pb-1 font-normal">Really stayed</th></tr></thead>
                <tbody className="tabular-nums">
                  <tr><th className="pr-3 text-left text-xs font-normal text-stone">Said “will leave”</th>
                    <td className="rounded-tl-xl bg-emerald-50 p-3"><b>{c.true_positive}</b><br /><span className="text-xs text-stone">caught</span></td>
                    <td className="rounded-tr-xl bg-[#f6f4ef] p-3"><b>{c.false_positive}</b><br /><span className="text-xs text-stone">false alarm</span></td></tr>
                  <tr><th className="pr-3 text-left text-xs font-normal text-stone">Said “will stay”</th>
                    <td className="rounded-bl-xl bg-[#f6f4ef] p-3"><b>{c.false_negative}</b><br /><span className="text-xs text-stone">missed</span></td>
                    <td className="rounded-br-xl bg-emerald-50 p-3"><b>{c.true_negative}</b><br /><span className="text-xs text-stone">correct</span></td></tr>
                </tbody>
              </table>
            </>
          )}
        </div>
        <div>
          <h3 className="font-semibold">What the model looks at most</h3>
          <p className="mb-4 text-xs text-stone">Each signal&apos;s share of the model&apos;s total weight (top 8).</p>
          <MeterBars title="Strongest churn signals" max={most}
            groups={[{ name: "More of it raises risk", color: CHART_2 }, { name: "More of it lowers risk", color: CHART }]}
            data={top.map((f) => ({
              label: f.label, value: f.importance, display: pct(f.importance, 1),
              group: f.direction === "raises risk" ? "More of it raises risk" : f.direction === "lowers risk" ? "More of it lowers risk" : undefined,
            }))} />
        </div>
      </div>
    </section>
  );
}

function RecommenderSection({ m }: { m: ModelMetrics["recommender"] }) {
  const methods = ["random", "popularity", "collaborative", "content", "profile", "hybrid"].filter((k) => m.results[k]);
  const best = m.results[m.model] ?? m.results.hybrid;
  return (
    <section className="card mt-6 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="heading text-2xl">Recommender</h2>
        <p className="text-xs text-stone">{m.version} · trained {dateTime(m.trained_at)} · {m.products} products · tested on the last {m.holdout_days} days ({m.test_customers} customers)</p>
      </div>
      <p className="mt-1 mb-4 text-sm text-stone">
        It learns from everything before {m.split}, then checks its picks against what customers really bought after.
      </p>
      {best && <Tiles scores={best} keys={["precision_at_5", "precision_at_10", "recall_at_10", "hit_rate_at_10", "ndcg_at_10", "coverage"]} />}

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <div>
          <h3 className="font-semibold">Precision@5 by method</h3>
          <p className="mb-4 text-xs text-stone">Of each method&apos;s top 5 picks, the share customers really bought.</p>
          <MeterBars title="Precision at 5 by recommendation method" max={Math.max(...methods.map((k) => m.results[k].precision_at_5), 0.01)}
            data={methods.map((k) => ({
              label: REC_NAMES[k] ?? label(k), value: m.results[k].precision_at_5, display: pct(m.results[k].precision_at_5, 1),
              strong: k === m.model, tip: `hit rate@10 ${pct(m.results[k].hit_rate_at_10)}`,
            }))} />
        </div>
        <div>
          <h3 className="font-semibold">The blend</h3>
          <p className="mb-3 text-xs text-stone">Chosen on a practice month before the real test, so the test stays fair.</p>
          <ul className="flex flex-wrap gap-2 text-sm">
            {Object.entries(m.blend).map(([k, w]) => (
              <li key={k} className="rounded-full bg-sage-soft px-3 py-1 text-sage-deep">{REC_NAMES[k] ?? label(k)} <b>{Math.round(w * 100)}%</b></li>
            ))}
          </ul>
          <h3 className="mt-8 font-semibold">Brand-new customers ({m.cold_start_customers})</h3>
          <p className="mb-3 text-xs text-stone">Fewer than 3 clicks or buys: the picks lean on the skin &amp; hair profile from sign-up.</p>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-stone"><tr><th className="pb-1 font-normal">Method</th><th className="pb-1 font-normal">Precision@5</th><th className="pb-1 font-normal">Hit rate@10</th></tr></thead>
            <tbody className="divide-y divide-line tabular-nums">
              {Object.entries(m.cold_start_results).map(([k, r]) => (
                <tr key={k}><td className="py-1.5 font-sans">{REC_NAMES[k] ?? label(k)}</td><td>{pct(r.precision_at_5, 1)}</td><td>{pct(r.hit_rate_at_10)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <details className="mt-6 text-sm">
        <summary className="cursor-pointer text-stone">All scores by method</summary>
        <table className="mt-3 w-full">
          <thead className="text-left text-xs text-stone uppercase"><tr><th className="py-1 font-semibold">Method</th>{["precision_at_5", "precision_at_10", "recall_at_10", "hit_rate_at_10"].map((k) => <th key={k} className="py-1 font-semibold">{metricName(k)}</th>)}</tr></thead>
          <tbody className="divide-y divide-line tabular-nums">
            {methods.map((k) => (
              <tr key={k} className={k === m.model ? "font-semibold" : ""}>
                <td className="py-1.5 font-sans">{REC_NAMES[k] ?? label(k)}</td>
                {["precision_at_5", "precision_at_10", "recall_at_10", "hit_rate_at_10"].map((s) => <td key={s}>{pct(m.results[k][s], 1)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

/** When the AI server is off: the last scores `pnpm ml:train` saved in MySQL. */
function SavedScores({ h }: { h: ModelHealth }) {
  return (
    <section className="card mt-6 p-6">
      <h2 className="heading text-2xl">Saved scores</h2>
      <p className="mt-1 text-sm text-stone">The AI server is off, so here are the last scores saved by <code>pnpm ml:train</code>.</p>
      {h.saved.length === 0 ? <p className="mt-4 text-sm text-stone">None yet: run <code>pnpm ml:train</code>.</p> : (
        <table className="mt-4 w-full max-w-xl text-sm">
          <thead className="text-left text-xs text-stone uppercase"><tr><th className="py-1 font-semibold">Model</th><th className="py-1 font-semibold">Score</th><th className="py-1 font-semibold">Value</th><th className="py-1 font-semibold">Recorded</th></tr></thead>
          <tbody className="divide-y divide-line">
            {h.saved.map((s) => (
              <tr key={s.model + s.metric}>
                <td className="py-1.5">{label(s.model)} <span className="text-xs text-stone">{s.version}</span></td>
                <td>{metricName(s.metric)}</td>
                <td className="tabular-nums">{DECIMAL.has(s.metric) ? Number(s.value).toFixed(3) : pct(Number(s.value), 1)}</td>
                <td className="text-stone">{dateTime(s.recordedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

/** One row per training run (pnpm ml:train or Retrain models), so a retrain that made things worse shows. */
function History({ h }: { h: ModelHealth }) {
  if (h.history.length === 0) return null;
  const cols: [string, "churn" | "recommender", string][] = [
    ["roc_auc", "churn", "ROC-AUC"], ["pr_auc", "churn", "PR-AUC"], ["brier", "churn", "Brier"],
    ["precision_at_5", "recommender", "Precision@5"], ["ndcg_at_10", "recommender", "NDCG@10"],
  ];
  return (
    <section className="card mt-6 p-6">
      <h2 className="heading text-2xl">Training history</h2>
      <p className="mt-1 text-sm text-stone">Every retrain is marked on customers it didn&apos;t learn from. A dash means that score didn&apos;t exist yet.</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="text-left text-xs text-stone uppercase">
            <tr><th className="py-1 font-semibold">Trained</th>{cols.map(([, , name]) => <th key={name} className="py-1 text-right font-semibold">{name}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-line">
            {h.history.map((r) => (
              <tr key={r.at}>
                <td className="py-1.5">{dateTime(r.at)} <span className="text-xs text-stone">{r.churnVersion}</span></td>
                {cols.map(([k, model, name]) => <td key={name} className="text-right tabular-nums">{show(k, r[model][k] == null ? undefined : Number(r[model][k]))}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function OffersSection({ h }: { h: ModelHealth }) {
  const o = h.offers;
  const tiles: [string, string, string][] = [
    ["Codes sent", String(o.sent), `${o.waiting} still waiting`],
    ["Used", String(o.redeemed), o.redemptionRate == null ? "No codes finished yet" : `${pct(o.redemptionRate)} of finished codes`],
    ["Expired unused", String(o.expired), `${o.cancelled} cancelled`],
    ["Sales with a code", kes(o.revenueWithOffer), `${o.ordersWithOffer} orders`],
  ];
  return (
    <section className="card mt-6 p-6">
      <h2 className="heading text-2xl">Did the retention codes work?</h2>
      <p className="mt-1 mb-4 text-sm text-stone">Codes sent from <Link href="/admin/churn" className="font-semibold text-sage-deep">Churn risk</Link>, and what customers did with them.</p>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {tiles.map(([t, v, n]) => (
          <div key={t} className="rounded-2xl bg-[#f6f4ef] p-4">
            <p className="text-xs text-stone">{t}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{v}</p>
            <p className="mt-1 text-[11px] text-stone">{n}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function metricName(k: string) {
  const names: Record<string, string> = {
    accuracy: "Accuracy", precision: "Precision", recall: "Recall", f1: "F1", roc_auc: "ROC-AUC",
    precision_at_5: "Precision@5", precision_at_10: "Precision@10", recall_at_10: "Recall@10", hit_rate_at_10: "Hit rate@10",
    pr_auc: "PR-AUC", brier: "Brier score", ndcg_at_10: "NDCG@10", coverage: "Shelf coverage",
  };
  return names[k] ?? label(k);
}
