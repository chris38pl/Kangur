import { isTestPurchasePayload, PLAN_LABEL, planKind } from "@/lib/admin/planRules";
import { prisma } from "@/lib/prisma";
import {
  accountTagLabel,
  avatarTone,
  deviceLabel,
  initials,
  lastSeenLabel,
  personName,
} from "@/lib/admin/presenceRules";

/** Shorter text finds too much to be useful. */
export const SEARCH_MIN_LENGTH = 2;
const SEARCH_MAX_LENGTH = 100;
const RESULT_LIMIT = 25;

export type FoundPerson = {
  id: string;
  name: string;
  email: string;
  initials: string;
  tone: 0 | 1 | 2 | 3;
  tag: string | null;
  lastSeen: string;
  device: string;
  homes: string;
  lists: number;
};

export type FoundHome = {
  id: string;
  name: string;
  members: number;
  lists: number;
  premium: string;
};

export type SearchResult = {
  query: string;
  people: FoundPerson[];
  homes: FoundHome[];
  /** True when a list was cut at RESULT_LIMIT. */
  more: boolean;
};

export function normalizeQuery(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (value ?? "").trim().slice(0, SEARCH_MAX_LENGTH);
}

/**
 * People by name or e-mail and households by name. Finds every account, tagged ones too:
 * the label tells them apart.
 */
export async function searchPanel(query: string, now: Date): Promise<SearchResult> {
  if (query.length < SEARCH_MIN_LENGTH) return { query, people: [], homes: [], more: false };

  const [users, workspaces] = await Promise.all([
    prisma.user.findMany({
      where: {
        OR: [
          { email: { contains: query, mode: "insensitive" } },
          { displayName: { contains: query, mode: "insensitive" } },
        ],
      },
      orderBy: [{ lastSeenAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      take: RESULT_LIMIT + 1,
      select: {
        id: true,
        email: true,
        displayName: true,
        lastNameInitial: true,
        accountTag: true,
        lastSeenAt: true,
        lastSeenPlatform: true,
        lastSeenAppVersion: true,
        memberships: {
          orderBy: { joinedAt: "asc" },
          select: { workspace: { select: { name: true } } },
        },
        _count: { select: { createdShoppingLists: true } },
      },
    }),
    prisma.workspace.findMany({
      where: { name: { contains: query, mode: "insensitive" } },
      orderBy: { createdAt: "desc" },
      take: RESULT_LIMIT + 1,
      select: {
        id: true,
        name: true,
        subscription: {
          select: {
            status: true,
            activePurchaseId: true,
            currentPeriodEnd: true,
            activePurchase: { select: { payload: true } },
          },
        },
        _count: { select: { members: true, lists: true } },
      },
    }),
  ]);

  return {
    query,
    more: users.length > RESULT_LIMIT || workspaces.length > RESULT_LIMIT,
    people: users.slice(0, RESULT_LIMIT).map((user) => {
      const name = personName(user);
      return {
        id: user.id,
        name,
        email: user.email,
        initials: initials(name),
        tone: avatarTone(user.id),
        tag: accountTagLabel(user.accountTag),
        lastSeen: lastSeenLabel(user.lastSeenAt, now),
        device: deviceLabel(user.lastSeenPlatform, user.lastSeenAppVersion),
        homes: user.memberships.map((m) => m.workspace.name).join(", "),
        lists: user._count.createdShoppingLists,
      };
    }),
    homes: workspaces.slice(0, RESULT_LIMIT).map((workspace) => ({
      id: workspace.id,
      name: workspace.name,
      members: workspace._count.members,
      lists: workspace._count.lists,
      premium: PLAN_LABEL[
        planKind(
          workspace.subscription && {
            status: workspace.subscription.status,
            activePurchaseId: workspace.subscription.activePurchaseId,
            currentPeriodEnd: workspace.subscription.currentPeriodEnd,
            testPurchase: isTestPurchasePayload(workspace.subscription.activePurchase?.payload),
          },
          now,
        )
      ],
    })),
  };
}
