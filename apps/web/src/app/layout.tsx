import type { Metadata } from "next";
import { Fraunces, Manrope } from "next/font/google";
import "./globals.css";

// Brand fonts (docs/brand.md): Fraunces for headings, Manrope for everything else
const display = Fraunces({ variable: "--font-display", subsets: ["latin"] });
const sans = Manrope({ variable: "--font-sans-body", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Dewlane — Care, made personal", template: "%s · Dewlane" },
  description: "Dewlane personal care: skincare, haircare, body & bath, fragrance and grooming, picked for you.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
