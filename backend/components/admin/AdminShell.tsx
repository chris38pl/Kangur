"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";

import { TAGGED_ONLY } from "@/lib/admin/listParams";
import {
  ADMIN_ACTIVITY,
  ADMIN_AI,
  ADMIN_FEEDBACK,
  ADMIN_HOME,
  ADMIN_HOUSEHOLDS,
  ADMIN_PEOPLE,
  ADMIN_SEARCH,
  ADMIN_TECH,
  INCLUDE_TAGGED_PARAM,
} from "@/lib/admin/paths";

import { Icon, type IconName } from "./icons";
import { SignOutAction } from "./SignOutAction";

type Params = { get(name: string): string | null };

type NavEntry =
  | {
      kind: "link";
      href: string;
      label: string;
      icon: IconName;
      /** When the page is this entry's; by default the path equals href. */
      current?: (pathname: string, params: Params) => boolean;
      /** Shows the number of new feedback next to the label. */
      showsNewFeedback?: true;
      /** Shows the warning mark when the last 24 hours need a look. */
      showsTechMark?: true;
    }
  | { kind: "soon"; label: string; icon: IconName }
  | { kind: "divider" };

/** Sections of the plan. "wkrótce" ones arrive with the next stages, one PR each. */
const NAV: NavEntry[] = [
  { kind: "link", href: ADMIN_HOME, label: "Przegląd", icon: "overview" },
  { kind: "link", href: ADMIN_ACTIVITY, label: "Aktywność", icon: "activity" },
  {
    kind: "link",
    href: ADMIN_PEOPLE,
    label: "Ludzie",
    icon: "people",
    current: (pathname, params) =>
      pathname.startsWith(`${ADMIN_PEOPLE}/`) ||
      (pathname === ADMIN_PEOPLE && params.get(INCLUDE_TAGGED_PARAM) !== TAGGED_ONLY),
  },
  {
    kind: "link",
    href: ADMIN_HOUSEHOLDS,
    label: "Domy",
    icon: "home",
    current: (pathname) =>
      pathname === ADMIN_HOUSEHOLDS || pathname.startsWith(`${ADMIN_HOUSEHOLDS}/`),
  },
  { kind: "soon", label: "Premium", icon: "star" },
  { kind: "link", href: ADMIN_AI, label: "AI", icon: "sparkle" },
  {
    kind: "link",
    href: ADMIN_FEEDBACK,
    label: "Zgłoszenia",
    icon: "feedback",
    showsNewFeedback: true,
  },
  { kind: "link", href: ADMIN_TECH, label: "Technika", icon: "pulse", showsTechMark: true },
  { kind: "divider" },
  {
    kind: "link",
    href: `${ADMIN_PEOPLE}?${INCLUDE_TAGGED_PARAM}=${TAGGED_ONLY}`,
    label: "Konta testowe i moje",
    icon: "flask",
    current: (pathname, params) =>
      pathname === ADMIN_PEOPLE && params.get(INCLUDE_TAGGED_PARAM) === TAGGED_ONLY,
  },
];

const WIDE = "(min-width: 900px)";

/** Same breakpoint as admin.css. The server renders the wide layout. */
function useWideScreen(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(WIDE);
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

export function AdminShell({
  adminName,
  adminEmail,
  adminInitial,
  newFeedback,
  techMark,
  children,
}: {
  adminName: string;
  adminEmail: string;
  adminInitial: string;
  /** New feedback from ordinary accounts, and the same said in words ("3 nowe"). */
  newFeedback: { count: number; label: string };
  /** The Technika warning mark, streamed in by the layout; empty when all is well. */
  techMark?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = pathname === ADMIN_SEARCH ? (searchParams.get("q") ?? "") : "";
  // Wide screens show the menu until it is hidden, narrow ones hide it until it is opened.
  const wide = useWideScreen();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const expanded = wide ? !collapsed : open;

  const toggleMenu = () => {
    if (wide) setCollapsed((value) => !value);
    else setOpen((value) => !value);
  };

  return (
    <>
      <header className="adm-header">
        <div className="adm-brand">
          <button
            type="button"
            className="adm-icon-button"
            aria-label="Menu"
            aria-controls="adm-nav"
            aria-expanded={expanded}
            onClick={toggleMenu}
          >
            <Icon name="menu" size={24} />
          </button>
          <Link href={ADMIN_HOME} className="adm-brand-link">
            <Image src="/icon-192.png" alt="" width={40} height={40} priority />
            <span className="adm-brand-name">
              <strong>Kangur</strong>
              <span>Panel</span>
            </span>
          </Link>
        </div>

        <form role="search" action={ADMIN_SEARCH} method="get" className="adm-search">
          <Icon name="search" size={24} />
          <input
            key={query}
            type="search"
            name="q"
            defaultValue={query}
            aria-label="Szukaj osoby, e-maila albo domu"
            placeholder="Szukaj osoby, e-maila albo domu"
            autoComplete="off"
            minLength={2}
            required
          />
        </form>

        <details className="adm-account">
          <summary className="adm-icon-button" aria-label="Konto administratora">
            <span className="adm-avatar-me" aria-hidden="true">
              {adminInitial}
            </span>
          </summary>
          <div className="adm-account-menu">
            <p>
              <strong>{adminName}</strong>
              <br />
              {adminEmail}
            </p>
            <SignOutAction className="adm-button" variant="outline" />
          </div>
        </details>
      </header>

      <div className="adm-body">
        <nav
          id="adm-nav"
          aria-label="Panel"
          className="adm-nav"
          data-collapsed={collapsed}
          data-open={open}
        >
          {NAV.map((entry, index) => {
            if (entry.kind === "divider") {
              return <div key={`divider-${index}`} className="adm-nav-divider" aria-hidden="true" />;
            }
            if (entry.kind === "soon") {
              return (
                <span key={entry.label} className="adm-nav-item" aria-disabled="true">
                  <Icon name={entry.icon} color="#a1aaa7" />
                  <span>{entry.label}</span>
                  <small>wkrótce</small>
                </span>
              );
            }
            const current = entry.current
              ? entry.current(pathname, searchParams)
              : pathname === entry.href;
            return (
              <Link
                key={entry.href}
                href={entry.href}
                className="adm-nav-item"
                aria-current={current ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                <Icon name={entry.icon} color={current ? "currentColor" : "#3f4946"} />
                <span>{entry.label}</span>
                {entry.showsNewFeedback && newFeedback.count > 0 ? (
                  <span className="adm-nav-count">
                    <span aria-hidden="true">{newFeedback.count}</span>
                    <span className="adm-sr">, {newFeedback.label}</span>
                  </span>
                ) : null}
                {entry.showsTechMark ? techMark : null}
              </Link>
            );
          })}
        </nav>

        <main className="adm-main">{children}</main>
      </div>
    </>
  );
}
