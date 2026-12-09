import { TechGlanceCard, TechNavMark } from "@/components/admin/TechScreen";
import { loadTechGlance, type TechGlance } from "@/features/admin/technika";

/**
 * PostHog takes a second or two. These parts stream in behind <Suspense>, so the menu and
 * Przegląd never wait for them, and a PostHog failure only leaves them out.
 */
async function glanceOrNull(): Promise<TechGlance | null> {
  try {
    return await loadTechGlance();
  } catch (error) {
    console.warn("[admin] Technika glance failed", { error: String(error).slice(0, 200) });
    return null;
  }
}

/** The mark next to "Technika" in the menu, when the last 24 hours need a look. */
export async function TechNavSlot() {
  const glance = await glanceOrNull();
  return glance?.state === "ok" && glance.alert ? <TechNavMark alert={glance.alert} /> : null;
}

/** The Technika card on Przegląd. */
export async function TechGlanceSlot({ href }: { href: string }) {
  const glance = await glanceOrNull();
  return (
    <TechGlanceCard
      glance={glance ?? { state: "error", detail: "błąd panelu" }}
      href={href}
    />
  );
}
