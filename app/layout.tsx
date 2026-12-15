import type { Metadata, Viewport } from "next";
import "./globals.css";
import "@/components/brand-refresh.css";
import { Providers } from "@/components/Providers";
import { headers } from "next/headers";
import { sitePath } from "@/lib/paths";
import { isIndexableHost, requestHost, SITE_DESCRIPTION, SITE_NAME, siteOrigin } from "@/lib/seo";

// Browser chrome colour: the light and dark page background tokens in app/globals.css.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff9ee" },
    { media: "(prefers-color-scheme: dark)", color: "#071724" },
  ],
};

/** Per request: only the production apex is indexable; every other host sends noindex (fail closed). */
export async function generateMetadata(): Promise<Metadata> {
  const host = requestHost(await headers());
  return {
    metadataBase: new URL(siteOrigin(host)),
    title: {
      default: "Airplane Games | The Aviation Arcade",
      template: "%s | Airplane Games",
    },
    description: SITE_DESCRIPTION,
    robots: isIndexableHost(host) ? { index: true, follow: true } : { index: false, follow: false },
    icons: {
      icon: sitePath("/media/favicon.png"),
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      description: SITE_DESCRIPTION,
      images: [{ url: sitePath("/media/hero.jpg") }],
    },
    twitter: { card: "summary_large_image", images: [sitePath("/media/hero.jpg")] },
  };
}

/**
 * Cookie consent: the client's Termageddon + Usercentrics embed (2026-11-24). Termageddon's translations,
 * then the Usercentrics banner loader with the client's settings id, as in the embed code.
 */
const consentLoader = [
  "window.uc&&uc.setCustomTranslations('https://termageddon.ams3.cdn.digitaloceanspaces.com/translations/');",
  "(function(){var s=document.createElement('script');s.id='usercentrics-cmp';",
  "s.src='https://app.usercentrics.eu/browser-ui/latest/loader.js';",
  "s.setAttribute('data-settings-id','U4rmjBh4mHjiQf');s.async=true;document.head.appendChild(s);})();",
].join("");

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href={sitePath("/fonts/BarlowCondensed-SemiBold.woff2")}
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href={sitePath("/fonts/Poppins-Regular.woff2")}
          crossOrigin="anonymous"
        />
        {/* No Usercentrics auto-blocker (uc-block): the client's settings list no service for it to block, and it
            held up the first paint by 1–1.4 s on dev. Third parties are gated by hand instead (BookshopFrame).
            The banner loader below stays async. User ruling 2026-12-08. */}
      </head>
      <body>
        {/* The banner loader starts from here for the same hydration reason. */}
        <script dangerouslySetInnerHTML={{ __html: consentLoader }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
