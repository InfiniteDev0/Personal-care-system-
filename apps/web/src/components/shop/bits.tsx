import Link from "next/link";
import { Star } from "lucide-react";
import type { ReactNode } from "react";

/** Small shared pieces for the shop: stars, empty states, pager, section titles. */

export function Stars({ value, count, size = 14 }: { value: number; count?: number; size?: number }) {
  const full = Math.round(value);
  return (
    <span className="inline-flex items-center gap-1 text-xs text-stone" aria-label={`${value} out of 5 stars`}>
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} width={size} height={size} className={i <= full ? "fill-clay text-clay" : "text-line"} strokeWidth={1.5} />
        ))}
      </span>
      {count !== undefined && <span>({count})</span>}
    </span>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-sage-soft text-sage-deep">{icon}</div>}
      <h3 className="heading text-xl">{title}</h3>
      {text && <p className="mt-2 max-w-sm text-sm text-stone">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function SectionTitle({ eyebrow, title, link }: { eyebrow?: string; title: string; link?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="heading mt-1 text-2xl sm:text-3xl">{title}</h2>
      </div>
      {link && (
        <Link href={link.href} className="shrink-0 text-sm font-semibold text-sage-deep underline-offset-4 hover:underline">
          {link.label} →
        </Link>
      )}
    </div>
  );
}

/** Previous / next page links that keep the current filters. */
export function Pager({ page, totalPages, href }: { page: number; totalPages: number; href: (page: number) => string }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-10 flex items-center justify-center gap-3 text-sm" aria-label="Pages">
      {page > 0 ? <Link className="btn-ghost" href={href(page - 1)}>← Previous</Link> : <span className="btn-ghost opacity-40">← Previous</span>}
      <span className="text-stone">Page {page + 1} of {totalPages}</span>
      {page + 1 < totalPages ? <Link className="btn-ghost" href={href(page + 1)}>Next →</Link> : <span className="btn-ghost opacity-40">Next →</span>}
    </nav>
  );
}
