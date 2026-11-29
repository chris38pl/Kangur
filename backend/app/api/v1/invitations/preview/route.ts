import { NextResponse } from "next/server";

import { previewInvitation } from "@/features/workspace/previewInvitation";
import {
  InvitationPreviewBodySchema,
  InvitationPreviewResponseSchema,
} from "@/features/workspace/schemas";
import { ApiError, validationError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/requireUser";
import { readClientVersion } from "@/lib/clientVersion";
import { assertRateLimit } from "@/lib/rateLimit";

export async function POST(request: Request) {
  try {
    const { user, clerkId } = await requireUser(request);
    assertRateLimit("invitations", user.id);
    const json: unknown = await request.json();
    const parsed = InvitationPreviewBodySchema.safeParse(json);
    if (!parsed.success) {
      throw validationError(
        parsed.error.issues[0]?.message ?? "Invalid invitation preview.",
      );
    }

    const result = await previewInvitation({
      rawToken: parsed.data.token,
      invitationId: parsed.data.invitationId,
      viewer: {
        id: user.id,
        email: user.email,
        locale: user.locale,
        clerkId,
        createdAt: user.createdAt,
      },
      client: readClientVersion(request),
    });

    const body = InvitationPreviewResponseSchema.parse(result);
    return NextResponse.json(body);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(error.toJSON(), { status: error.status });
    }
    console.error("[workspace]", "PreviewInvitationFailed", error);
    return NextResponse.json(
      { code: "INVALID_TOKEN", message: "Unable to authenticate request." },
      { status: 401 },
    );
  }
}
