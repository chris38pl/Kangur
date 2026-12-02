import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { Analytics } from "@/lib/analytics";

import { HINTS } from "./seen-hints";
import { SpotlightOverlay, holeAround, type SpotlightHole } from "./spotlight-overlay";
import {
  clearHomeTourReplay,
  getHomeTourReplayRequested,
  getTourStatus,
  setTourStatus,
  subscribeTourStatus,
} from "./tour-session";
import {
  hasTourTarget,
  measureTourTarget,
  type TourTargetName,
} from "./tour-targets";
import { useSeenHints } from "./useSeenHints";

type StepKey = "fab" | "empty" | "ai" | "household";

type Step = {
  key: StepKey;
  /** The first target is the one the bubble points at; it must be on screen. */
  targets: TourTargetName[];
  round?: boolean;
  /** Cut the main hole so it starts right of this target (the AI actions after "Pusta lista"). */
  startAfter?: TourTargetName;
};

/** Four steps, as on the mockup (owner's choice, 2 XII 2026). */
const STEPS: Step[] = [
  { key: "fab", targets: ["fab"], round: true },
  { key: "empty", targets: ["emptyAction"] },
  { key: "ai", targets: ["quickActions", "aiCredits"], startAfter: "emptyAction" },
  { key: "household", targets: ["workspace"] },
];

/** Time for a scroll to settle before the views are measured. */
const SETTLE_MS = 300;
/** Start waits a moment after it is ready, so the guide does not cover a still-moving screen. */
const START_DELAY_MS = 700;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Props = {
  /** Start is on screen, its data is in, and nothing else is in front of it. */
  ready: boolean;
  hasLists: boolean;
  workspaceName: string;
  sharedWorkspace: boolean;
  /** Scrolls Start so the target is in view (the plus button never needs it). */
  ensureVisible: (name: TourTargetName) => Promise<void>;
  onCreateList: () => void;
  /** The guide closed (Start scrolls back to the top). */
  onFinished?: () => void;
};

/**
 * The Start guide: three short steps with the rest of the screen dimmed.
 * Shows once per account on this phone, for new and existing accounts
 * (owner's decision, 2 XII 2026), and again on request from Help.
 */
export function HomeTour({
  ready,
  hasLists,
  workspaceName,
  sharedWorkspace,
  ensureVisible,
  onCreateList,
  onFinished,
}: Props) {
  const { t } = useTranslation();
  const { ready: hintsReady, isSeen, markSeen } = useSeenHints();
  const replayRequested = useSyncExternalStore(
    subscribeTourStatus,
    getHomeTourReplayRequested,
    () => false,
  );

  const [stepIndex, setStepIndex] = useState<number | null>(null);
  const [holes, setHoles] = useState<SpotlightHole[]>([]);
  /** A run is deciding or on screen. */
  const runningRef = useRef(false);
  /** The first step is on screen (from then on only the buttons end the run). */
  const startedRef = useRef(false);
  const replayRef = useRef(false);

  const finish = useCallback(
    (result: "completed" | "skipped", index: number) => {
      markSeen(HINTS.homeTour);
      Analytics.track("onboarding_tour_closed", {
        result,
        step: index + 1,
        steps: STEPS.length,
        existing_account: hasLists,
        replay: replayRef.current,
      });
      runningRef.current = false;
      startedRef.current = false;
      replayRef.current = false;
      setStepIndex(null);
      setHoles([]);
      clearHomeTourReplay();
      setTourStatus("idle");
      onFinished?.();
    },
    [markSeen, hasLists, onFinished],
  );

  /** Shows step `from` or the next one whose target is on screen; false when none is left. */
  const showStep = useCallback(
    async (from: number): Promise<boolean> => {
      for (let index = from; index < STEPS.length; index += 1) {
        const step = STEPS[index];
        const [main, ...extra] = step.targets;
        if (!hasTourTarget(main)) continue;
        await ensureVisible(main);
        await wait(SETTLE_MS);
        let mainRect = await measureTourTarget(main);
        if (!mainRect) continue;
        if (step.startAfter) {
          const before = await measureTourTarget(step.startAfter);
          if (before) {
            const left = Math.max(mainRect.x, before.x + before.width + 2);
            mainRect = { ...mainRect, x: left, width: mainRect.x + mainRect.width - left };
          }
        }
        const extraRects = await Promise.all(extra.map((name) => measureTourTarget(name)));
        const nextHoles = [mainRect, ...extraRects]
          .filter((rect): rect is NonNullable<typeof rect> => rect !== null)
          .map((rect) => holeAround(rect, { round: step.round, radius: 20 }));
        setHoles(nextHoles);
        setStepIndex(index);
        return true;
      }
      return false;
    },
    [ensureVisible],
  );

  useEffect(() => {
    if (runningRef.current) return;
    if (!hintsReady) return;
    if (!ready) return;

    const wanted = replayRequested || !isSeen(HINTS.homeTour);
    if (!wanted) {
      if (getTourStatus() === "checking") setTourStatus("idle");
      return;
    }

    runningRef.current = true;
    replayRef.current = replayRequested;
    setTourStatus("showing");
    let cancelled = false;

    void (async () => {
      await wait(START_DELAY_MS);
      if (cancelled) return;
      const shown = await showStep(0);
      if (cancelled) return;
      if (!shown) {
        runningRef.current = false;
        clearHomeTourReplay();
        setTourStatus("idle");
        return;
      }
      startedRef.current = true;
      Analytics.track("onboarding_tour_shown", {
        existing_account: hasLists,
        replay: replayRef.current,
        steps: STEPS.length,
      });
    })();

    return () => {
      cancelled = true;
      if (!startedRef.current) {
        // Start was left before the first step: try again when it is ready.
        runningRef.current = false;
        setTourStatus("idle");
      }
    };
  }, [ready, hintsReady, isSeen, replayRequested, showStep, hasLists]);

  if (stepIndex === null) return null;

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;

  const title =
    step.key === "empty" ? t("home.createEmpty") : t(`onboarding.tour.${step.key}Title`);
  let body: string;
  if (step.key === "household") {
    body = t(
      sharedWorkspace ? "onboarding.tour.householdBodyShared" : "onboarding.tour.householdBodyInvite",
      { name: workspaceName },
    );
  } else if (step.key === "ai") {
    // Premium has no counter on Start, so the sentence about it shows only with one.
    body = hasTourTarget("aiCredits")
      ? `${t("onboarding.tour.aiBody")} ${t("onboarding.tour.aiCredits")}`
      : t("onboarding.tour.aiBody");
  } else {
    body = t(`onboarding.tour.${step.key}Body`);
  }

  return (
    <SpotlightOverlay
      visible
      holes={holes}
      title={title}
      body={body}
      stepLabel={t("onboarding.tour.stepOf", { step: stepIndex + 1, total: STEPS.length })}
      primaryLabel={
        isLast
          ? t(hasLists ? "onboarding.tour.createList" : "onboarding.tour.createFirstList")
          : t("onboarding.tour.next")
      }
      onPrimary={() => {
        if (isLast) {
          finish("completed", stepIndex);
          onCreateList();
          return;
        }
        void showStep(stepIndex + 1).then((shown) => {
          if (!shown) finish("completed", stepIndex);
        });
      }}
      secondaryLabel={isLast ? t("onboarding.tour.later") : t("onboarding.tour.skip")}
      onSecondary={() => finish("skipped", stepIndex)}
      onRequestClose={() => finish("skipped", stepIndex)}
    />
  );
}
