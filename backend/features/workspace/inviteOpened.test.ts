import assert from "node:assert/strict";
import test from "node:test";

import { inviteOpenedProps } from "./inviteOpened.ts";

const invitation = {
  id: "inv_1",
  workspaceId: "ws_1",
  kind: "link" as const,
  createdAt: new Date("2026-11-20T12:00:00.000Z"),
};

test("before sign-in: no person, no account information", () => {
  assert.deepEqual(inviteOpenedProps({ invitation, step: "peek" }), {
    workspace_id: "ws_1",
    invitation_id: "inv_1",
    kind: "link",
    step: "peek",
    signed_in: false,
  });
});

test("on the join screen: an account older than the invitation had one", () => {
  assert.deepEqual(
    inviteOpenedProps({
      invitation: { ...invitation, kind: "email" },
      step: "preview",
      viewer: { createdAt: new Date("2026-10-01T00:00:00.000Z") },
      alreadyMember: false,
    }),
    {
      workspace_id: "ws_1",
      invitation_id: "inv_1",
      kind: "email",
      step: "preview",
      signed_in: true,
      had_account: true,
      already_member: false,
    },
  );
});

test("an account made after the invitation was made for it", () => {
  const props = inviteOpenedProps({
    invitation,
    step: "preview",
    viewer: { createdAt: new Date("2026-11-21T08:00:00.000Z") },
    alreadyMember: true,
  });
  assert.equal(props.had_account, false);
  assert.equal(props.already_member, true);
});

test("no address, token or name among the props", () => {
  const props = inviteOpenedProps({
    invitation: { ...invitation, email: "kasia@example.com" } as typeof invitation,
    step: "preview",
    viewer: { createdAt: new Date(), email: "jan@example.com" } as { createdAt: Date },
  });
  assert.doesNotMatch(JSON.stringify(props), /@/);
});
