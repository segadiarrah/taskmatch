import { expect, test } from "@playwright/test";
import { growthCopy } from "../src/lib/growth-copy";
import { COPY } from "../src/lib/landing-copy";

test("first campaign and delegation survive language selection, login, and signup", async ({ page }) => {
  let submitted: Record<string, unknown> | undefined;
  await page.route("**/api/v1/measurement/**", route => route.fulfill({ status: 204 }));
  await page.route("**/api/v1/auth/register", route => {
    submitted = route.request().postDataJSON();
    return route.fulfill({ status: 201, json: { id: "new-signup" } });
  });
  await page.route("**/api/v1/auth/login", route => route.fulfill({ json: { access_token: "registered" } }));
  await page.route("**/api/v1/auth/me", route => route.fulfill({ json: { id: "new-signup", role: "client", full_name: "Sample", is_active: true } }));
  await page.goto("/?src=claude-clients-2026-12&utm_source=courrier&utm_medium=email&utm_campaign=novembre&utm_content=button&utm_term=expert&ref=partenaire&token=private");
  await page.getByRole("main").getByRole("link", { name: COPY.en.project, exact: true }).first().waitFor();
  expect(await page.evaluate(() => sessionStorage.getItem("taskmatch_signup_campaign"))).toBeNull();
  await page.getByRole("button", { name: growthCopy.en.measurement, exact: true }).click();
  await page.getByRole("button", { name: growthCopy.en.allow, exact: true }).click();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("taskmatch_signup_campaign"))).toContain("novembre");
  await page.getByRole("combobox").first().selectOption("fr");
  await expect(page).toHaveURL(/[?&]lang=fr/);
  const translated = new URL(page.url());
  expect(translated.searchParams.get("src")).toBe("claude-clients-2026-12");
  expect(translated.searchParams.has("token")).toBe(false);
  await page.getByRole("main").getByRole("link", { name: COPY.fr.project, exact: true }).first().click();
  await page.locator(".reveal.is-visible").filter({ has: page.locator("#full_name:visible") }).waitFor();
  await page.getByRole("radio", { name: COPY.fr.agent, exact: true }).click();
  await expect(page.getByRole("radio", { name: COPY.fr.agent, exact: true })).toBeChecked();
  await expect(page.getByRole("link", { name: "Se connecter", exact: true })).toHaveAttribute("href", /intent=agent/);
  await page.getByRole("link", { name: "Se connecter", exact: true }).click();
  await expect(page).toHaveURL(/login\?intent=agent/);
  await page.getByRole("link", { name: "Créer un compte", exact: true }).click();
  await expect(page).toHaveURL(/register\?intent=agent/);
  await page.locator(".reveal.is-visible").filter({ has: page.locator("#full_name:visible") }).waitFor();
  await page.locator("#full_name:visible").fill("Sample");
  await page.locator("#email:visible").fill("sample@example.test");
  await page.locator("#password:visible").fill("local-test-password");
  await page.locator("#country:visible").selectOption("ML");
  await page.getByRole("button", { name: "Créer un compte", exact: true }).click();
  await expect.poll(() => submitted?.attribution).toEqual({
    src: "claude-clients-2026-12", utm_content: "button", utm_term: "expert", utm_source: "courrier", utm_medium: "email", utm_campaign: "novembre", referral: "partenaire",
    language: "fr", country: "ML", intent: "agent",
  });
});

test("contact rejects an empty acknowledgement even when the HTTP response is successful", async ({ page }) => {
  await page.route("**/api/v1/contact", route => route.fulfill({ status: 200, json: {} }));
  await page.goto("/company/contact?lang=en");
  await page.getByRole("textbox", { name: "Full name", exact: true }).fill("Sample");
  await page.getByRole("textbox", { name: "Email address", exact: true }).fill("sample@example.test");
  await page.getByRole("textbox", { name: "Subject", exact: true }).fill("Subject");
  await page.getByRole("textbox", { name: "How can we help?", exact: true }).fill("Hello.");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "We could not save your message" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "How can we help?", exact: true })).toHaveValue("Hello.");
});
