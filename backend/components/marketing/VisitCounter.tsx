"use client";

import { Analytics } from "@vercel/analytics/next";

import { countedUrl } from "@/lib/marketing/visit-url";

/**
 * Vercel Web Analytics: visits per page, referrer, country and device, without cookies.
 * Only the page and its campaign are sent (see countedUrl). Counts only once Web Analytics
 * is enabled for the project in Vercel.
 */
export function VisitCounter() {
  return (
    <Analytics
      beforeSend={(event) => {
        const url = countedUrl(event.url);
        return url ? { ...event, url } : null;
      }}
    />
  );
}
