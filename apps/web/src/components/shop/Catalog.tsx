import Link from "next/link";
import Form from "next/form";
import { SearchX, SlidersHorizontal } from "lucide-react";
import { tryApi } from "@/lib/api";
import { CONCERNS, FLAGS, HAIR_TYPES, label, SKIN_TYPES } from "@/lib/format";
import { getUser } from "@/lib/session";
import { savedIds } from "@/lib/shop-data";
import type { Category, Page, ProductSummary } from "@/lib/types";
import { ProductGrid } from "./ProductCard";
import { AutoSubmit } from "./AutoSubmit";
import { EmptyState, Pager } from "./bits";

const SORTS = [
  ["popular", "Most popular"],
  ["newest", "Newest"],
  ["rating", "Top rated"],
  ["price_asc", "Price: low to high"],
  ["price_desc", "Price: high to low"],
] as const;

/**
 * The catalogue page used by /shop, /shop/[department] and /search.
 * All filters live in the URL (?skinType=oily&concern=acne…), so a filtered page can be shared.
 */
export async function Catalog({ params, basePath, title, intro }: {
  params: Record<string, string>;
  basePath: string;
  title: string;
  intro?: string;
}) {
  const user = await getUser("shop");
  const category = params.category;
  const [categories, result, saved] = await Promise.all([
    tryApi<Category[]>("/store/categories", { as: "guest" }),
    tryApi<Page<ProductSummary>>("/store/products", {
      as: "guest",
      query: { ...params, sort: params.sort ?? (params.q ? "relevance" : "popular"), size: 12 },
    }),
    savedIds(),
  ]);
  const dept = categories?.find((c) => c.slug === category);
  const href = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams({ ...params, ...changes } as Record<string, string>);
    for (const [k, v] of [...next.entries()]) if (!v || v === "undefined") next.delete(k);
    if (basePath !== "/shop" && basePath !== "/search") next.delete("category");
    const s = next.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const activeCount = ["subCategory", "skinType", "hairType", "concern", "flag", "minPrice", "maxPrice"].filter((k) => params[k]).length;
  const showHair = !category || category === "haircare";
  const showSkin = category !== "haircare" && category !== "fragrance";

  return (
    <div className="wrap py-10">
      <header className="mb-8">
        <nav className="text-xs text-stone" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-ink">Home</Link> <span className="mx-1">/</span>
          <Link href="/shop" className="hover:text-ink">Shop</Link>
          {dept && <> <span className="mx-1">/</span> <span className="text-ink">{dept.name}</span></>}
        </nav>
        <h1 className="heading mt-3 text-4xl">{title}</h1>
        {intro && <p className="mt-2 max-w-xl text-stone">{intro}</p>}
        {dept && (
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={href({ subCategory: undefined, page: undefined })}
              className={`rounded-full px-4 py-1.5 text-sm ${!params.subCategory ? "bg-sage-deep text-ivory" : "bg-white hover:bg-mist"}`}>All {dept.name}</Link>
            {dept.subCategories.map((s) => (
              <Link key={s.slug} href={href({ subCategory: s.slug, page: undefined })}
                className={`rounded-full px-4 py-1.5 text-sm ${params.subCategory === s.slug ? "bg-sage-deep text-ivory" : "bg-white hover:bg-mist"}`}>
                {s.name}
              </Link>
            ))}
          </div>
        )}
      </header>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        {/* ---- Filters -------------------------------------------------------------- */}
        <details className="group lg:block" open>
          <summary className="btn-ghost mb-4 cursor-pointer list-none lg:hidden">
            <SlidersHorizontal width={16} height={16} /> Filters {activeCount > 0 && `(${activeCount})`}
          </summary>
          <Form action={basePath} className="space-y-6">
            <AutoSubmit />
            {params.q && <input type="hidden" name="q" value={params.q} />}
            {params.subCategory && <input type="hidden" name="subCategory" value={params.subCategory} />}
            {(basePath === "/shop" || basePath === "/search") && (
              <Group title="Department">
                <Pill name="category" value="" checked={!category} type="radio">All</Pill>
                {(categories ?? []).map((c) => (
                  <Pill key={c.slug} name="category" value={c.slug} checked={category === c.slug} type="radio">{c.name}</Pill>
                ))}
              </Group>
            )}
            {showSkin && (
              <Group title="Skin type">
                <Pill name="skinType" value="" checked={!params.skinType} type="radio">Any</Pill>
                {SKIN_TYPES.map((s) => <Pill key={s} name="skinType" value={s} checked={params.skinType === s} type="radio">{label(s)}</Pill>)}
              </Group>
            )}
            {showHair && (
              <Group title="Hair type">
                <Pill name="hairType" value="" checked={!params.hairType} type="radio">Any</Pill>
                {HAIR_TYPES.map((h) => <Pill key={h} name="hairType" value={h} checked={params.hairType === h} type="radio">{label(h)}</Pill>)}
              </Group>
            )}
            <Group title="Concern">
              <select name="concern" defaultValue={params.concern ?? ""} className="field">
                <option value="">Any concern</option>
                {CONCERNS.map((c) => <option key={c} value={c}>{label(c)}</option>)}
              </select>
            </Group>
            <Group title="Good to know">
              <Pill name="flag" value="" checked={!params.flag} type="radio">Any</Pill>
              {FLAGS.map((f) => <Pill key={f} name="flag" value={f} checked={params.flag === f} type="radio">{label(f)}</Pill>)}
            </Group>
            <Group title="Price (KES)">
              <div className="flex items-center gap-2">
                <input name="minPrice" type="number" min={0} step={100} placeholder="Min" defaultValue={params.minPrice} className="field" aria-label="Minimum price" />
                <span className="text-stone">–</span>
                <input name="maxPrice" type="number" min={0} step={100} placeholder="Max" defaultValue={params.maxPrice} className="field" aria-label="Maximum price" />
              </div>
            </Group>
            <Group title="Sort by">
              <select name="sort" defaultValue={params.sort ?? (params.q ? "relevance" : "popular")} className="field">
                {params.q && <option value="relevance">Best match</option>}
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Group>
            <div className="flex gap-2">
              <button className="btn-primary flex-1">Apply</button>
              {activeCount > 0 && <Link href={params.q ? `${basePath}?q=${encodeURIComponent(params.q)}` : basePath} className="btn-ghost">Clear</Link>}
            </div>
          </Form>
        </details>

        {/* ---- Results -------------------------------------------------------------- */}
        <section aria-live="polite">
          {!result ? (
            <EmptyState title="The shop is taking a breather" text="We couldn't reach the catalogue. Please try again in a moment." />
          ) : result.items.length === 0 ? (
            <EmptyState icon={<SearchX width={24} height={24} />} title="Nothing matches yet"
              text="Try removing a filter or searching for an ingredient like niacinamide or shea."
              action={<Link href={basePath} className="btn-soft">Clear filters</Link>} />
          ) : (
            <>
              <p className="mb-5 text-sm text-stone">{result.total} product{result.total === 1 ? "" : "s"}</p>
              <ProductGrid items={result.items} savedIds={saved} loggedIn={!!user} />
              <Pager page={result.page} totalPages={result.totalPages} href={(p) => href({ page: String(p) })} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="field-label">{title}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
}

function Pill({ name, value, checked, type, children }: { name: string; value: string; checked: boolean; type: "radio" | "checkbox"; children: React.ReactNode }) {
  return (
    <label className="pill relative">
      <input type={type} name={name} value={value} defaultChecked={checked} />
      <span>{children}</span>
    </label>
  );
}
