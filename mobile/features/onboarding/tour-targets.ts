import { useCallback } from "react";
import type { View } from "react-native";

/**
 * Views the guide points at. A screen tags a view with `ref={useTourTarget("fab")}`
 * (plus `collapsable={false}` for Android) and the guide measures it on screen.
 */
export type TourTargetName =
  | "fab"
  | "quickActions"
  | "emptyAction"
  | "aiCredits"
  | "workspace"
  | "startShopping";

export type TourRect = { x: number; y: number; width: number; height: number };

const targets = new Map<TourTargetName, View>();

export function useTourTarget(name: TourTargetName) {
  return useCallback(
    (node: View | null) => {
      if (node) targets.set(name, node);
      else targets.delete(name);
    },
    [name],
  );
}

export function hasTourTarget(name: TourTargetName): boolean {
  return targets.has(name);
}

/** Position on screen, or null when the view is gone or has no size. */
export function measureTourTarget(name: TourTargetName): Promise<TourRect | null> {
  const node = targets.get(name);
  if (!node) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      node.measureInWindow((x, y, width, height) => {
        if (!width || !height) resolve(null);
        else resolve({ x, y, width, height });
      });
    } catch {
      resolve(null);
    }
  });
}
