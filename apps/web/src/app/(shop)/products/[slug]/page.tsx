import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Droplets, Sparkles } from "lucide-react";
import { PhotoGallery } from "@/components/shop/PhotoGallery";
import { ProductCard } from "@/components/shop/ProductCard";
import { ReviewForm } from "@/components/shop/ReviewForm";
import { AddToBag, TrackView, WishlistButton } from "@/components/shop/ShopButtons";
import { SectionTitle, Stars } from "@/components/shop/bits";
import { ApiError, api, tryApi } from "@/lib/api";
import { DEPARTMENTS, kes, label, shortDate } from "@/lib/format";
import { getUser } from "@/lib/session";
import { savedIds } from "@/lib/shop-data";
import type { ProductDetail, ProductSummary, Review } from "@/lib/types";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** How many reviews show before "Show all" (popular products have 50+). */
const FIRST_REVIEWS = 6;

function ReviewCard({ r }: { r: Review }) {
  return (
    <article className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <Stars value={r.rating} />
        <span className="text-xs text-stone">{shortDate(r.createdAt)}</span>
      </div>
      {r.title && <h3 className="mt-2 font-semibold">{r.title}</h3>}
      {r.comment && <p className="mt-1 text-sm leading-relaxed text-ink/80">{r.comment}</p>}
      <p className="mt-3 text-xs text-stone">
        {r.userName}{r.skinType && ` · ${label(r.skinType)} skin`}{r.verifiedPurchase && " · Verified purchase"}
      </p>
    </article>
  );
}

