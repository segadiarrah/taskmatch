import { expect, test } from "@playwright/test";

test("a fresh mobile tab keeps the emailed work intent and language through confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route("**/api/v1/auth/account-email/confirm", route =>
    route.fulfill({ json: { completed: true } }));
  await page.goto("/account-access?lang=fr&action=verify&intent=work#local-mail-fixture");
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Votre adresse e-mail est confirmée.");
  const login = page.getByRole("main").getByRole("link", { name: "Se connecter", exact: true });
  await expect(login).toHaveAttribute("href", "/login?intent=work&lang=fr");
  await expect(page).not.toHaveURL(/#/);
});

test("recovery offers support before collecting an address when new links are unavailable", async ({ page }) => {
  await page.route("**/api/v1/auth/account-email/availability", r => r.fulfill({ json: { available: false } }));
  await page.goto("/account-access?action=reset&lang=fr");
  await expect(page.getByText("L’envoi de nouveaux liens est temporairement indisponible.")).toBeVisible();
  await expect(page.locator("main input[name=email]")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Contacter l’assistance" })).toBeVisible();
});

test("changing language keeps a received verification usable while new mail is disabled", async ({ page }) => {
  await page.route("**/api/v1/auth/account-email/availability", r => r.fulfill({ json: { available: false } }));
  let confirmations = 0;
  await page.route("**/api/v1/auth/account-email/confirm", r => {
    expect(r.request().postDataJSON()).toEqual({ purpose: "verify", token: "local-test-link" });
    confirmations++;
    return r.fulfill({ json: { completed: true } });
  });
  await page.goto("/account-access?lang=en&action=verify&intent=work#local-test-link");
  await expect(page.getByRole("button", { name: "Confirm", exact: true })).toBeVisible();
  await page.getByRole("combobox").selectOption("fr");
  await page.getByRole("button", { name: "Confirmer", exact: true }).click({timeout:5000});
  await expect(page.getByRole("status")).toHaveText("Votre adresse e-mail est confirmée.");
  expect(confirmations).toBe(1);
  await expect(page).not.toHaveURL(/local-test-link/);
});

test("a link can be requested again after an expired confirmation", async ({ page }) => {
  await page.route("**/api/v1/auth/account-email/availability", r => r.fulfill({ json: { available: true } }));
  await page.route("**/api/v1/auth/account-email/confirm", r => r.fulfill({ status: 400, json: { detail: "Invalid or expired account link" } }));
  await page.route("**/api/v1/auth/account-email/request", r => r.fulfill({ status: 202, json: { accepted: true } }));
  await page.goto("/account-access?lang=fr&action=verify#local-test-link");
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("expiré");
  await page.getByRole("button", { name: "Demander un nouveau lien" }).click();
  await page.locator("main input[name=email]").fill("recipient@example.org");
  await page.getByRole("button", { name: "Envoyer un lien" }).click();
  await expect(page.getByRole("status")).toContainText("consultez votre messagerie");
});

test("a truncated verification link offers a fresh request after API validation", async ({ page }) => {
  await page.route("**/api/v1/auth/account-email/availability", r => r.fulfill({ json: { available: true } }));
  await page.route("**/api/v1/auth/account-email/confirm", r => r.fulfill({
    status: 422, json: { detail: [{ loc: ["body", "token"], type: "string_too_short" }] },
  }));
  await page.goto("/account-access?lang=fr&action=verify#truncated");
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await expect(page.getByRole("button", { name: "Demander un nouveau lien" })).toBeVisible({ timeout: 2000 });
});
