import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * Every link in the panel: the page loads on the click only. Next.js would otherwise ask the
 * server about each link in sight ahead of a click. Panel pages are made per request and have
 * no loading screen, so each of those asks was a Vercel function call that sped nothing up:
 * most of the panel's calls on 8 and 9 XII. ESLint keeps next/link out of the panel.
 */
export default function PanelLink(props: Omit<ComponentProps<typeof NextLink>, "prefetch">) {
  return <NextLink {...props} prefetch={false} />;
}
