import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { legalPageUrl } from "./site-links.ts";

describe("Privacy and Terms in the app menu open the site in the app's language", () => {
  it("names the language in the address, Polish too", () => {
    assert.equal(legalPageUrl("privacy", "pl"), "https://www.getkangur.com/pl/privacy");
    assert.equal(legalPageUrl("terms", "pl"), "https://www.getkangur.com/pl/terms");
    assert.equal(legalPageUrl("privacy", "en"), "https://www.getkangur.com/en/privacy");
    // No German text: the site shows English with German navigation at this address.
    assert.equal(legalPageUrl("terms", "de"), "https://www.getkangur.com/de/terms");
  });

  it("reads a region tag and falls back for a language the app does not have", () => {
    assert.equal(legalPageUrl("privacy", "uk-UA"), "https://www.getkangur.com/uk/privacy");
    assert.equal(legalPageUrl("terms", "sv"), "https://www.getkangur.com/en/terms");
    assert.equal(legalPageUrl("terms", undefined), "https://www.getkangur.com/en/terms");
  });
});
