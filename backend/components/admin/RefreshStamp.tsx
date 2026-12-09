"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useTransition } from "react";

import { AUTO_REFRESH_MS, REFRESH_LABEL, refreshDelay } from "@/lib/admin/refreshRules";

import { Icon } from "./icons";

/**
 * "Stan na wt 9 XII, 14:05." and an "Odśwież" button under a page's heading. A tap, or an
 * hour in a visible tab, renders this page again on the server: its own data and the menu,
 * nothing else. A hidden tab asks nothing and catches up when it is shown again.
 */
export function RefreshStamp({ label, at }: { label: string; at: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  /** When this tab got its data or last asked, by the browser's clock. */
  const since = useRef(0);
  /** A refresh is on its way: taps and the timer wait for it, so one asks once. */
  const asking = useRef(false);

  const refresh = useCallback(() => {
    if (asking.current) return;
    asking.current = true;
    since.current = Date.now();
    startTransition(() => router.refresh());
  }, [router]);

  useEffect(() => {
    if (!pending) asking.current = false;
  }, [pending]);

  useEffect(() => {
    // New data from the server (`at` is its time): the hour starts again.
    asking.current = false;
    since.current = Date.now();
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      const wait = refreshDelay(since.current, Date.now());
      if (wait > 0) {
        timer = window.setTimeout(check, wait);
      } else if (document.visibilityState === "visible" && navigator.onLine) {
        refresh();
        // New data starts the hour again; if none comes, the next try is an hour away.
        timer = window.setTimeout(check, AUTO_REFRESH_MS);
      }
      // Due in a hidden tab or offline: the tab or the network coming back asks again.
    };
    timer = window.setTimeout(check, refreshDelay(since.current, Date.now()));
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
    };
  }, [at, refresh]);

  return (
    <div className="adm-stamp">
      <span aria-live="polite">{label}</span>
      <button
        type="button"
        className="adm-button adm-button-icon"
        data-variant="text"
        aria-disabled={pending || undefined}
        onClick={refresh}
      >
        <Icon name="refresh" size={18} strokeWidth={2} />
        {pending ? REFRESH_LABEL.busy : REFRESH_LABEL.idle}
      </button>
    </div>
  );
}
