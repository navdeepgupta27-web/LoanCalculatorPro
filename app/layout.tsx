import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import type { ReactNode } from "react";

import "./globals.css";

import { ActivityTracker } from "@/components/analytics/activity-tracker";
import { themeInitScript } from "@/components/layout/theme";
import { InstallPrompt } from "@/components/pwa/install-prompt";
import { JsonLd } from "@/components/seo/json-ld";
import { ToastProvider } from "@/components/ui/toast";
import { organizationSchema, personSchema, websiteSchema } from "@/lib/seo";
import { ALL_KEYWORDS, AUTHOR, SITE, SITE_URL } from "@/lib/site";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  // Only the weights actually used, so no byte is downloaded for nothing.
  weight: ["400", "500", "600", "700"],
});

const sora = Sora({
  subsets: ["latin"],
  variable: "--font-sora",
  display: "swap",
  weight: ["600", "700", "800"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Loan EMI Calculator with Part-Payment & Bank Comparison | Loan Calculator Pro",
    template: `%s | ${SITE.name}`,
  },
  description: SITE.description,
  keywords: ALL_KEYWORDS,
  applicationName: SITE.name,
  authors: [{ name: AUTHOR.name, url: `${SITE_URL}/about` }],
  creator: AUTHOR.name,
  publisher: SITE.name,
  category: "finance",
  // Installed on an iPhone, the app runs without Safari's chrome. "black"
  // keeps the status bar out of the layout's way — "black-translucent" would
  // put content underneath it and need safe-area padding everywhere.
  appleWebApp: {
    capable: true,
    title: "Loan Calc Pro",
    statusBarStyle: "black",
  },
  alternates: {
    canonical: SITE_URL,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: SITE.locale,
    url: SITE_URL,
    siteName: SITE.name,
    title: "Loan EMI Calculator with Part-Payment & Bank Comparison",
    description: SITE.description,
  },
  twitter: {
    card: "summary_large_image",
    site: "@loancalcpro",
    creator: "@loancalcpro",
  },
  formatDetection: { telephone: false, address: false, email: false },
  // Paste the token from Google Search Console / Bing Webmaster into .env
  // to have the verification meta tags emitted automatically.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
  other: {
    // No geo.region here any more: it declared the whole site as Indian, which
    // was true when there was one market and is now wrong on every page that
    // is not /in. Country targeting is expressed by hreflang instead.
    rating: "general",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  // The site renders light by default whatever the OS is set to, so the browser
  // chrome should match rather than follow prefers-color-scheme.
  themeColor: "#f6f7fb",
  colorScheme: "light dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // data-theme is set here too so the server-rendered HTML already carries the
    // light default; the inline script below only has to override it for someone
    // who has explicitly chosen dark.
    <html
      lang="en-IN"
      data-theme="light"
      className={`${inter.variable} ${sora.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Sets data-theme before first paint so dark mode never flashes white. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="preconnect" href="https://pagead2.googlesyndication.com" />
        <link rel="dns-prefetch" href="https://googleads.g.doubleclick.net" />

        {/*
          Google AdSense, exactly as Google's own snippet: a plain async script
          in the head, in the server HTML.

          This used to go through next/script with afterInteractive, which
          injects the tag from the client after hydration — so the HTML a
          crawler downloads contained no AdSense script tag at all, and
          adsbygoogle.js logged a warning about the data-nscript attribute
          next/script adds. Async means it still never blocks first paint.

          The meta tag is Google's documented site-association tag for
          AdSense, readable without running any JavaScript.
        */}
        <meta name="google-adsense-account" content={SITE.adsenseClient} />
        <script
          async
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${SITE.adsenseClient}`}
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-dvh antialiased">
        <ToastProvider>{children}</ToastProvider>

        <ActivityTracker />

        {/* Registers the service worker and offers the home-screen install. */}
        <InstallPrompt />

        {/*
          Vercel Analytics — audience and page-view data in the Vercel
          dashboard. Cookie-less and carries no persistent identifier, but it is
          a third-party collector, so it is disclosed in the privacy policy
          alongside our own first-party tracking.
        */}
        <Analytics />

        <JsonLd data={[organizationSchema(), websiteSchema(), personSchema()]} />

        {/* The AdSense loader is in <head> above; units are rendered by <AdSlot />. */}
      </body>
    </html>
  );
}
