import { NextResponse } from "next/server";

import { handleRegisterPushDevice } from "@/features/notifications/registerPushDevice";
import { UnregisterPushDeviceBodySchema } from "@/features/notifications/schemas";
import { ApiError, validationError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/requireUser";
import { prisma } from "@/lib/prisma";
import { assertRateLimit } from "@/lib/rateLimit";

/** The token moves to the account signed in on the phone (registerPushDevice.ts). */
export async function POST(request: Request) {
  return handleRegisterPushDevice(request, {
    requireUser,
    assertRateLimit,
    db: prisma,
  });
}

export async function DELETE(request: Request) {
  try {
    const { user } = await requireUser(request);
    const json: unknown = await request.json();
    const parsed = UnregisterPushDeviceBodySchema.safeParse(json);
    if (!parsed.success) {
      throw validationError(
        parsed.error.issues[0]?.message ?? "Invalid push device.",
      );
    }

    await prisma.pushDevice.deleteMany({
      where: {
        userId: user.id,
        expoToken: parsed.data.expoToken,
      },
    });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(error.toJSON(), { status: error.status });
    }
    console.error("[notifications]", "UnregisterPushFailed", error);
    return NextResponse.json(
      { code: "INVALID_TOKEN", message: "Unable to authenticate request." },
      { status: 401 },
    );
  }
}
