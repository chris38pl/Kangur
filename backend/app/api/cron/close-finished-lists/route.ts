import { NextResponse } from "next/server";

import { closeIdleFinishedLists } from "@/features/shopping-list/closeIdleFinishedLists";
import { cronAuthorized } from "@/lib/cron/cronAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Nightly (vercel.json crons): lists where everything is ticked and nothing changed for
 * a day move to History quietly (app 1.0.11). Vercel runs crons on production only;
 * on staging call it by hand with the same header.
 * Needs CRON_SECRET; LIST_CLEANUP_SINCE (the release) decides which lists count.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret?.trim()) {
    return NextResponse.json(
      { error: "CRON_SECRET is not set." },
      { status: 503 },
    );
  }
  if (!cronAuthorized(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const result = await closeIdleFinishedLists({
    now: new Date(),
    since: process.env.LIST_CLEANUP_SINCE,
  });
  console.info("[cron]", "close-finished-lists", JSON.stringify(result));
  return NextResponse.json(result);
}
