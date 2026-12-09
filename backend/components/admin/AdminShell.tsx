"use client";

import Image from "next/image";
import Link from "@/components/admin/PanelLink";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";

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

type LinkEntry = {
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
};

type NavEntry = LinkEntry | { kind: "soon"; label: string; icon: IconName } | { kind: "divider" };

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

/** The bottom bar on a phone: the four sections used most. The menu has all of them. */
const BOTTOM_HREFS = [ADMIN_HOME, ADMIN_ACTIVITY, ADMIN_PEOPLE, ADMIN_HOUSEHOLDS];
const BOTTOM_NAV = NAV.filter(
  (entry): entry is LinkEntry => entry.kind === "link" && BOTTOM_HREFS.includes(entry.href),
);

function isCurrent(entry: LinkEntry, pathname: string, params: Params): boolean {
  return entry.current ? entry.current(pathname, params) : pathname === entry.href;
}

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
  const onSearchPage = pathname === ADMIN_SEARCH;
  const query = onSearchPage ? (searchParams.get("q") ?? "") : "";
  // Wide screens show the menu until it is hidden, narrow ones hide it until it is opened.
  const wide = useWideScreen();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const expanded = wide ? !collapsed : open;
  // On a phone the open menu is a drawer over the page, and the rest waits until it closes.
  const drawer = !wide && open;
  // A phone shows the search field when asked, on the page it was asked on, and always on
  // the search page. Wide screens always show it.
  const [searchAskedOn, setSearchAskedOn] = useState<string | null>(null);
  const searchShown = onSearchPage || searchAskedOn === pathname;

  const menuButton = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const toggleMenu = () => {
    if (wide) {
      setCollapsed((value) => !value);
      return;
    }
    // The page behind the drawer is inert, so the button only opens it.
    flushSync(() => setOpen(true));
    nav.current?.querySelector<HTMLElement>("a")?.focus();
  };

  const closeDrawer = () => {
    flushSync(() => setOpen(false));
    menuButton.current?.focus();
  };

  useEffect(() => {
    if (!drawer) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      flushSync(() => setOpen(false));
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawer]);

  const toggleSearch = () => {
    if (searchShown && !onSearchPage) {
      setSearchAskedOn(null);
      return;
    }
    // Shown first, then focused in the same tap, so a phone opens its keyboard.
    flushSync(() => setSearchAskedOn(pathname));
    searchInput.current?.focus();
  };

  return (
    <>
      <header className="adm-header" data-search={searchShown ? "open" : undefined} inert={drawer}>
        <div className="adm-brand">
          <button
            ref={menuButton}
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

        <form
          id="adm-search"
          role="search"
          action={ADMIN_SEARCH}
          method="get"
          className="adm-search"
        >
          <Icon name="search" size={24} />
          <input
            ref={searchInput}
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

        <button
          type="button"
          className="adm-icon-button adm-search-toggle"
          aria-label="Szukaj"
          aria-controls="adm-search"
          aria-expanded={searchShown}
          onClick={toggleSearch}
        >
          <Icon name="search" size={24} />
        </button>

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
          ref={nav}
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
            const current = isCurrent(entry, pathname, searchParams);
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
        {drawer ? <div className="adm-scrim" aria-hidden="true" onClick={closeDrawer} /> : null}

        <main className="adm-main" inert={drawer}>
          {children}
        </main>
      </div>

      <nav aria-label="Skróty" className="adm-bottom-nav" inert={drawer}>
        {BOTTOM_NAV.map((entry) => {
          const current = isCurrent(entry, pathname, searchParams);
          return (
            <Link
              key={entry.href}
              href={entry.href}
              className="adm-bottom-item"
              aria-current={current ? "page" : undefined}
            >
              <span className="adm-bottom-icon">
                <Icon name={entry.icon} size={24} color="currentColor" />
              </span>
              {entry.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
