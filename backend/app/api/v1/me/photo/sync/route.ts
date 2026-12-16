import { NextResponse } from "next/server";

import { profilePhotoDeps } from "@/features/auth/profilePhotoDeps";
import { ProfilePhotoResponseSchema } from "@/features/auth/schemas";
import { ApiError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/requireUser";
import { syncProfilePhoto } from "@/lib/photos/profilePhoto";
import { assertRateLimit } from "@/lib/rateLimit";

/**
 * The app calls this right after it sent a new picture to Clerk, so the people in the
 * person's spaces see it at once. The address is read from Clerk, never taken from the app.
 */
export async function POST(request: Request) {
  try {
    const { user } = await requireUser(request);
    assertRateLimit("auth", `photo:${user.id}`);
    const photoUrl = await syncProfilePhoto(user, profilePhotoDeps);
    return NextResponse.json(ProfilePhotoResponseSchema.parse({ photoUrl }));
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(error.toJSON(), { status: error.status });
    }

    console.error("[photos]", "PhotoSyncFailed", error);
    return NextResponse.json(
      { code: "UNKNOWN", message: "Unable to read the profile picture." },
      { status: 500 },
    );
  }
}
