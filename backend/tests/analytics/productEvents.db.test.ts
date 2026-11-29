/**
 * Backend analytics events against a real Postgres: each feature that sends one,
 * caught by the analytics sink (nothing goes to PostHog). Runs only with
 * KANGUR_DB_TESTS=1 and a DATABASE_URL of a throwaway branch (Neon `development`),
 * never production. Makes its own users and workspaces and deletes them.
 *
 *   KANGUR_DB_TESTS=1 DATABASE_URL=… DIRECT_URL=… pnpm test:analytics:db
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";

import type { User } from "@prisma/client";

import { deleteMe } from "@/features/auth/deleteMe";
import { createCustomerPortalSession } from "@/features/billing/createCustomerPortalSession";
import { createFeedback } from "@/features/feedback/createFeedback";
import { updateNotificationPreferences } from "@/features/notifications/preferences";
import { deleteWorkspace } from "@/features/workspace/deleteWorkspace";
import type { InvitationDeps } from "@/features/workspace/invitationDeps";
import { leaveWorkspace } from "@/features/workspace/leaveWorkspace";
import { peekInvitation } from "@/features/workspace/peekInvitation";
import { previewInvitation } from "@/features/workspace/previewInvitation";
import { removeMember } from "@/features/workspace/removeMember";
import { revokeInvitation } from "@/features/workspace/revokeInvitation";
import { captureEventsForTests, type CapturedEvent } from "@/lib/analytics";
import { applyPurchase } from "@/lib/billing";
import { trackBillingApply } from "@/lib/billing/billingAnalytics";
import { generateInviteRawToken, hashInviteToken } from "@/lib/invite/token";
import { prisma } from "@/lib/prisma";

const PRODUCTION_ENDPOINT = "ep-bold-hill-aswcl1ei";
const enabled =
  process.env.KANGUR_DB_TESTS === "1" &&
  Boolean(process.env.DATABASE_URL) &&
  !process.env.DATABASE_URL!.includes(PRODUCTION_ENDPOINT);

const RUN = randomUUID().slice(0, 8);
const DAY = 24 * 60 * 60 * 1000;

const deps: InvitationDeps = {
  directory: {
    verifiedEmails: async () => [],
    usersWithVerifiedEmail: async () => [],
  },
  authProvider: async () => "google",
  now: () => new Date(),
};

let events: CapturedEvent[] = [];
let stopCapture: () => void = () => {};
const users: User[] = [];
const workspaceIds: string[] = [];
let owner: User;
let workspaceId = "";

async function makeUser(label: string, createdAt?: Date): Promise<User> {
  const user = await prisma.user.create({
    data: {
      clerkId: `test_${RUN}_${label}`,
      email: `${label}.${RUN}@example.com`,
      locale: "pl",
      displayName: label,
      displayNameSource: "provider",
      ...(createdAt ? { createdAt } : {}),
    },
  });
  users.push(user);
  return user;
}

async function makeWorkspace(name: string, by: User): Promise<string> {
  const workspace = await prisma.workspace.create({
    data: {
      name: `${name} ${RUN}`,
      icon: "home",
      createdByUserId: by.id,
      members: { create: { userId: by.id, role: "owner" } },
    },
  });
  workspaceIds.push(workspace.id);
  return workspace.id;
}

async function join(userId: string, role: "member" | "admin" = "member") {
  await prisma.workspaceMember.create({ data: { workspaceId, userId, role } });
}

async function makeInvitation(kind: "email" | "link", email?: string) {
  const rawToken = generateInviteRawToken();
  const invitation = await prisma.invitation.create({
    data: {
      workspaceId,
      kind,
      email: email ?? null,
      role: "member",
      tokenHash: hashInviteToken(rawToken),
      status: "pending",
      expiresAt: new Date(Date.now() + 7 * DAY),
      invitedByUserId: owner.id,
    },
  });
  return { rawToken, invitation };
}

const named = (name: string) => events.filter((e) => e.event === name);

/** Ids, numbers and kinds only: no address, no token, no free text. */
function assertNoContent(event: CapturedEvent, secrets: string[] = []) {
  const json = JSON.stringify(event.properties);
  assert.doesNotMatch(json, /@/, `${event.event} carries an address`);
  for (const secret of secrets) {
    assert.equal(json.includes(secret), false, `${event.event} carries a secret`);
  }
}

