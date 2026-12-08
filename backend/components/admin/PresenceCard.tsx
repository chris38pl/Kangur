"use client";

import { useEffect, useState } from "react";

import type { Presence } from "@/features/admin/presence";
import { plural } from "@/lib/admin/overviewRules";
import { PRESENCE_REFRESH_MS } from "@/lib/admin/presenceRules";

const people = (n: number) => `${n} ${plural(n, "osoba", "osoby", "osób")}`;

const share = (part: number, whole: number) =>
  whole > 0 ? `${Math.round((part / whole) * 1000) / 10}%` : "0%";

/**
 * "Teraz w aplikacji". Asks the server again every 30 seconds while the tab is visible;
 * a failed refresh keeps the last numbers.
 */
export function PresenceCard({
  initial,
  includeTagged,
  refresh,
}: {
  initial: Presence;
  includeTagged: boolean;
  refresh: (includeTagged: boolean) => Promise<Presence>;
}) {
  const [presence, setPresence] = useState(initial);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await refresh(includeTagged);
        if (!cancelled) {
          setPresence(next);
          setFailed(false);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    };
    const timer = window.setInterval(() => void tick(), PRESENCE_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [includeTagged, refresh]);

  const { week } = presence;
  const versionName = week.latestVersion
    ? `Wersja ${week.latestVersion}${week.latestIncludesNewer ? " i nowsze" : ""}`
    : null;

  return (
    <section aria-labelledby="adm-now-title" className="adm-card adm-now-card">
      <div className="adm-now-head">
        <h2 id="adm-now-title">Teraz w aplikacji</h2>
        <span>{failed ? "Nie udało się odświeżyć, kolejna próba za 30 s" : "Odświeża się co 30 s"}</span>
      </div>

      <div className="adm-now-count" aria-live="polite">
        <strong>{presence.nowCount}</strong>
        <span>
          {plural(presence.nowCount, "osoba", "osoby", "osób")} w ostatnich 5 minutach
        </span>
      </div>

      {presence.now.length > 0 ? (
        <ul className="adm-people-list">
          {presence.now.map((person) => (
            <li key={person.id}>
              <span className="adm-avatar" data-tone={person.tone} aria-hidden="true">
                {person.initials}
              </span>
              <span className="adm-person">
                <span className="adm-person-name">
                  {person.name}
                  {person.tag ? <span className="adm-tag">{person.tag}</span> : null}
                </span>
                {person.meta ? <span className="adm-person-meta">{person.meta}</span> : null}
              </span>
              <span className="adm-when">{person.when}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="adm-muted">Dziś od północy: {people(presence.todayCount)}.</p>

      <div className="adm-split">
        <div style={{ fontWeight: 600 }}>Aktywni w 7 dniach: {people(week.people)}</div>
        {week.people > 0 ? (
          <>
            <div className="adm-split-row">
              <div className="adm-split-labels">
                <span>iPhone: {people(week.ios)}</span>
                <span>Android: {people(week.android)}</span>
                {week.otherPlatform > 0 ? <span>Inne lub nie wiadomo: {people(week.otherPlatform)}</span> : null}
              </div>
              <div
                className="adm-meter"
                role="img"
                aria-label={`iPhone ${people(week.ios)}, Android ${people(week.android)}`}
              >
                <div style={{ width: share(week.ios, week.people) }} />
              </div>
            </div>
            {versionName ? (
              <div className="adm-split-row">
                <div className="adm-split-labels">
                  <span>
                    {versionName}: {people(week.onLatest)}
                  </span>
                  <span>Starsze: {people(week.older)}</span>
                  {week.unknownVersion > 0 ? (
                    <span>Nie wiadomo: {people(week.unknownVersion)}</span>
                  ) : null}
                </div>
                <div
                  className="adm-meter"
                  role="img"
                  aria-label={`${versionName}: ${people(week.onLatest)}, starsze wersje: ${people(week.older)}`}
                >
                  <div style={{ width: share(week.onLatest, week.people) }} />
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
