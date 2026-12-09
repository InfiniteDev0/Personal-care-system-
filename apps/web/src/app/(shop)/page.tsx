import Image from "next/image";
import Link from "next/link";
import { Leaf, Rabbit, Smartphone, Truck } from "lucide-react";
import { ProductCard, ProductGrid } from "@/components/shop/ProductCard";
import { OfferBanner } from "@/components/shop/OfferBanner";
import { TrackView } from "@/components/shop/ShopButtons";
import { SectionTitle } from "@/components/shop/bits";
import { tryApi } from "@/lib/api";
import { label, SKIN_TYPES } from "@/lib/format";
import { getUser } from "@/lib/session";
import { savedIds } from "@/lib/shop-data";
import type { Category, MyOffer, Page, ProductSummary, Recommendations } from "@/lib/types";

// Hero collage (files in public/hero): two columns, the left one dropped a little for a staggered look.
// `focus` keeps the product in frame when the photo is cropped to the tile.
const HERO_COLUMNS = [
  [
    { src: "/hero/serum-in-hand.png", alt: "A woman holding a firming serum dropper bottle", focus: "40% 45%" },
    { src: "/hero/eye-cream.png", alt: "An open green jar of eye cream on a creamy swatch", focus: "50% 45%" },
  ],
  [
    { src: "/hero/oat-cream.png", alt: "An open jar of oat cream with a swatch on the back of a hand", focus: "50% 45%" },
    { src: "/hero/sleeping-mask.png", alt: "A mint sleeping mask jar on white cream swirls", focus: "50% 50%" },
  ],
];