before(async () => {
  if (!enabled) return;
  owner = await makeUser("owner", new Date(Date.now() - 30 * DAY));
  workspaceId = await makeWorkspace("Test", owner);
});

beforeEach(() => {
  events = [];
  stopCapture = captureEventsForTests((event) => events.push(event));
});

after(async () => {
  stopCapture();
  if (!enabled) return;
  const ids = users.map((u) => u.id);
  await prisma.workspace.deleteMany({
    where: { OR: [{ id: { in: workspaceIds } }, { createdByUserId: { in: ids } }] },
  });
  await prisma.feedback.deleteMany({ where: { userId: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
  await prisma.$disconnect();
});

test("invite_link_opened before sign-in: workspace as distinct id, no token", { skip: !enabled }, async () => {
  const link = await makeInvitation("link");
  const email = await makeInvitation("email", `kasia.${RUN}@example.com`);

  await peekInvitation(link.rawToken);
  assert.deepEqual(await peekInvitation(email.rawToken), {
    invitedEmail: `kasia.${RUN}@example.com`,
  });
  await peekInvitation("not-a-token");

  const opened = named("invite_link_opened");
  assert.equal(opened.length, 2);
  assert.deepEqual(
    opened.map((e) => [e.distinctId, e.properties.kind, e.properties.step, e.properties.signed_in]),
    [
      [workspaceId, "link", "peek", false],
      [workspaceId, "email", "peek", false],
    ],
  );
  assert.equal(opened[0]!.properties.invitation_id, link.invitation.id);
  for (const event of opened) assertNoContent(event, [link.rawToken, email.rawToken]);
});

test("invite_link_opened on the join screen: the person, had_account, already_member", { skip: !enabled }, async () => {
  const { rawToken, invitation } = await makeInvitation("link");
  const veteran = await makeUser("veteran", new Date(invitation.createdAt.getTime() - DAY));
  const newcomer = await makeUser("newcomer");

  for (const viewer of [veteran, newcomer]) {
    await previewInvitation(
      {
        rawToken,
        viewer: {
          id: viewer.id,
          email: viewer.email,
          locale: viewer.locale,
          clerkId: viewer.clerkId,
          createdAt: viewer.createdAt,
        },
      },
      deps,
    );
  }

  const opened = named("invite_link_opened");
  assert.deepEqual(
    opened.map((e) => [e.distinctId, e.properties.step, e.properties.had_account, e.properties.already_member]),
    [
      [veteran.id, "preview", true, false],
      [newcomer.id, "preview", false, false],
    ],
  );
  for (const event of opened) assertNoContent(event, [rawToken]);
});

test("invitation_cancelled with its kind", { skip: !enabled }, async () => {
  const { invitation } = await makeInvitation("email", `ola.${RUN}@example.com`);
  await revokeInvitation(workspaceId, invitation.id, owner.id);

  const [cancelled] = named("invitation_cancelled");
  assert.equal(cancelled?.distinctId, owner.id);
  assert.deepEqual(
    { ...cancelled?.properties, schemaVersion: undefined, environment: undefined },
    { workspace_id: workspaceId, kind: "email", schemaVersion: undefined, environment: undefined },
  );
});

test("member_removed and workspace_left with the members who stay", { skip: !enabled }, async () => {
  const removed = await makeUser("removed");
  const leaver = await makeUser("leaver");
  await join(removed.id);
  await join(leaver.id);

  await removeMember(workspaceId, removed.id, owner.id);
  await leaveWorkspace(workspaceId, leaver);

  const [memberRemoved] = named("member_removed");
  assert.equal(memberRemoved?.distinctId, owner.id);
  assert.equal(memberRemoved?.properties.role, "member");
  assert.equal(memberRemoved?.properties.by_role, "owner");
  assert.equal(memberRemoved?.properties.remaining_count, 2);

  const [left] = named("workspace_left");
  assert.equal(left?.distinctId, leaver.id);
  assert.equal(left?.properties.role, "member");
  assert.equal(left?.properties.remaining_count, 1);
});

test("workspace_deleted with counts, by the owner", { skip: !enabled }, async () => {
  const extra = await makeWorkspace("Extra", owner);
  await deleteWorkspace(extra, owner.id);

  const [deleted] = named("workspace_deleted");
  assert.equal(deleted?.distinctId, owner.id);
  assert.equal(deleted?.properties.workspace_id, extra);
  assert.equal(deleted?.properties.member_count, 1);
  assert.equal(deleted?.properties.list_count, 0);
  assert.equal(deleted?.properties.had_subscription, false);
});

test("notification_preferences_changed only when a switch moved", { skip: !enabled }, async () => {
  await updateNotificationPreferences(owner.id, { shoppingStarted: false });
  await updateNotificationPreferences(owner.id, { shoppingStarted: false });

  const changed = named("notification_preferences_changed");
  assert.equal(changed.length, 1);
  assert.equal(changed[0]!.distinctId, owner.id);
  assert.deepEqual(changed[0]!.properties.turned_off, ["shopping_started"]);
  assert.deepEqual(changed[0]!.properties.turned_on, []);
});

test("feedback_sent without the text", { skip: !enabled }, async () => {
  await createFeedback(owner, {
    type: "BUG",
    title: `Secret title ${RUN}`,
    description: `Secret description ${RUN}`,
    language: "pl",
    workspaceId,
  });

  const [sent] = named("feedback_sent");
  assert.equal(sent?.distinctId, owner.id);
  assert.equal(sent?.properties.type, "bug");
  assert.equal(sent?.properties.has_attachment, false);
  assert.equal(sent?.properties.workspace_id, workspaceId);
  assertNoContent(sent!, ["Secret"]);
});

test("billing_portal_opened after Stripe gives the address", { skip: !enabled }, async () => {
  await prisma.billingPurchase.create({
    data: {
      workspaceId,
      userId: owner.id,
      providerId: "stripe",
      productId: "PREMIUM_MONTHLY",
      externalId: `customer:cus_test_${RUN}`,
      status: "pending",
    },
  });
  const result = await createCustomerPortalSession(
    { workspaceId, userId: owner.id },
    { create: async () => ({ url: "https://billing.stripe.com/p/session/test" }) } as never,
  );
  assert.equal(result.url, "https://billing.stripe.com/p/session/test");

  const [opened] = named("billing_portal_opened");
  assert.equal(opened?.distinctId, owner.id);
  assert.equal(opened?.properties.provider, "stripe");
  assertNoContent(opened!, ["cus_test", "billing.stripe.com"]);
});

test("subscription cancelled, then expired, through ApplyPurchase", { skip: !enabled }, async () => {
  const buyer = await makeUser("buyer");
  const own = await makeWorkspace("Paid", buyer);
  const token = `google_test_${RUN}`;
  const snapshot = (status: "active" | "cancelled" | "expired") => ({
    kind: "subscription" as const,
    providerId: "google" as const,
    externalId: token,
    productId: "PREMIUM_MONTHLY" as const,
    status,
    expiresAt: new Date(Date.now() + 20 * DAY),
    purchasedAt: new Date(Date.now() - 10 * DAY),
    providerMetadata: { lineItems: [{ offerPhase: { basePrice: {} } }] },
  });
  const apply = async (status: "active" | "cancelled" | "expired") => {
    const result = await applyPurchase(snapshot(status), {
      workspaceId: own,
      userId: buyer.id,
    });
    trackBillingApply({ provider: "google", workspaceId: own, userId: buyer.id, result });
  };

  await apply("active");
  await apply("cancelled");
  await apply("cancelled");
  await apply("expired");

  assert.deepEqual(
    events
      .filter((e) => e.event.startsWith("subscription_"))
      .map((e) => [e.event, e.distinctId]),
    [
      ["subscription_cancelled", buyer.id],
      ["subscription_expired", buyer.id],
    ],
  );
  assert.equal(named("billing_apply_completed").length, 4);
  for (const event of events) assertNoContent(event, [token]);
});

test("account_deleted with the age of the account, after the data is gone", { skip: !enabled }, async () => {
  const leaving = await makeUser("leaving", new Date(Date.now() - 3 * DAY - 60_000));
  await makeWorkspace("Leaving", leaving);
  await deleteMe(leaving.id);

  const [deleted] = named("account_deleted");
  assert.equal(deleted?.distinctId, leaving.id);
  assert.equal(deleted?.properties.account_age_days, 3);
  assert.equal(await prisma.user.findUnique({ where: { id: leaving.id } }), null);

  await deleteMe(leaving.id);
  assert.equal(named("account_deleted").length, 1);
});
