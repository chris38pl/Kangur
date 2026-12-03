import type { Prisma } from "@prisma/client";

import {
  IMPORT_PROPOSAL_TYPE,
  IMPORT_PROPOSAL_VERSION,
} from "@/lib/openai";
import { Analytics } from "@/lib/analytics";
import {
  estimateAiCostUsd,
  usageFromTokenCounts,
} from "@/lib/analytics/aiCost";
import { withReservedAiCredits } from "@/lib/aiCredits";
import { prisma } from "@/lib/prisma";

import { applyCategoryCorrectionsToProposal } from "./applyCategoryCorrections";
import { applyCatalogMatchToProposal } from "./applyCatalogMatch";
import { applyUntitledListTitleFromProposal } from "./applyUntitledListTitle";
import { buildMealProposal } from "./buildMealProposal";
import { buildProposalFromText } from "./buildProposal";
import { noteForOneMeal } from "./mealIngredientOperations";
import { resolveListOutputLanguage } from "./outputLanguage";
import type { AiOutputLanguage } from "./outputLanguage";
import type { ProposalOperation, TextProposalGroup } from "./schemas";
import { assembleTextGroups, type DishIngredients } from "./textGroups";

type ExistingItem = {
  id: string;
  name: string;
  amount: string | null;
  note: string | null;
  category: string;
  status: string;
};

type TextProposal = Awaited<
  ReturnType<typeof buildProposalFromText>
>["proposal"];

/**
 * Dishes from a text import get their ingredients from the meal generator,
 * the same one "Z przepisu" uses. One credit covers both calls. When the
 * generator fails, each dish stays as one row, so the import still works.
 */
async function withDishesAndWishes(input: {
  built: Awaited<ReturnType<typeof buildProposalFromText>>;
  inputText: string;
  existingItems: ExistingItem[];
  outputLanguage: AiOutputLanguage;
  workspaceId: string;
  userId: string;
}): Promise<{
  proposal: TextProposal;
  mealRawResponse: Record<string, unknown> | null;
}> {
  const { built } = input;
  const { dishes, wishes } = built.extras;
  if (dishes.length === 0 && wishes.length === 0) {
    return { proposal: built.proposal, mealRawResponse: null };
  }

  let dishIngredients: DishIngredients[] | null = null;
  let mealRawResponse: Record<string, unknown> | null = null;
  if (dishes.length > 0) {
    const startedAt = Date.now();
    try {
      const meal = await buildMealProposal({
        dishes: dishes.map((dish) => dish.title),
        existingItems: input.existingItems,
        outputLanguage: input.outputLanguage,
      });
      mealRawResponse = meal.rawResponse;
      dishIngredients = meal.ai.meals.map((m) => ({
        title: m.title,
        ingredients: m.ingredients,
      }));
      const usage = usageFromTokenCounts(meal.usage);
      Analytics.track(
        "ai_model_completed",
        {
          workspace_id: input.workspaceId,
          provider: meal.provider,
          model: meal.model,
          latency_ms: Date.now() - startedAt,
          tokens: usage.tokens,
          estimated_cost_usd: estimateAiCostUsd({
            model: meal.model,
            promptTokens: usage.promptTokens,
            completionTokens: usage.completionTokens,
          }),
          used_fallback: meal.timing.usedFallback,
          fallback_provider: meal.timing.fallbackProvider,
          fallback_reason: meal.timing.fallbackReason,
          provider_attempt_order: meal.timing.providerAttemptOrder,
          ok: true,
        },
        input.userId,
      );
    } catch (error) {
      console.error("[ai]", "TextDishIngredientsFailed", error);
      dishIngredients = null;
    }
  }

  const assembled = assembleTextGroups({
    operations: built.proposal.operations,
    inputText: input.inputText,
    dishes,
    dishIngredients,
    wishes,
    existingNames: input.existingItems.map((item) => item.name),
    dishNote: (title) => noteForOneMeal(title, input.outputLanguage),
  });

  // Suggested wish products, new single rows and the alternatives ("Ciasto
  // śliwkowe" as one item) get the same catalog names and aisle fixes as the
  // typed products.
  const corrected = applyCategoryCorrectionsToProposal(
    applyCatalogMatchToProposal(
      {
        shoppingContext: built.proposal.shoppingContext,
        operations: assembled.operations as ProposalOperation[],
      },
      input.outputLanguage,
    ),
  );
  const correctedAlternatives = applyCategoryCorrectionsToProposal({
    shoppingContext: built.proposal.shoppingContext,
    operations: assembled.groups.map(
      (group) => group.alternative as ProposalOperation,
    ),
  }).operations;

  return {
    proposal: {
      shoppingContext: built.proposal.shoppingContext,
      operations: corrected.operations,
      groups: assembled.groups.map((group, index) => ({
        ...group,
        alternative: correctedAlternatives[index] ?? group.alternative,
      })) as TextProposalGroup[],
    },
    mealRawResponse,
  };
}

