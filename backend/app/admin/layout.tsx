import { plPL } from "@clerk/localizations";
import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { ADMIN_HOME, ADMIN_SIGN_IN } from "@/lib/admin/paths";
import { JAKARTA } from "@/lib/marketing/fonts.generated";

import "./admin.css";

/** Per person and per request: nothing here is built ahead or cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "Panel Kangura", template: "%s | Panel Kangura" },
  // Every page here: never in search results, on any host. (A header rule in next.config.ts
  // would break scripts/check-seo.ts, which allows only the host rule.)
  robots: { index: false, follow: false },
  icons: { icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }] },
};

export const viewport: Viewport = {
  themeColor: "#f3f8f6",
  colorScheme: "light",
};

/** The site's own Plus Jakarta Sans files (latin and Polish letters), no Google Fonts. */
const FONT_CSS = [JAKARTA.latin, JAKARTA["latin-ext"]]
  .map(
    ({ file, range }) =>
      `@font-face{font-family:"Plus Jakarta Sans";font-style:normal;font-weight:400 800;font-display:swap;src:url(${file}) format("woff2");unicode-range:${range}}`,
  )
  .concat(`.adm{--adm-font:"Plus Jakarta Sans"}`)
  .join("");

/** Clerk's sign-in in Kangur colours and the panel's font. */
const CLERK_APPEARANCE = {
  variables: {
    colorPrimary: "#1f7a6c",
    colorText: "#17201d",
    fontFamily: '"Plus Jakarta Sans", "Segoe UI", Roboto, sans-serif',
    borderRadius: "12px",
  },
  elements: {
    footerAction: { display: "none" },
  },
};

/** Its own root layout: the panel shares no page frame, script or cookie with the site. */
export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pl">
      <head>
        <style dangerouslySetInnerHTML={{ __html: FONT_CSS }} />
      </head>
      <body className="adm">
        <ClerkProvider
          localization={plPL}
          appearance={CLERK_APPEARANCE}
          signInUrl={ADMIN_SIGN_IN}
          signInFallbackRedirectUrl={ADMIN_HOME}
          afterSignOutUrl={ADMIN_SIGN_IN}
        >
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
