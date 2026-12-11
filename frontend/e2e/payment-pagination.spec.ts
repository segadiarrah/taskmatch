import { expect, test } from "@playwright/test";

test("admin can reach older payments and totals describe the current page", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("auth_token", "test-token");
    localStorage.setItem("taskmatch_locale", "en");
  });
  await page.route("**/api/v1/auth/me", route => route.fulfill({ json: {
    id: "admin-test", role: "admin", email: "admin@example.test", full_name: "Test admin", is_active: true,
  } }));
  await page.route("**/api/v1/admin/payments**", route => {
    const skip = Number(new URL(route.request().url()).searchParams.get("skip") ?? 0);
    const json = Array.from({ length: skip === 0 ? 200 : 1 }, (_, i) => ({
      id: `payment-${skip + i}`, job_title: "Test job", task_title: `Delivery ${skip + i}`,
      client_name: "Client", developer_name: "Developer", currency: "EUR", provider: "manual",
      gross_amount: 10, platform_fee: 1, net_amount: 9, status: "paid",
    }));
    return route.fulfill({ json });
  });
  await page.route("**/api/v1/billing/admin/**", route => route.fulfill({ json: [] }));
  await page.goto("/admin/payments");
  await expect(page.getByText("Delivery 0", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous page" })).toBeDisabled();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("Delivery 200", { exact: true })).toBeVisible();
  await expect(page.getByText(/Totals below cover the payments on page 2/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Next page" })).toBeDisabled();
  await page.getByRole("button", { name: "Previous page" }).click();
  await expect(page.getByText("Delivery 0", { exact: true })).toBeVisible();
});

test("the operator pays accepted work by bank transfer and records the reference", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("auth_token", "test-token");
    localStorage.setItem("taskmatch_locale", "en");
  });
  await page.route("**/api/v1/auth/me", route => route.fulfill({ json: {
    id: "admin-test", role: "admin", email: "admin@example.test", full_name: "Test admin", is_active: true,
  } }));
  const row = (id: string, extra: Record<string, unknown>) => ({
    id, job_id: "job", job_title: "Brochure", task_id: "task", task_title: `Mission ${id}`, client_name: "Client",
    developer_name: "Camille Martin", currency: "EUR", provider: "bank_transfer", provider_ref: null,
    funding_id: "funding", transfer_id: null, payout_error: null, billing_mode: "stripe",
    gross_amount: 50, platform_fee: 8, net_amount: 42, status: "releasable", ...extra,
  });
  let rows = [row("due", { payee_bank_details: true }), row("waiting", { payee_bank_details: false })];
  let recorded: unknown;
  await page.route("**/api/v1/admin/payments**", route => route.fulfill({ json: rows }));
  await page.route("**/api/v1/billing/admin/**", route => route.fulfill({ json: [] }));
  const started: string[] = [];
  await page.route("**/api/v1/payments/due/bank-transfer", route => {
    // Displaying the account reserves the payment: it is a write, not a read.
    started.push(route.request().method());
    rows = [row("due", { payee_bank_details: true, status: "processing" }), rows[1]];
    return route.fulfill({ json: {
      payment_id: "due", status: "processing", amount: 42, currency: "EUR", holder_name: "Camille Martin",
      iban: "FR7630006000011234567890189", bic: "AGRIFRPP", label: "TaskMatch due00000", mission: "Mission due",
      destination: "FR•• •••• 0189", changed: false,
    } });
  });
  await page.route("**/api/v1/payments/due/bank-transfer/paid", route => {
    recorded = route.request().postDataJSON();
    rows = [row("due", { payee_bank_details: true, status: "paid", provider_ref: "VIR-2026-0042" }), rows[1]];
    return route.fulfill({ json: { id: "due", payment_status: "paid" } });
  });

  await page.goto("/admin/payments");
  // Without an account on file there is nothing to pay yet, and the screen says why.
  await expect(page.getByText("Waiting for the worker’s payout details", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Pay the worker" })).toHaveCount(1);
  await page.getByRole("button", { name: "Pay the worker" }).click();
  const panel = page.getByTestId("bank-transfer-panel");
  await expect(panel.getByTestId("bank-transfer-iban")).toHaveText("FR7630006000011234567890189");
  expect(started).toEqual(["POST"]);
  await expect(panel).toContainText("This payment is now reserved for your transfer");
  // The list says a transfer is under way and offers to come back to it.
  await expect(page.getByText("Bank transfer under way", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue the transfer" })).toBeVisible();
  await expect(panel).toContainText("Camille Martin");
  await expect(panel).toContainText("AGRIFRPP");
  await expect(panel).toContainText("TaskMatch due00000");
  // Nothing can be recorded without the reference of the transfer actually made.
  const record = panel.getByRole("button", { name: "Record the transfer" });
  await expect(record).toBeDisabled();
  await panel.getByLabel("Transfer reference").fill("VIR-2026-0042");
  page.once("dialog", dialog => {
    expect(dialog.message()).toContain("Camille Martin");
    expect(dialog.message()).toContain("it does not move money");
    void dialog.accept();
  });
  await record.click();
  await expect(panel).toHaveCount(0);
  expect(recorded).toEqual({ reference: "VIR-2026-0042" });
  await expect(page.getByText("Paid by the team", { exact: true })).toBeVisible();
  await expect(page.getByText("VIR-2026-0042", { exact: true })).toBeVisible();
});

test("an operator who did not send the transfer gives it up, and a changed account is not shown again", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("auth_token", "test-token");
    localStorage.setItem("taskmatch_locale", "en");
  });
  await page.route("**/api/v1/auth/me", route => route.fulfill({ json: {
    id: "admin-test", role: "admin", email: "admin@example.test", full_name: "Test admin", is_active: true,
  } }));
  const row = (status: string) => ({
    id: "due", job_id: "job", job_title: "Brochure", task_id: "task", task_title: "Mission due", client_name: "Client",
    developer_name: "Camille Martin", currency: "EUR", provider: "bank_transfer", provider_ref: null,
    funding_id: "funding", transfer_id: null, payout_error: null, billing_mode: "stripe",
    gross_amount: 50, platform_fee: 8, net_amount: 42, status, payee_bank_details: true,
  });
  let rows = [row("processing")];
  let released = 0;
  await page.route("**/api/v1/admin/payments**", route => route.fulfill({ json: rows }));
  await page.route("**/api/v1/billing/admin/**", route => route.fulfill({ json: [] }));
  await page.route("**/api/v1/payments/due/bank-transfer", route => route.fulfill({ json: {
    payment_id: "due", status: "processing", amount: 42, currency: "EUR", holder_name: null, iban: null, bic: null,
    label: "TaskMatch due00000", mission: "Mission due", destination: "FR•• •••• 0189", changed: true,
  } }));
  await page.route("**/api/v1/payments/due/bank-transfer/release", route => {
    released += 1;
    rows = [row("releasable")];
    return route.fulfill({ json: { id: "due", payment_status: "releasable" } });
  });

  await page.goto("/admin/payments");
  await page.getByRole("button", { name: "Continue the transfer" }).click();
  const panel = page.getByTestId("bank-transfer-panel");
  await expect(panel.getByTestId("bank-transfer-changed")).toContainText("FR•• •••• 0189");
  await expect(panel.getByTestId("bank-transfer-iban")).toHaveCount(0);
  page.once("dialog", dialog => {
    expect(dialog.message()).toContain("NOT sent");
    void dialog.accept();
  });
  await panel.getByRole("button", { name: "Transfer not made" }).click();
  await expect(panel).toHaveCount(0);
  expect(released).toBe(1);
  await expect(page.getByRole("button", { name: "Pay the worker" })).toBeVisible();
});

