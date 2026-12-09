import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { loadSource } from "./load-ts.mjs";

const { getLocalizedRouteMetadata } = await loadSource("lib/localized-page-copy.ts");
const app = new URL("../src/app/", import.meta.url);

/** Every page.tsx under src/app, as the address it is served at. */
function routes(folder = app, prefix = "") {
  return readdirSync(folder, { withFileTypes: true }).flatMap(entry => {
    if (entry.isDirectory()) {
      const group = entry.name.startsWith("(");
      return routes(new URL(entry.name + "/", folder), group ? prefix : prefix + "/" + entry.name);
    }
    return entry.name === "page.tsx" ? [prefix || "/"] : [];
  });
}

// These pages take their title from their own content.
const ownTitle = /^\/(?:resources\/(?:blog|guides)|directory)\/\[[^/]+\]$/;

test("no working page is titled as a missing page", () => {
  const missing = getLocalizedRouteMetadata("/no-such-page", "en").title;
  const untitled = routes().filter(route => !ownTitle.test(route))
    .filter(route => getLocalizedRouteMetadata(route.replace(/\[[^/]+\]/g, "sample"), "en").title === missing);
  assert.deepEqual(untitled, []);
});

test("the page opened from an account e-mail and the account page are titled in every language", () => {
  for (const locale of ["en", "fr", "es", "pt", "zh"]) {
    const missing = getLocalizedRouteMetadata("/no-such-page", locale).title;
    for (const route of ["/account-access", "/account", "/referrals"])
      assert.notEqual(getLocalizedRouteMetadata(route, locale).title, missing, route + " " + locale);
  }
  assert.equal(getLocalizedRouteMetadata("/account", "fr").title, "Mon compte — TaskMatch.ai");
});
