import type { PrismaClient } from "@prisma/client";
import { NextResponse } from "next/server";

import { RegisterPushDeviceBodySchema } from "@/features/notifications/schemas";
import { ApiError, validationError } from "@/lib/auth/errors";

/**
 * POST /api/v1/me/push-devices. A push token belongs to whoever is signed in
 * on that phone now. A token still saved for another account (an earlier
 * sign-in on the same phone, a test account) moves to this one. Before, the
 * answer was 400 and the phone never got pushes for the new account.
 */

export type RegisterPushDeviceInput = {
  userId: string;
  expoToken: string;
  platform: string | null;
  appVersion: string | null;
  now: Date;
};

/** Prisma upsert by token. The update sets the owner too: that is the move. */
export function pushDeviceUpsertArgs(input: RegisterPushDeviceInput) {
  const device = {
    userId: input.userId,
    platform: input.platform,
    appVersion: input.appVersion,
    lastSeenAt: input.now,
    disabledAt: null,
  };
  return {
    where: { expoToken: input.expoToken },
    create: { ...device, expoToken: input.expoToken },
    update: device,
  };
}

export type PushDeviceOwner = { id: string; userId: string };

export type PushDeviceMove = {
  deviceId: string;
  fromUserId: string;
  toUserId: string;
};

/** Set when the token was saved for another account. Logged without the token. */
export function pushDeviceMove(
  existing: PushDeviceOwner | null,
  userId: string,
): PushDeviceMove | null {
  if (!existing || existing.userId === userId) return null;
  return { deviceId: existing.id, fromUserId: existing.userId, toUserId: userId };
}

export type RegisterPushDeviceDeps = {
  requireUser: (request: Request) => Promise<{ user: { id: string } }>;
  assertRateLimit: (rateClass: "auth", key: string) => void;
  db: { pushDevice: Pick<PrismaClient["pushDevice"], "findUnique" | "upsert"> };
};

export async function handleRegisterPushDevice(
  request: Request,
  deps: RegisterPushDeviceDeps,
): Promise<NextResponse> {
  try {
    const { user } = await deps.requireUser(request);
    deps.assertRateLimit("auth", user.id);
    const json: unknown = await request.json();
    const parsed = RegisterPushDeviceBodySchema.safeParse(json);
    if (!parsed.success) {
      throw validationError(
        parsed.error.issues[0]?.message ?? "Invalid push device.",
      );
    }

    const input: RegisterPushDeviceInput = {
      userId: user.id,
      expoToken: parsed.data.expoToken,
      platform: parsed.data.platform ?? null,
      appVersion: parsed.data.appVersion ?? null,
      now: new Date(),
    };
    const existing = await deps.db.pushDevice.findUnique({
      where: { expoToken: input.expoToken },
      select: { id: true, userId: true },
    });
    await deps.db.pushDevice.upsert(pushDeviceUpsertArgs(input));

    const move = pushDeviceMove(existing, user.id);
    if (move) {
      console.info("[notifications]", "PushDeviceMoved", move);
    }

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(error.toJSON(), { status: error.status });
    }
    console.error("[notifications]", "RegisterPushFailed", error);
    return NextResponse.json(
      { code: "INVALID_TOKEN", message: "Unable to authenticate request." },
      { status: 401 },
    );
  }
}
