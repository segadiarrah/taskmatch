import { expect, test } from "@playwright/test";

test("a fresh mobile tab keeps the emailed work intent and language through confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.route("**/api/v1/auth/account-email/confirm", route =>
    route.fulfill({ json: { completed: true } }));
  await page.goto("/account-access?lang=fr&action=verify&intent=work#local-mail-fixture");
  await page.getByRole("button", { name: "Confirmer", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Votre compte");
  const login = page.getByRole("main").getByRole("link", { name: "Se connecter", exact: true });
  await expect(login).toHaveAttribute("href", "/login?intent=work&lang=fr");
  await expect(page).not.toHaveURL(/#/);
});
