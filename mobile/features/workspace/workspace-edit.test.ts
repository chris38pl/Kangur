/**
 * The Space screen: members are not offered an edit the server refuses, every failed save
 * says why, and pulling the screen down fetches the space again.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { QueryClient } from "@tanstack/react-query";

import {
  canEditWorkspace,
  refreshSpaceScreen,
  saveFailureKey,
} from "@/features/workspace/workspace-edit";

const here = path.dirname(fileURLToPath(import.meta.url));
const LOCALES = ["pl", "en", "de", "fr", "es", "it", "cs", "ru", "uk", "be"];

describe("who may rename a space", () => {
  it("the owner and admins, as on the server", () => {
    assert.equal(canEditWorkspace("owner"), true);
    assert.equal(canEditWorkspace("admin"), true);
    assert.equal(canEditWorkspace("member"), false);
    assert.equal(canEditWorkspace(null), false);
    assert.equal(canEditWorkspace(undefined), false);
  });
});

describe("a failed save says why", () => {
  const forbidden = Object.assign(new Error("Only owners and admins"), { status: 403 });
  const serverError = Object.assign(new Error("Server error"), { status: 500 });

  it("names the owner and admins when the server says 403", () => {
    assert.equal(saveFailureKey(forbidden, "edit"), "workspace.editForbidden");
    assert.equal(saveFailureKey(forbidden, "removeMember"), "workspace.removeMemberForbidden");
  });

  it("asks to try again for anything else, also without a status", () => {
    for (const error of [serverError, new Error("Network request failed"), "offline", null]) {
      assert.equal(saveFailureKey(error, "edit"), "workspace.editFailed");
      assert.equal(saveFailureKey(error, "removeMember"), "workspace.removeMemberFailed");
    }
  });

  it("has every line in all ten languages", () => {
    for (const locale of LOCALES) {
      const texts = JSON.parse(
        readFileSync(path.join(here, `../../lib/i18n/${locale}.json`), "utf8"),
      ) as { workspace: Record<string, string> };
      for (const key of ["editForbidden", "editFailed", "removeMemberForbidden", "removeMemberFailed"]) {
        assert.ok(texts.workspace[key]?.trim(), `${locale}: workspace.${key}`);
      }
    }
  });
});

describe("pulling the Space screen down", () => {
  it("fetches the spaces, and the members and invitations of the open space", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const calls: string[] = [];
    const seed = (key: string[]) =>
      client.fetchQuery({
        queryKey: key,
        queryFn: async () => {
          calls.push(key.join(":"));
          return [];
        },
      });
    await seed(["workspaces"]);
    await seed(["workspace-members", "w1"]);
    await seed(["workspace-invitations", "w1"]);
    await seed(["workspace-members", "w2"]);
    calls.length = 0;

    await refreshSpaceScreen(client, "w1");

    assert.deepEqual(calls.sort(), [
      "workspace-invitations:w1",
      "workspace-members:w1",
      "workspaces",
    ]);
  });

  it("keeps the screen when the fetch fails", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let fail = false;
    await client.fetchQuery({
      queryKey: ["workspaces"],
      queryFn: async () => {
        if (fail) throw new Error("offline");
        return [{ id: "w1" }];
      },
    });
    fail = true;
    await refreshSpaceScreen(client, "w1");
    assert.deepEqual(client.getQueryData(["workspaces"]), [{ id: "w1" }]);
  });
});