export async function ingestText(input: {
  listId: string;
  userId: string;
  source: "text" | "clipboard";
  text: string;
  /** App 1.0.10+ shows dishes and wishes as groups on a review screen. */
  groups?: boolean;
}) {
  const startedAt = Date.now();

  const list = await prisma.shoppingList.findUniqueOrThrow({
    where: { id: input.listId },
    select: { workspaceId: true },
  });

  const existingItems = await prisma.shoppingItem.findMany({
    where: {
      listId: input.listId,
      status: { not: "removed" },
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      name: true,
      amount: true,
      note: true,
      category: true,
      status: true,
    },
  });

  const outputLanguage = await resolveListOutputLanguage(
    input.listId,
    input.userId,
  );

  return withReservedAiCredits(list.workspaceId, input.source, async () => {
    let proposalResult: Awaited<ReturnType<typeof buildProposalFromText>>;
    try {
      proposalResult = await buildProposalFromText({
        sourceLabel: input.source,
        rawInput: input.text,
        existingItems,
        outputLanguage,
        groups: input.groups,
      });
    } catch (error) {
      const durationMs = Date.now() - startedAt;
      Analytics.track(
        "ai_model_completed",
        {
          workspace_id: list.workspaceId,
          provider: "unknown",
          model: "unknown",
          latency_ms: durationMs,
          ok: false,
        },
        input.userId,
      );
      Analytics.track(
        "ai_import_failed",
        {
          workspace_id: list.workspaceId,
          list_id: input.listId,
          source: input.source,
          code: "model_error",
        },
        input.userId,
      );
      throw error;
    }

    const durationMs = Date.now() - startedAt;
    const usage = usageFromTokenCounts(proposalResult.usage);
    const timing = proposalResult.timing;
    Analytics.track(
      "ai_model_completed",
      {
        workspace_id: list.workspaceId,
        provider: proposalResult.provider,
        model: proposalResult.model,
        latency_ms: durationMs,
        tokens: usage.tokens,
        estimated_cost_usd: estimateAiCostUsd({
          model: proposalResult.model,
          promptTokens: usage.promptTokens,
          completionTokens: usage.completionTokens,
        }),
        used_fallback: timing.usedFallback,
        fallback_provider: timing.fallbackProvider,
        fallback_reason: timing.fallbackReason,
        provider_attempt_order: timing.providerAttemptOrder,
        ok: true,
      },
      input.userId,
    );

    const { proposal, mealRawResponse } = input.groups
      ? await withDishesAndWishes({
          built: proposalResult,
          inputText: input.text,
          existingItems,
          outputLanguage,
          workspaceId: list.workspaceId,
          userId: input.userId,
        })
      : { proposal: proposalResult.proposal, mealRawResponse: null };
    const totalDurationMs = Date.now() - startedAt;

    const run = await prisma.aiProposalRun.create({
      data: {
        workspaceId: list.workspaceId,
        listId: input.listId,
        userId: input.userId,
        source: input.source,
        proposalType: IMPORT_PROPOSAL_TYPE,
        proposalVersion: IMPORT_PROPOSAL_VERSION,
        provider: proposalResult.provider,
        status: "proposed",
        model: proposalResult.model,
        durationMs: totalDurationMs,
        rawResponse: (mealRawResponse
          ? { ...proposalResult.rawResponse, kangur_meal_step: mealRawResponse }
          : proposalResult.rawResponse) as Prisma.InputJsonValue,
        proposal: proposal as Prisma.InputJsonValue,
      },
    });

    await applyUntitledListTitleFromProposal({
      listId: input.listId,
      proposal,
    });

    return {
      runId: run.id,
      model: proposalResult.model,
      provider: proposalResult.provider,
      proposalType: IMPORT_PROPOSAL_TYPE,
      proposalVersion: IMPORT_PROPOSAL_VERSION,
      durationMs: totalDurationMs,
      proposal,
      fastPath:
        !proposal.groups?.length &&
        proposal.operations.every(
          (operation) =>
            operation.op === "merge" && operation.confidence >= 0.85,
        ),
    };
  });
}
