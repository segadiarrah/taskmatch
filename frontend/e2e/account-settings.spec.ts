import { expect, test, type Page } from "@playwright/test";

const worker = {
  id: "00000000-0000-0000-0000-0000000000aa", email: "plume@example.org", full_name: "Ma plume s’en mêle",
  organization_name: null, role: "client", is_active: true, created_at: "2026-12-01T00:00:00Z",
  intent: "work", email_verified: false,
};

// These tests describe the browser alone: a call they do not answer themselves must
// never reach whatever server happens to listen behind the page under test.
async function noServer(page: Page) {
  await page.route("**/api/v1/**", route => route.fulfill({ status: 503, json: { detail: "Unavailable" } }));
}

async function signedIn(page: Page, user: Record<string, unknown> = worker) {
  await page.addInitScript(() => {
    localStorage.setItem("auth_token", "test-token");
    localStorage.setItem("taskmatch_locale", "fr");
  });
  await noServer(page);
  await page.route("**/api/v1/auth/me", route => route.fulfill({ json: user }));
}

test("an unconfirmed worker gets her link from the shell without retyping, and is never called a client", async ({ page }) => {
  await signedIn(page);
  let sent = 0;
  await page.route("**/api/v1/auth/account-email/mine", route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { verified: false, available: true, sent_at: null, retry_after: 0 } });
    sent++;
    expect(route.request().postDataJSON()).toEqual({ language: "fr" });
    return route.fulfill({ json: sent === 1
      ? { verified: false, available: true, sent_at: "2026-12-09T10:00:00Z", retry_after: 300, state: "sent" }
      : { verified: false, available: true, sent_at: "2026-12-09T10:00:00Z", retry_after: 170, state: "recent" } });
  });
  await page.goto("/activity");
  await expect(page.getByText("Votre adresse e-mail plume@example.org n’est pas encore confirmée.", { exact: false })).toBeVisible();
  await expect(page.getByText("En attendant, votre compte fonctionne normalement.", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("CLIENT", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Intervenant", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "M’envoyer le lien" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "le lien part vers plume@example.org" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Renvoyer le lien" }).first().click();
  await expect(page.getByRole("status").filter({ hasText: "dans 3" }).first()).toBeVisible();
});

test("the account page changes the name and the password", async ({ page }) => {
  await signedIn(page, { ...worker, email_verified: true });
  let profile: unknown = null;
  let password: unknown = null;
  await page.route(`**/api/v1/users/${worker.id}`, route => {
    profile = route.request().postDataJSON();
    return route.fulfill({ json: { ...worker, full_name: "Marie Dupont" } });
  });
  await page.route("**/api/v1/auth/password", route => {
    password = route.request().postDataJSON();
    return route.fulfill({ json: { access_token: "fresh-token", token_type: "bearer" } });
  });
  await page.goto("/activity");
  await page.getByRole("link", { name: "Mon compte" }).first().click();
  await expect(page).toHaveURL(/\/account$/);
  await page.getByLabel("Nom affiché").fill("Marie Dupont");
  await page.getByLabel("Entreprise ou activité (facultatif)").fill("Ma plume s’en mêle");
  await page.getByRole("button", { name: "Enregistrer le profil" }).click();
  await expect(page.getByText("Profil enregistré.")).toBeVisible();
  expect(profile).toEqual({ full_name: "Marie Dupont", organization_name: "Ma plume s’en mêle" });
  await page.getByLabel("Mot de passe actuel").fill("old-password");
  await page.getByLabel("Nouveau mot de passe (8 caractères minimum)").fill("new-password-1");
  await page.getByLabel("Répétez le nouveau mot de passe").fill("new-password-2");
  await page.getByRole("button", { name: "Changer le mot de passe" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "différents" })).toBeVisible();
  await page.getByLabel("Répétez le nouveau mot de passe").fill("new-password-1");
  await page.getByRole("button", { name: "Changer le mot de passe" }).click();
  await expect(page.getByText("Mot de passe modifié.", { exact: false })).toBeVisible();
  expect(password).toEqual({ current_password: "old-password", new_password: "new-password-1" });
  expect(await page.evaluate(() => localStorage.getItem("auth_token"))).toBe("fresh-token");
  await expect(page.getByRole("heading", { name: "Vos droits sur vos données" })).toBeVisible();
});

test("a worker whose session expired returns to the page she was on after login", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("taskmatch_locale", "fr"));
  await noServer(page);
  let signedInNow = false;
  await page.route("**/api/v1/auth/login", route => { signedInNow = true; return route.fulfill({ json: { access_token: "t", token_type: "bearer" } }); });
  await page.route("**/api/v1/auth/me", route => signedInNow ? route.fulfill({ json: { ...worker, email_verified: true } }) : route.fulfill({ status: 401, json: { detail: "Expired" } }));
  await page.goto("/activity");
  await expect(page).toHaveURL(/\/login\?next=%2Factivity$/);
  await page.locator("#email").fill(worker.email);
  await page.locator("#password").fill("password-1");
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page).toHaveURL(/\/activity$/);
});

test("a worker logging in from a fresh tab lands on her worker space", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("taskmatch_locale", "fr"));
  await noServer(page);
  let signedInNow = false;
  await page.route("**/api/v1/auth/login", route => { signedInNow = true; return route.fulfill({ json: { access_token: "t", token_type: "bearer" } }); });
  await page.route("**/api/v1/auth/me", route => signedInNow ? route.fulfill({ json: { ...worker, email_verified: true } }) : route.fulfill({ status: 401, json: { detail: "Expired" } }));
  await page.goto("/login?next=https%3A%2F%2Fevil.example");
  await page.locator("#email").fill(worker.email);
  await page.locator("#password").fill("password-1");
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  await expect(page).toHaveURL(/\/human-tasks\?view=work$/);
});