async function load(slug: string) {
  try {
    return await api<ProductDetail>(`/store/products/${encodeURIComponent(slug)}`, { as: "guest" });
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await tryApi<ProductDetail>(`/store/products/${encodeURIComponent((await params).slug)}`, { as: "guest" });
  return p ? { title: p.name, description: p.tagline ?? p.description } : { title: "Product" };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  // Arrived from an AI row? (?ref=rec from "Recommended For You", ?ref=similar from "You may also like")
  const ref = sp.ref === "rec" ? "home" : sp.ref === "similar" ? "product" : null;
  const position = Number(Array.isArray(sp.pos) ? sp.pos[0] : sp.pos);
  const p = await load(slug);
  const user = await getUser("shop");
  const [reviews, similar, saved] = await Promise.all([
    tryApi<Review[]>(`/store/products/${p.id}/reviews`, { as: user ? "shop" : "guest" }), // shop: marks my own review
    tryApi<ProductSummary[]>(`/store/products/${p.id}/similar`, { as: "guest", query: { k: 4 } }),
    savedIds(),
  ]);
  const allReviews = reviews ?? [];
  const goodFor = [...p.skinTypes.map((s) => `${label(s)} skin`), ...p.hairTypes.map((h) => `${label(h)} hair`)];
  const lowest = Math.min(...p.variants.map((v) => v.finalPrice));

  return (
    <div className="wrap py-8">
      <TrackView type="VIEW" productId={p.id} category={p.category} />
      {ref && (
        <TrackView type="RECOMMENDATION_CLICK" productId={p.id} category={p.category} source={ref}
          personal={ref === "home"} position={Number.isInteger(position) ? position : undefined} />
      )}
      <nav className="mb-6 text-xs text-stone" aria-label="Breadcrumb">
        <Link href="/" className="hover:text-ink">Home</Link> <span className="mx-1">/</span>
        <Link href={`/shop/${p.category}`} className="hover:text-ink">{DEPARTMENTS[p.category]}</Link> <span className="mx-1">/</span>
        <Link href={`/shop/${p.category}?subCategory=${p.subCategory}`} className="hover:text-ink">{label(p.subCategory)}</Link>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <div className="relative aspect-[5/6] overflow-hidden rounded-[2rem]">
            <PhotoGallery images={p.images} category={p.category} subCategory={p.subCategory} name={p.name} />
            <div className="absolute top-4 left-4 flex gap-2">
              {p.isNew && <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-sage-deep">New</span>}
              {p.isBestSeller && <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#7a4a37]">Best seller</span>}
            </div>
          </div>
        </div>

        <div>
          <p className="eyebrow">{label(p.subCategory)}</p>
          <h1 className="heading mt-2 text-4xl leading-tight sm:text-5xl">{p.name}</h1>
          {p.tagline && <p className="mt-3 text-lg text-stone">{p.tagline}</p>}
          <div className="mt-3 flex items-center gap-3">
            {p.reviewCount > 0 ? (
              <a href="#reviews"><Stars value={p.rating} count={p.reviewCount} /></a>
            ) : (
              <span className="text-xs text-stone">No reviews yet</span>
            )}
          </div>
          <p className="mt-5 text-2xl font-semibold">
            {p.variants.length > 1 && <span className="text-base font-normal text-stone">From </span>}
            {kes(lowest)}
            {p.discountPercent > 0 && <span className="ml-2 rounded-full bg-clay px-2 py-0.5 align-middle text-xs text-white">−{p.discountPercent}%</span>}
          </p>

          <div className="mt-6">
            {p.status === "LIVE" ? (
              <AddToBag productId={p.id} variants={p.variants} loggedIn={!!user} />
            ) : (
              <p className="card p-4 text-sm text-stone">This product is sold out right now. Save it and we&apos;ll keep it in your wishlist.</p>
            )}
          </div>
          <div className="mt-3"><WishlistButton productId={p.id} saved={saved.has(p.id)} loggedIn={!!user} big /></div>

          {goodFor.length > 0 && (
            <div className="mt-8 rounded-2xl bg-sage-soft p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-sage-deep"><Droplets width={16} height={16} /> Good for</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {goodFor.map((g) => <span key={g} className="rounded-full bg-white px-3 py-1 text-xs">{g}</span>)}
              </div>
              {p.concerns.length > 0 && (
                <>
                  <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-sage-deep"><Sparkles width={16} height={16} /> Targets</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {p.concerns.map((c) => <Link key={c} href={`/shop?concern=${c}`} className="rounded-full bg-white px-3 py-1 text-xs hover:bg-mist">{label(c)}</Link>)}
                  </div>
                </>
              )}
            </div>
          )}
          {p.flags.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone">
              {p.flags.map((f) => <li key={f} className="flex items-center gap-1.5"><Check width={15} height={15} className="text-sage" />{label(f)}</li>)}
            </ul>
          )}

          <div className="mt-8 divide-y divide-line border-y border-line">
            <Section title="About this product" open><p className="leading-relaxed">{p.description}</p></Section>
            {p.keyIngredients.length > 0 && (
              <Section title="Key ingredients">
                <ul className="grid gap-2 sm:grid-cols-2">
                  {p.keyIngredients.map((i) => <li key={i} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-sage" />{i}</li>)}
                </ul>
              </Section>
            )}
            {p.howToUse && <Section title="How to use"><p className="leading-relaxed">{p.howToUse}</p></Section>}
            {Object.keys(p.attributes).length > 0 && (
              <Section title="Details">
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                  {Object.entries(p.attributes).map(([k, v]) => (
                    <div key={k} className="contents"><dt className="text-stone">{k}</dt><dd>{v}</dd></div>
                  ))}
                  <dt className="text-stone">Sizes</dt><dd>{p.variants.map((v) => v.label).join(", ")}</dd>
                </dl>
              </Section>
            )}
          </div>
        </div>
      </div>

      {/* ---- Reviews -------------------------------------------------------------------- */}
      <section id="reviews" className="mt-20 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <p className="eyebrow">Reviews</p>
          <h2 className="heading mt-1 text-3xl">What people say</h2>
          {p.reviewCount > 0 && <div className="mt-3 flex items-center gap-3"><span className="heading text-4xl">{p.rating.toFixed(1)}</span><Stars value={p.rating} count={p.reviewCount} /></div>}
          {allReviews.length > 1 && (
            <ul className="mt-5 max-w-xs space-y-1.5" aria-label="How the stars are spread">
              {[5, 4, 3, 2, 1].map((star) => {
                const n = allReviews.filter((r) => r.rating === star).length;
                return (
                  <li key={star} className="flex items-center gap-3 text-xs text-stone">
                    <span className="w-6 shrink-0">{star}★</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line/70">
                      <span className="block h-full rounded-full bg-clay" style={{ width: `${(100 * n) / allReviews.length}%` }} />
                    </span>
                    <span className="w-6 shrink-0 text-right tabular-nums">{n}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-6">
            {user && allReviews.some((r) => r.mine) ? (
              <p className="card p-5 text-sm text-stone">Thank you, {user.name.split(" ")[0]}! You&apos;ve reviewed this product.</p>
            ) : user ? <ReviewForm productId={p.id} /> : (
              <p className="text-sm text-stone"><Link href={`/login?next=/products/${p.slug}`} className="font-semibold text-sage-deep underline">Sign in</Link> to write a review.</p>
            )}
          </div>
        </div>
        <div className="space-y-4">
          {allReviews.length === 0 && <p className="card p-6 text-sm text-stone">Be the first to review {p.name}.</p>}
          {allReviews.slice(0, FIRST_REVIEWS).map((r) => <ReviewCard key={r.id} r={r} />)}
          {allReviews.length > FIRST_REVIEWS && (
            // The rest stay folded away until asked for (no JavaScript needed)
            <details className="group">
              <summary className="btn-ghost w-full cursor-pointer list-none justify-center group-open:hidden">
                Show all {allReviews.length} reviews
              </summary>
              <div className="space-y-4">
                {allReviews.slice(FIRST_REVIEWS).map((r) => <ReviewCard key={r.id} r={r} />)}
              </div>
            </details>
          )}
        </div>
      </section>

      {similar && similar.length > 0 && (
        <section className="mt-20">
          <SectionTitle eyebrow="Pairs well with" title="You may also like" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-4">
            {similar.map((s, i) => <ProductCard key={s.id} p={s} saved={saved.has(s.id)} loggedIn={!!user} from={`ref=similar&pos=${i + 1}`} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function Section({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="group py-4" open={open}>
      <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
        {title}
        <span className="text-xl text-stone transition group-open:rotate-45">+</span>
      </summary>
      <div className="pt-3 text-sm text-ink/80">{children}</div>
    </details>
  );
}
