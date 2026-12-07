import { NextResponse } from "next/server";

import { carryOverMissing, getCarryOver } from "@/features/shopping-list/carryOver";
import {
  CarryOverBodySchema,
  CarryOverResponseSchema,
  CarryOverStateResponseSchema,
} from "@/features/shopping-list/schemas";
import { ApiError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/requireUser";

type RouteContext = {
  params: Promise<{ listId: string }>;
};

function errorResponse(error: unknown, label: string) {
  if (error instanceof ApiError) {
    return NextResponse.json(error.toJSON(), { status: error.status });
  }
  console.error("[shopping-list]", label, error);
  return NextResponse.json(
    { code: "INTERNAL_ERROR", message: "Could not add the missing products." },
    { status: 500 },
  );
}

/** Where the missing products of this list went, if anyone added them somewhere. */
export async function GET(request: Request, context: RouteContext) {
  try {
    const { listId } = await context.params;
    const { user } = await requireUser(request);
    const carryOver = await getCarryOver({ listId, userId: user.id });
    return NextResponse.json(CarryOverStateResponseSchema.parse({ carryOver }));
  } catch (error) {
    return errorResponse(error, "CarryOverReadFailed");
  }
}

/** "Nie było" after shopping (app 1.0.11): add the picked products to a list. */
export async function POST(request: Request, context: RouteContext) {
  try {
    const { listId } = await context.params;
    const { user } = await requireUser(request);
    const json: unknown = await request.json().catch(() => null);
    const parsed = CarryOverBodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { code: "VALIDATION_ERROR", message: "Invalid request body." },
        { status: 400 },
      );
    }

    const result = await carryOverMissing({
      listId,
      userId: user.id,
      itemIds: parsed.data.itemIds,
      target: parsed.data.target,
    });
    return NextResponse.json(CarryOverResponseSchema.parse(result), {
      status: result.status === "added" ? 201 : 200,
    });
  } catch (error) {
    return errorResponse(error, "CarryOverFailed");
  }
}
