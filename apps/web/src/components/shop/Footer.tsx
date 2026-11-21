import Link from "next/link";
import { DEPARTMENTS } from "@/lib/format";

export function Footer() {
  return (
    <footer className="mt-24 bg-cream">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-2xl tracking-[0.18em]">DEWLANE</p>
          <p className="mt-3 max-w-xs text-sm text-stone">Care, made personal. Skincare, haircare and body care picked for your skin and hair type.</p>
        </div>
        <div>
          <p className="eyebrow mb-4">Shop</p>
          <ul className="space-y-2 text-sm">
            {Object.entries(DEPARTMENTS).map(([slug, name]) => (
              <li key={slug}><Link href={`/shop/${slug}`} className="hover:text-sage-deep">{name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">Shop by need</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/shop?skinType=oily" className="hover:text-sage-deep">Oily skin</Link></li>
            <li><Link href="/shop?skinType=dry" className="hover:text-sage-deep">Dry skin</Link></li>
            <li><Link href="/shop?concern=acne" className="hover:text-sage-deep">Breakouts</Link></li>
            <li><Link href="/shop?category=haircare&hairType=coily" className="hover:text-sage-deep">Coily hair</Link></li>
            <li><Link href="/shop?flag=fragrance-free" className="hover:text-sage-deep">Fragrance-free</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">Your account</p>
          <ul className="space-y-2 text-sm">
            <li><Link href="/account" className="hover:text-sage-deep">My account</Link></li>
            <li><Link href="/account?tab=orders" className="hover:text-sage-deep">My orders</Link></li>
            <li><Link href="/wishlist" className="hover:text-sage-deep">Wishlist</Link></li>
            <li><Link href="/bag" className="hover:text-sage-deep">Bag</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <p className="wrap py-5 text-xs text-stone">
          © 2026 Dewlane, an invented brand for an Aptech eProject (Abdimalik Mohammed). Payments are simulated; nothing is charged.
        </p>
      </div>
    </footer>
  );
}
