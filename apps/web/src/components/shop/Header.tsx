import Link from "next/link";
import Form from "next/form";
import { Heart, Search, ShoppingBag, User } from "lucide-react";
import { tryApi } from "@/lib/api";
import { getUser } from "@/lib/session";
import type { Cart, Category } from "@/lib/types";
import { MobileMenu } from "./MobileMenu";

/** The shop header: a sage note bar, then the ivory header with the centred DEWLANE wordmark. */
export async function Header() {
  const user = await getUser("shop");
  const [categories, cart] = await Promise.all([
    tryApi<Category[]>("/store/categories", { as: "guest" }),
    user ? tryApi<Cart>("/cart") : Promise.resolve(null),
  ]);
  const depts = categories ?? [];
  const count = cart?.itemCount ?? 0;

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-sage-deep text-ivory">
        <p className="wrap py-2 text-center text-xs tracking-wide">
          Free delivery on orders over KES 3,000 <span className="mx-2 opacity-50">·</span> Pay with M-Pesa
        </p>
      </div>
      <div className="border-b border-line bg-ivory/90 backdrop-blur">
        <div className="wrap grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4">
          <div className="flex items-center gap-1">
            <MobileMenu depts={depts.map((d) => ({ slug: d.slug, name: d.name }))} signedIn={!!user} />
            <Form action="/search" className="relative hidden md:block">
              <Search className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone" width={16} height={16} />
              <input name="q" placeholder="Search niacinamide, curls…" aria-label="Search products"
                className="h-9 w-48 rounded-full border border-line bg-white pr-3 pl-9 text-sm focus:border-sage focus:outline-none xl:w-60" />
            </Form>
          </div>

          <Link href="/" className="font-display text-2xl tracking-[0.18em] text-ink sm:text-[1.7rem]" aria-label="Dewlane home">
            DEWLANE
          </Link>

          <div className="flex items-center justify-end gap-1 sm:gap-2">
            <Link href="/search" className="grid h-10 w-10 place-items-center rounded-full hover:bg-mist md:hidden" aria-label="Search">
              <Search width={19} height={19} />
            </Link>
            <Link href={user ? "/account" : "/login"} className="grid h-10 w-10 place-items-center rounded-full hover:bg-mist"
              aria-label={user ? `Account (${user.name})` : "Sign in"}>
              {user ? (
                <span className="grid h-7 w-7 place-items-center rounded-full bg-sage-deep text-xs font-semibold text-ivory">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              ) : (
                <User width={19} height={19} />
              )}
            </Link>
            <Link href="/wishlist" className="hidden h-10 w-10 place-items-center rounded-full hover:bg-mist sm:grid" aria-label="Wishlist">
              <Heart width={19} height={19} />
            </Link>
            <Link href="/bag" className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-mist" aria-label={`Bag, ${count} items`}>
              <ShoppingBag width={19} height={19} />
              {count > 0 && (
                <span className="absolute top-0.5 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-clay px-1 text-[10px] font-bold text-white">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
        {/* Second row: the department strip (desktop only; phones use the slide-in menu) */}
        <nav aria-label="Departments" className="hidden border-t border-line/70 lg:block">
          <div className="wrap flex h-11 items-center justify-center gap-9 text-sm whitespace-nowrap">
            <Link href="/shop" className="font-semibold text-ink hover:text-sage-deep">Shop all</Link>
            {depts.map((d) => (
              <Link key={d.slug} href={`/shop/${d.slug}`} className="text-stone hover:text-sage-deep">
                {d.name}
              </Link>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
