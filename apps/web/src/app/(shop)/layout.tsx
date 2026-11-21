import { Footer } from "@/components/shop/Footer";
import { Header } from "@/components/shop/Header";

/** Every shop page gets the header and footer. (shop) is a "route group": it doesn't appear in the URL. */
export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
