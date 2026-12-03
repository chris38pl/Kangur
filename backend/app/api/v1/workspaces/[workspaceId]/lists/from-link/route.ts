import { NextResponse } from "next/server";

import { createListFromLink } from "@/features/shopping-list/createListFromLink";
import {
  CreateListFromLinkBodySchema,
  ShoppingListDTOSchema,
} from "@/features/shopping-list/schemas";
import { ApiError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/requireUser";

type RouteContext = {
  params: Promise<{ workspaceId: string }>;
};

/** "Otwórz w Kangurze" on a site tool: a new list with the products from the link, no AI. */
export async function POST(request: Request, context: RouteContext) {
  try {
    const { workspaceId } = await context.params;
    const { user } = await requireUser(request);
    const json: unknown = await request.json();
    const parsed = CreateListFromLinkBodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { code: "VALIDATION_ERROR", message: "Invalid request body." },
        { status: 400 },
      );
    }

    const list = await createListFromLink({
      workspaceId,
      userId: user.id,
      link: parsed.data.link,
    });
    return NextResponse.json(ShoppingListDTOSchema.parse(list), { status: 201 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(error.toJSON(), { status: error.status });
    }
    console.error("[shopping-list]", "CreateFromLinkFailed", error);
    return NextResponse.json(
      { code: "INTERNAL_ERROR", message: "Could not create the list." },
      { status: 500 },
    );
  }
}
