import { useEffect, useState } from "react";

import { DataSyncEngine } from "@/features/data-sync-engine";

/** Signal now, kept current while the screen is open. */
export function useIsOnline(): boolean {
  const [online, setOnline] = useState(DataSyncEngine.isOnline());
  useEffect(() => DataSyncEngine.connectivity.onChange(setOnline), []);
  return online;
}