export default async function Home() {
  const user = await getUser("shop");
  const [categories, fresh, best, saved, recs, offers] = await Promise.all([
    tryApi<Category[]>("/store/categories", { as: "guest" }),
    tryApi<Page<ProductSummary>>("/store/products", { as: "guest", query: { isNew: true, size: 8 } }),
    tryApi<Page<ProductSummary>>("/store/products", { as: "guest", query: { isBestSeller: true, sort: "rating", size: 8 } }),
    savedIds(),
    // "Recommended For You": the AI's picks (Java falls back to best sellers if the AI is off)
    user ? tryApi<Recommendations>("/recommendations", { query: { k: 8 } }) : Promise.resolve(null),
    user ? tryApi<MyOffer[]>("/user/offers") : Promise.resolve(null),
  ]);
  const offer = offers?.find((o) => !o.seen);
  const recTitle = !recs ? "" : !recs.personal ? "Popular right now" : recs.coldStart ? "Matched to your skin & hair profile" : "Picked for you by Dewlane AI";

  return (
    <>
      {offer && <OfferBanner offer={offer} />}

      {/* ---- Hero ---------------------------------------------------------------- */}
      <section className="wrap grid items-center gap-10 py-12 md:grid-cols-[1.1fr_1fr] md:py-20">
        <div>
          <p className="eyebrow">Personal care, Nairobi</p>
          <h1 className="heading mt-4 text-5xl leading-[1.05] sm:text-6xl">
            Care, made <em className="text-sage-deep">personal.</em>
          </h1>
          <p className="mt-5 max-w-md text-lg text-stone">
            Skincare, haircare and body rituals matched to your skin type, hair type and what you want to change.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/shop" className="btn-primary px-7 py-3">Shop all products</Link>
            <Link href={user ? "/account?tab=profile" : "/register"} className="btn-ghost px-7 py-3">
              {user ? "Update my skin profile" : "Take the 30-second skin quiz"}
            </Link>
          </div>
        </div>
        <div className="relative mx-auto grid w-full max-w-md grid-cols-2 gap-4">
          {HERO_COLUMNS.map((column, c) => (
            <div key={c} className={`flex flex-col gap-4 ${c === 0 ? "pt-10" : ""}`}>
              {column.map((p, r) => (
                <div key={p.src} className="relative aspect-[5/6] overflow-hidden rounded-[2rem] bg-cream shadow-sm">
                  <Image src={p.src} alt={p.alt} fill priority={r === 0} sizes="(min-width: 768px) 220px, 45vw"
                    className="object-cover" style={{ objectPosition: p.focus }} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* ---- Promises ------------------------------------------------------------- */}
      <section className="border-y border-line bg-white/60">
        <ul className="wrap grid grid-cols-2 gap-6 py-6 text-sm md:grid-cols-4">
          {[
            { icon: <Leaf width={18} height={18} />, t: "Clean formulas", d: "Many vegan & fragrance-free" },
            { icon: <Rabbit width={18} height={18} />, t: "Cruelty-free", d: "Never tested on animals" },
            { icon: <Smartphone width={18} height={18} />, t: "Pay with M-Pesa", d: "Or card, or cash on delivery" },
            { icon: <Truck width={18} height={18} />, t: "Free delivery", d: "On orders over KES 3,000" },
          ].map((x) => (
            <li key={x.t} className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sage-soft text-sage-deep">{x.icon}</span>
              <span><span className="block font-semibold">{x.t}</span><span className="text-stone">{x.d}</span></span>
            </li>
          ))}
        </ul>
      </section>

      {/* ---- Recommended For You (logged in) ------------------------------------------ */}
      {recs && recs.items.length > 0 && (
        <section className="wrap pt-16">
          <TrackView type="RECOMMENDATION_VIEW" source="home" personal={recs.personal} />
          <SectionTitle eyebrow={recTitle} title={`Recommended for you, ${user!.name.split(" ")[0]}`}
            link={{ href: "/account?tab=profile", label: "Tune my profile" }} />
          <div className="scroll-row -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
            {recs.items.map(({ product, becauseName }, i) => (
              <div key={product.id} className="w-[46%] shrink-0 sm:w-[30%] lg:w-[23%]">
                <ProductCard p={product} saved={saved.has(product.id)} loggedIn from={recs.personal ? `ref=rec&pos=${i + 1}` : undefined}
                  note={becauseName ? `Because you liked ${becauseName}` : null} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---- Departments ------------------------------------------------------------ */}
      <section className="wrap pt-16">
        <SectionTitle eyebrow="Departments" title="Shop by ritual" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {(categories ?? []).map((c) => (
            <Link key={c.slug} href={`/shop/${c.slug}`} style={{ background: c.accent }}
              className="group flex min-h-40 flex-col justify-between rounded-2xl p-5 transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="heading text-xl">{c.name}</span>
              <span className="text-xs text-stone">{c.description}</span>
              <span className="mt-3 text-sm font-semibold text-sage-deep group-hover:underline">Explore →</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---- Skin types ------------------------------------------------------------- */}
      <section className="wrap pt-16">
        <div className="card flex flex-col items-start gap-5 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="eyebrow">Not sure where to start?</p>
            <h2 className="heading mt-1 text-2xl">Shop by skin type</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {SKIN_TYPES.map((s) => (
              <Link key={s} href={`/shop?category=skincare&skinType=${s}`} className="rounded-full border border-line px-4 py-2 text-sm hover:border-sage-deep hover:bg-sage-soft">
                {label(s)}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---- New ---------------------------------------------------------------------- */}
      {fresh && fresh.items.length > 0 && (
        <section className="wrap pt-16">
          <SectionTitle eyebrow="Just in" title="New this season" link={{ href: "/shop?isNew=true", label: "All new" }} />
          <div className="scroll-row -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6">
            {fresh.items.map((p) => (
              <div key={p.id} className="w-[46%] shrink-0 sm:w-[30%] lg:w-[23%]">
                <ProductCard p={p} saved={saved.has(p.id)} loggedIn={!!user} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ---- Best sellers ---------------------------------------------------------- */}
      {best && best.items.length > 0 && (
        <section className="wrap pt-16">
          <SectionTitle eyebrow="Loved by our customers" title="Best sellers" link={{ href: "/shop?isBestSeller=true", label: "All best sellers" }} />
          <ProductGrid items={best.items} savedIds={saved} loggedIn={!!user} />
        </section>
      )}

      {!categories && (
        <div className="wrap pt-16">
          <p className="card p-6 text-sm text-stone">The shop is waking up: the Java API isn&apos;t answering yet. Start it with <code>pnpm dev:api</code>.</p>
        </div>
      )}
    </>
  );
}