test("the operator pays a mobile money wallet and reads its service and number", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("auth_token", "test-token");
    localStorage.setItem("taskmatch_locale", "en");
  });
  await page.route("**/api/v1/auth/me", route => route.fulfill({ json: {
    id: "admin-test", role: "admin", email: "admin@example.test", full_name: "Test admin", is_active: true,
  } }));
  await page.route("**/api/v1/admin/payments**", route => route.fulfill({ json: [{
    id: "due", job_id: "job", job_title: "Survey", task_id: "task", task_title: "Mission due", client_name: "Client",
    developer_name: "Awa Traoré", currency: "EUR", provider: "bank_transfer", provider_ref: null,
    funding_id: "funding", transfer_id: null, payout_error: null, billing_mode: "stripe",
    gross_amount: 50, platform_fee: 8, net_amount: 42, status: "releasable", payee_bank_details: true,
  }] }));
  await page.route("**/api/v1/billing/admin/**", route => route.fulfill({ json: [] }));
  await page.route("**/api/v1/payments/due/bank-transfer", route => route.fulfill({ json: {
    payment_id: "due", status: "processing", amount: 42, currency: "EUR", holder_name: "Awa Traoré",
    iban: "+22376457518", bic: null, label: "TaskMatch due00000", mission: "Mission due",
    destination: "Orange Money •••• 7518", changed: false, method: "mobile_money", wallet: "Orange Money",
  } }));
  await page.goto("/admin/payments");
  await page.getByRole("button", { name: "Pay the worker" }).click();
  const panel = page.getByTestId("bank-transfer-panel");
  await expect(panel.getByTestId("bank-transfer-wallet")).toHaveText("Orange Money");
  await expect(panel.getByTestId("bank-transfer-iban")).toHaveText("+22376457518");
  await expect(panel).toContainText("Wallet number");
  await expect(panel).not.toContainText("BIC");
  await expect(panel).toContainText("bank account or mobile money wallet");
});
