/**
 * The inviter sees the new person without leaving the Space screen: the member list and
 * the pending invitations are fetched again, and the space's member count follows.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { QueryClient } from "@tanstack/react-query";

import {
  refreshWorkspacePeople,
  withMemberCount,
  workspaceOfSpacePush,
} from "@/features/workspace/member-refresh";
import type { Workspace } from "@/features/workspace/schemas";

const space = (id: string, memberCount: number): Workspace => ({
  id,
  name: `Dom ${id}`,
  icon: "home",
  role: "owner",
  isOwner: true,
  memberCount,
  plan: "free",
  billingStatus: "none",
  currentPeriodEnd: null,
  premiumSource: null,
  createdAt: "2026-11-29T10:00:00.000Z",
  updatedAt: "2026-11-29T10:00:00.000Z",
});

describe("the member count of the space list follows the member list", () => {
  it("changes only the space whose members arrived", () => {
    const before = [space("w1", 1), space("w2", 3)];
    const after = withMemberCount(before, "w1", 2);
    assert.deepEqual(
      after?.map((w) => [w.id, w.memberCount]),
      [
        ["w1", 2],
        ["w2", 3],
      ],
    );
    assert.equal(after?.[1], before[1]);
  });

  it("keeps the same list when the count is right or the space is not in it", () => {
    const before = [space("w1", 2)];
    assert.equal(withMemberCount(before, "w1", 2), before);
    assert.equal(withMemberCount(before, "other", 5), before);
    assert.equal(withMemberCount(undefined, "w1", 2), undefined);
  });
});

describe("a push about a space refreshes who is in it", () => {
  it("names the space of a WORKSPACE push", () => {
    const joined = {
      notificationId: "n1",
      payloadType: "WORKSPACE",
      payloadSchemaVersion: 1,
      payload: { workspaceId: "w1", memberUserId: "u2", invitationId: "i1" },
    };
    assert.equal(workspaceOfSpacePush(joined), "w1");
    assert.equal(workspaceOfSpacePush({ payloadType: "WORKSPACE", payload: {} }), null);
    assert.equal(workspaceOfSpacePush({ payloadType: "WORKSPACE" }), null);
  });

  it("ignores pushes about lists, shopping and invitations", () => {
    for (const payloadType of ["LIST", "SHOPPING", "INVITE", undefined]) {
      assert.equal(
        workspaceOfSpacePush({ payloadType, payload: { workspaceId: "w1" } }),
        undefined,
      );
    }
    assert.equal(workspaceOfSpacePush(undefined), undefined);
  });
});

describe("refreshing who is in a space", () => {
  const seeded = () => {
    const client = new QueryClient();
    client.setQueryData(["workspaces"], [space("w1", 1), space("w2", 1)]);
    client.setQueryData(["workspace-members", "w1"], [{ id: "m1" }]);
    client.setQueryData(["workspace-members", "w2"], [{ id: "m2" }]);
    client.setQueryData(["workspace-invitations", "w1"], [{ id: "i1" }]);
    client.setQueryData(["workspace-invitations", "w2"], [{ id: "i2" }]);
    return client;
  };
  const invalidated = (client: QueryClient, key: readonly unknown[]) =>
    client.getQueryState(key)?.isInvalidated ?? false;

  it("marks the members and invitations of that space, not of others", async () => {
    const client = seeded();
    await refreshWorkspacePeople(client, "w1");
    assert.equal(invalidated(client, ["workspace-members", "w1"]), true);
    assert.equal(invalidated(client, ["workspace-invitations", "w1"]), true);
    assert.equal(invalidated(client, ["workspace-members", "w2"]), false);
    assert.equal(invalidated(client, ["workspace-invitations", "w2"]), false);
  });

  it("marks every space when the app comes back to the front", async () => {
    const client = seeded();
    await refreshWorkspacePeople(client, null);
    for (const id of ["w1", "w2"]) {
      assert.equal(invalidated(client, ["workspace-members", id]), true);
      assert.equal(invalidated(client, ["workspace-invitations", id]), true);
    }
  });

  it("never refetches the space list, whose failure offline shows an error screen", async () => {
    const client = seeded();
    await refreshWorkspacePeople(client, null);
    await refreshWorkspacePeople(client, "w1");
    assert.equal(invalidated(client, ["workspaces"]), false);
  });
});
