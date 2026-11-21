import Link from "next/link";
import { Leaf, Rabbit, Smartphone, Truck } from "lucide-react";
import { ProductArt } from "@/components/shop/ProductArt";
import { ProductCard, ProductGrid } from "@/components/shop/ProductCard";
import { SectionTitle } from "@/components/shop/bits";
import { tryApi } from "@/lib/api";
import { label, SKIN_TYPES } from "@/lib/format";
import { getUser } from "@/lib/session";
import { savedIds } from "@/lib/shop-data";
import type { Category, Page, ProductSummary, Profile } from "@/lib/types";

export default async function Home() {
  const user = await getUser("shop");
  const [categories, fresh, best, saved, profile] = await Promise.all([
    tryApi<Category[]>("/store/categories", { as: "guest" }),
    tryApi<Page<ProductSummary>>("/store/products", { as: "guest", query: { isNew: true, size: 8 } }),
    tryApi<Page<ProductSummary>>("/store/products", { as: "guest", query: { isBestSeller: true, sort: "rating", size: 8 } }),
    savedIds(),
    user ? tryApi<Profile>("/user/me") : Promise.resolve(null),
  ]);
  // "Picked for your skin": until the AI arrives (Phase 7), match the shopper's skin type
  const skin = profile?.skinType?.toLowerCase();
  const forYou = skin
    ? await tryApi<Page<ProductSummary>>("/store/products", { as: "guest", query: { skinType: skin, sort: "popular", size: 4 } })
    : null;

  return (
    <>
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
          <div className="mt-10 aspect-[5/6] overflow-hidden rounded-[2rem] shadow-sm">
            <ProductArt category="skincare" subCategory="serums" name="Clarity Serum" />
          </div>
          <div className="aspect-[5/6] overflow-hidden rounded-[2rem] shadow-sm">
            <ProductArt category="body-bath" subCategory="moisturisers" name="Body Butter" />
          </div>
          <div className="-mt-6 aspect-[5/6] overflow-hidden rounded-[2rem] shadow-sm">
            <ProductArt category="haircare" subCategory="shampoo" name="Repair Shampoo" />
          </div>
          <div className="-mt-16 aspect-[5/6] overflow-hidden rounded-[2rem] shadow-sm">
            <ProductArt category="fragrance" subCategory="eau-de-parfum" name="Sandalwood Dusk" />
          </div>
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

      {/* ---- Picked for you (logged in with a skin type) ---------------------------- */}
      {forYou && forYou.items.length > 0 && (
        <section className="wrap pt-16">
          <SectionTitle eyebrow={`For ${label(skin)} skin`} title={`Picked for you, ${user!.name.split(" ")[0]}`}
            link={{ href: `/shop?skinType=${skin}`, label: "See all" }} />
          <ProductGrid items={forYou.items} savedIds={saved} loggedIn />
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
