import type { Metadata } from "next";
import "./globals.css";
import { siteConfig } from "@/lib/site-config";
import CookieConsent from "@/components/CookieConsent";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.domain),
  title: {
    default: `Reusable Moving Tote Rental in ${siteConfig.city} | ${siteConfig.name}`,
    template: `%s | ${siteConfig.name}`,
  },
  description: `${siteConfig.name} delivers reusable moving totes across ${siteConfig.region}. Skip the cardboard. We drop off, you pack, we pick up.`,
  openGraph: {
    title: `Reusable Moving Tote Rental in ${siteConfig.city} | ${siteConfig.name}`,
    description: `Reusable moving totes delivered and picked up across ${siteConfig.region}. No cardboard, no tape, no landfill.`,
    url: siteConfig.domain,
    siteName: siteConfig.name,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: `${siteConfig.name} logo with two stacked moving totes and the tagline "${siteConfig.tagline}"` }],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `Reusable Moving Tote Rental in ${siteConfig.city} | ${siteConfig.name}`,
    description: `Reusable moving totes delivered and picked up across ${siteConfig.region}.`,
    images: ["/og-image.png"],
  },
  // NOTE: do NOT set `alternates.canonical` here. Next.js merges metadata
  // shallowly, so every page that didn't define its own would inherit this one
  // and declare the homepage as its canonical URL — which tells Google the
  // other pages are duplicates and shouldn't be indexed separately.
  // Each page sets its own canonical via pageMetadata() in lib/seo.ts.
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`antialiased`}>
        <a href="#main" className="skip-link">Skip to content</a>
        {children}
        <CookieConsent />
      </body>
    </html>
  );
}
