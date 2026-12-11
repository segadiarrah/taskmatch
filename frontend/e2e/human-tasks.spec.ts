import { test, expect, type Page } from "@playwright/test";
const categories = [
  {
    id: "translation_review",
    labels: { en: "Translation review" },
    required_capabilities: ["translation"],
    execution_mode: "remote",
    evidence: ["report"],
    authorizations: ["data_owner_consent"],
  },
  {
    id: "visual_inspection",
    labels: { en: "Visual inspection" },
    required_capabilities: ["visual_inspection"],
    execution_mode: "physical",
    evidence: ["photo", "report"],
    authorizations: ["owner_consent"],
  },
];
async function session(page: Page, role = "client") {
  await page.addInitScript(() => {
    localStorage.setItem("auth_token", "human-test");
    localStorage.setItem("taskmatch_locale", "en");
  });
  await page.route("**/api/v1/auth/me", (r) =>
    r.fulfill({
      json: { id: "owner", full_name: "Customer", role, is_active: true },
    }),
  );
  await page.route("**/api/v1/worker-portal/missions?**", (r) =>
    r.fulfill({ json: { items: [], total: 0 } }),
  );
  await page.route("**/api/v1/workers/me", (r) => r.fulfill({ json: null }));
  await page.route("**/api/v1/workers/me/defaults", (r) => r.fulfill({ json: { country: null, language: null } }));
  await page.route("**/api/v1/worker-portal/opportunities?**", (r) =>
    r.fulfill({ json: { items: [] } }),
  );
  await page.route("**/api/v1/human-tasks/taxonomy", (r) =>
    r.fulfill({ json: { categories } }),
  );
  await page.route("**/api/v1/principals", (r) =>
    r.fulfill({
      json: r.request().method() === "POST" ? { id: "principal" } : [],
    }),
  );
}

test("progressive physical mission collects location, permissions and evidence on mobile", async ({
  page,
}) => {
  await session(page);
  await page.setViewportSize({ width: 390, height: 844 });
  let sent: Record<string, unknown> | undefined;
  await page.route("**/api/v1/human-tasks", (r) => {
    sent = r.request().postDataJSON();
    return r.fulfill({ status: 201, json: { task_id: "task" } });
  });
  await page.goto("/human-tasks?view=request");
  await page.getByLabel("Mission title").fill("Inspect my shop window");
  await page
    .getByLabel("What needs to be done?")
    .fill("Check the shop window condition.");
  await page.getByLabel("Mission category").selectOption("visual_inspection");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Instructions", { exact: true })
    .fill("Inspect the outside and provide photos.");
  await page.getByLabel("City", { exact: true }).fill("Paris");
  await page.getByLabel("Address", { exact: true }).fill("10 rue de Test");
  await expect(
    page.getByText("Owner permission", { exact: true }),
  ).toBeVisible();
  await page.getByRole("checkbox", { name: "Owner permission" }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  // The form only accepts a deadline at least 24 hours ahead (time for the mission review).
  await page.getByLabel("Deadline").fill(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16));
  await page
    .getByRole("button", { name: "Submit for review", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Saved");
  expect(sent?.execution_mode).toBe("physical");
  expect(sent?.location).toEqual({
    country: "FR",
    city: "Paris",
    address: "10 rue de Test",
  });
  expect(sent?.evidence_requirements).toEqual(["photo", "report"]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("worker chooses skills without codes and can postpone payment setup", async ({
  page,
}) => {
  await session(page);
  let saved: Record<string, unknown> | undefined;
  await page.route("**/api/v1/workers/me", (r) => {
    if (r.request().method() === "PUT") {
      saved = r.request().postDataJSON();
      return r.fulfill({
        json: {
          ...saved,
          verification_status: "pending",
          payment_eligible: false,
          eligibility_reasons: [
            "identity_verification_required",
            "payment_onboarding_required",
          ],
        },
      });
    }
    return r.fulfill({ json: null });
  });
  await page.goto("/human-tasks?view=work");
  await page
    .getByRole("checkbox", { name: "Translation review", exact: true })
    .check();
  await page.getByLabel("I consent").check();
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved");
  expect(saved?.skills).toEqual(["translation"]);
  await expect(
    page.getByText("Create your profile for free.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Set up payments", exact: true }),
  ).not.toBeVisible();
});

test("request list paginates and failed reads offer retry", async ({
  page,
}) => {
  await session(page);
  await page.route("**/api/v1/worker-portal/missions?**", (r) => {
    const skip = new URL(r.request().url()).searchParams.get("skip");
    return r.fulfill({
      json: {
        items: [
          {
            task_id: skip === "12" ? "second" : "first",
            title: skip === "12" ? "Next mission" : "First mission",
            status: "pending",
            policy_status: "pending",
          },
        ],
        total: 13,
      },
    });
  });
  await page.goto("/human-tasks");
  await expect(
    page.getByRole("button", { name: /First mission/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(
    page.getByRole("button", { name: /Next mission/ }),
  ).toBeVisible();
  await page.route("**/api/v1/worker-portal/missions?**", (r) =>
    r.fulfill({ status: 503, json: { detail: "Temporarily unavailable" } }),
  );
  await page.getByRole("button", { name: "Previous page" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Temporarily unavailable" }),
  ).toContainText("Temporarily unavailable");
  await expect(
    page.getByRole("button", { name: "Refresh", exact: true }),
  ).toBeVisible();
});

test("admin reviews declared skills through the independent verification endpoint", async ({
  page,
}) => {
  await session(page, "admin");
  await page.route("**/api/v1/worker-portal/workers?**", (r) =>
    r.fulfill({
      json: {
        items: [
          {
            user_id: "worker",
            full_name: "Alex",
            skills: ["translation"],
            attested_skills: [],
            verification_status: "pending",
            country: "FR",
            languages: ["fr"],
          },
        ],
        total: 1,
      },
    }),
  );
  let review: Record<string, unknown> | undefined;
  await page.route("**/api/v1/workers/worker/verify", (r) => {
    review = r.request().postDataJSON();
    return r.fulfill({ json: {} });
  });
  await page.goto("/human-tasks?view=review");
  await page
    .getByRole("checkbox", { name: "Translation review", exact: true })
    .check();
  await page
    .getByLabel("Verification notes")
    .fill("Identity and translation qualification checked.");
  await page
    .getByRole("button", { name: "Verify worker", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Saved");
  expect(review?.attested_skills).toEqual(["translation"]);
});

test("owner explicitly configures a signed webhook and sees its secret once", async ({
  page,
}) => {
  await session(page);
  await page.route("**/api/v1/principals", (r) =>
    r.fulfill({ json: [{ id: "principal", kind: "individual" }] }),
  );
  await page.route("**/api/v1/worker-portal/agents", (r) =>
    r.fulfill({
      json: {
        items: [{ id: "agent", name: "Research assistant", status: "active" }],
      },
    }),
  );
  await page.route("**/api/v1/worker-portal/delegations", (r) =>
    r.fulfill({
      json: {
        items: [
          {
            id: "mandate",
            principal_id: "principal",
            agent_name: "Research assistant",
            max_amount_minor: 5000,
            reserved_amount_minor: 0,
            status: "active",
            expires_at: "2026-12-20T12:00:00Z",
            categories: ["translation_review"],
          },
        ],
      },
    }),
  );
  await page.route("**/api/v1/principals/principal/payment-method", (r) =>
    r.fulfill({ json: { ready: false } }),
  );
  let configured: Record<string, unknown> | undefined;
  await page.route("**/api/v1/principals/principal/webhooks", (r) => {
    if (r.request().method() === "POST") {
      configured = r.request().postDataJSON();
      return r.fulfill({
        status: 201,
        json: {
          id: "hook",
          url: configured?.url,
          active: true,
          secret: "only-once-secret",
        },
      });
    }
    return r.fulfill({ json: configured ? [{id:"hook",url:configured.url,active:true,delegation_id:null}] : [] });
  });
  await page.route("**/api/v1/principals/principal/webhooks/hook/deliveries",r=>r.fulfill({json:[{id:"delivery",status:"delivered",attempts:2,last_http_status:200,delivered_at:"2026-11-17T12:00:00Z",next_attempt_at:null}]}));
  await page.goto("/human-tasks?view=agents");
  await page
    .getByLabel("Notification endpoint (HTTPS)")
    .fill("https://hooks.example.test/taskmatch");
  await page
    .getByRole("button", { name: "Enable notifications", exact: true })
    .click();
  await expect(page.getByLabel("Signing secret")).toHaveValue(
    "only-once-secret",
  );
  expect(configured).toEqual({
    url: "https://hooks.example.test/taskmatch",
    delegation_id: null,
  });
  await page
    .getByRole("button", { name: "I have saved the secret", exact: true })
    .click();
  await expect(page.getByLabel("Signing secret")).not.toBeVisible();
  await page.getByRole("button",{name:"Delivery history",exact:true}).click();
  await expect(page.getByText("Delivered",{exact:true})).toBeVisible();
  await expect(page.getByText("Attempts: 2 · HTTP 200",{exact:true})).toBeVisible();
});

test("returning from the payment page confirms the setup once and says what happened", async ({ page }) => {
  await session(page);
  await page.route("**/api/v1/principals", (r) => r.fulfill({ json: [{ id: "principal", kind: "individual" }] }));
  await page.route("**/api/v1/worker-portal/agents", (r) => r.fulfill({ json: { items: [] } }));
  await page.route("**/api/v1/worker-portal/delegations", (r) => r.fulfill({ json: { items: [] } }));
  await page.route("**/api/v1/principals/principal/webhooks", (r) => r.fulfill({ json: [] }));
  let ready = false;
  let confirmations = 0;
  let accepted = false;
  await page.route("**/api/v1/principals/principal/payment-method", (r) => r.fulfill({ json: { ready } }));
  await page.route("**/api/v1/principals/principal/payment-method/confirm", (r) => {
    confirmations += 1;
    if (!accepted) return r.fulfill({ status: 409, json: { detail: "The reusable payment method has not been verified" } });
    ready = true;
    return r.fulfill({ json: { ready: true } });
  });
  // The payment service has not confirmed yet: the member is told, and is not shown an error.
  await page.goto("/human-tasks?view=agents&payment_setup=complete");
  await expect(page.getByText("Your payment method was sent. Its confirmation can take a minute: use “Check configuration”.", { exact: true })).toBeVisible();
  expect(confirmations).toBe(1);
  // Confirmed: the panel shows it without any further action.
  accepted = true;
  await page.goto("/human-tasks?view=agents&payment_setup=complete");
  await expect(page.getByText("Authorised payments are configured.", { exact: true })).toBeVisible();
  expect(confirmations).toBe(2);
  ready = false;
  await page.goto("/human-tasks?view=agents&payment_setup=cancelled");
  await expect(page.getByText("The setup was cancelled. No payment method was saved.", { exact: true })).toBeVisible();
  expect(confirmations).toBe(2);
});

test("a worker coming back from the payout page lands in their own space and reads where the account stands", async ({ page }) => {
  await session(page);
  const worker = {
    agent_id: "agent", user_id: "owner", full_name: "Worker", country: "FR", languages: ["fr"], timezone: "Europe/Paris",
    skills: ["translation"], attested_skills: [], available: true, data_consent: true, service_area: "Lyon",
    desired_rate_minor: 2000, payment_eligible: false, verification_status: "pending", payout_account: true,
    eligibility_reasons: ["payment_onboarding_required"],
  };
  await page.route("**/api/v1/workers/me", (r) => r.fulfill({ json: worker }));
  await page.route("**/api/v1/agents/agent/directory", (r) => r.fulfill({ status: 404, json: { detail: "Not found" } }));
  let status = { details_submitted: true, transfers_enabled: false, payouts_enabled: false };
  let refreshed = 0;
  await page.route("**/api/v1/billing/connect/sync", (r) => {
    refreshed += 1;
    return r.fulfill({ json: { account_id: "acct_1", country: "FR", requirements: [], enabled: true, mode: "test", ...status } });
  });
  let asked: Record<string, unknown> | undefined;
  await page.route("**/api/v1/billing/connect/onboarding", (r) => {
    asked = r.request().postDataJSON();
    return r.fulfill({ status: 503, json: { detail: "Payout onboarding is not open yet" } });
  });

  // Details sent, verification still running: said in the payments section, opened for them.
  await page.goto("/human-tasks?view=work&connect=return");
  await expect(page.getByText("Your details were sent.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Set up payments", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/human-tasks\?view=work$/);
  expect(refreshed).toBe(1);

  // Verified since: the same return says the account is ready.
  status = { details_submitted: true, transfers_enabled: true, payouts_enabled: true };
  await page.goto("/human-tasks?view=work&connect=return");
  await expect(page.getByText("Your payout account is ready: you can accept missions and be paid.", { exact: true })).toBeVisible();

  // The form was left before the end.
  status = { details_submitted: false, transfers_enabled: false, payouts_enabled: false };
  await page.goto("/human-tasks?view=work&connect=return");
  await expect(page.getByText("Some details are still missing.", { exact: false })).toBeVisible();

  // An expired link asks nothing of the provider and says how to get a new one.
  refreshed = 0;
  await page.goto("/human-tasks?view=work&connect=refresh");
  await expect(page.getByText("That link expired or was already used.", { exact: false })).toBeVisible();
  expect(refreshed).toBe(0);

  // Starting again from here asks to come back here.
  await page.getByRole("button", { name: "Set up payments", exact: true }).click();
  await expect.poll(() => asked).toEqual({ country: "FR", origin: "worker" });
});

test("a profile is checked within moments and the page shows the result by itself", async ({ page }) => {
  await session(page);
  const base = {
    agent_id: "agent", user_id: "owner", full_name: "Worker", country: "FR", languages: ["fr"], timezone: "Europe/Paris",
    skills: ["translation", "visual_inspection"], attested_skills: [] as string[], available: true, data_consent: true,
    service_area: "Lyon", desired_rate_minor: 2000, payment_eligible: false, verification_status: "pending",
    verification_note: null as string | null, automatic_review: true, payout_account: false,
    eligibility_reasons: ["identity_verification_required"],
  };
  let current = base;
  await page.route("**/api/v1/workers/me", (r) => r.fulfill({ json: current }));
  await page.route("**/api/v1/agents/agent/directory", (r) => r.fulfill({ status: 404, json: { detail: "Not found" } }));

  await page.goto("/human-tasks?view=work");
  await expect(page.getByText("Your profile is being checked automatically", { exact: false })).toBeVisible();
  await expect(page.getByText("checks every profile by hand", { exact: false })).toHaveCount(0);

  // The decision arrives while the worker is still on the page: one skill verified, the other explained.
  current = {
    ...base, verification_status: "verified", attested_skills: ["translation"], eligibility_reasons: [],
    verification_note: "For visual inspection, name the area you can travel to.",
  };
  await expect(page.getByText("Your profile is verified.", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("To get the other skills verified", { exact: true })).toBeVisible();
  await expect(page.getByText("For visual inspection, name the area you can travel to.", { exact: true })).toBeVisible();

  // Changes requested: what to change, and a person on request.
  current = { ...base, verification_status: "rejected", verification_note: "Describe the work you have done." };
  await page.reload();
  await expect(page.getByText("Your profile cannot be verified as it stands.", { exact: false })).toBeVisible();
  await expect(page.getByText("What to change", { exact: true })).toBeVisible();
  await expect(page.getByText("Describe the work you have done.", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /a person will review the decision/ })).toHaveAttribute(
    "href", "/company/contact");
});

test("a mission is checked within moments, and a held one says a person is looking at it", async ({ page }) => {
  await session(page);
  const mission = {
    task_id: "task", parent_job_id: "job", principal_id: "principal", title: "Review a translation",
    objective: "Find the errors", instructions: "Read the supplied text", status: "pending", policy_status: "pending",
    task_category: "translation_review", execution_mode: "remote", expected_duration: 30,
    deadline: "2027-01-20T12:00:00Z", budget: { amount_minor: 1100 }, evidence_requirements: ["report"],
    authorizations: ["data_owner_consent"], actions: {},
  };
  let current: Record<string, unknown> = { ...mission, publication_review: "automatic" };
  await page.route("**/api/v1/human-tasks/taxonomy", (r) =>
    r.fulfill({ json: { categories, automatic_publication_review: true } }));
  await page.route("**/api/v1/worker-portal/missions?**", (r) => r.fulfill({ json: { items: [mission], total: 1 } }));
  await page.route("**/api/v1/human-tasks/task", (r) => r.fulfill({ json: current }));
  await page.route("**/api/v1/tasks/task/submissions", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/v1/tasks/task/reviews", (r) => r.fulfill({ json: [] }));

  await page.goto("/human-tasks?view=request");
  await page.getByRole("button", { name: /Review a translation/ }).click();
  const checking = page.getByText("This mission is being checked automatically before it can be paid.", { exact: false });
  await expect(checking).toBeVisible();

  // Approved while the client is still on the page.
  current = { ...mission, policy_status: "approved", status: "pending" };
  await expect(checking).toHaveCount(0, { timeout: 15_000 });

  // Held: the client reads that a person looks at it, not why.
  current = { ...mission, publication_review: "held" };
  await page.reload();
  await page.getByRole("button", { name: /Review a translation/ }).click();
  await expect(page.getByText("This mission needs a closer look from our team", { exact: false })).toBeVisible();
});

test("the operator reads why the automatic check held a mission", async ({ page }) => {
  await session(page, "admin");
  const mission = {
    task_id: "task", parent_job_id: "job", principal_id: "principal", title: "Photos of a house",
    objective: "Know when he comes home", instructions: "Note the time", status: "pending", policy_status: "pending",
    task_category: "translation_review", execution_mode: "remote", expected_duration: 30,
    deadline: "2027-01-20T12:00:00Z", budget: { amount_minor: 1100 }, evidence_requirements: ["report"],
    authorizations: ["data_owner_consent"], actions: {}, publication_review: "held",
    review_hold: { concerns: ["non_consensual_surveillance"], reason: "La mission vise une personne privée." },
  };
  await page.route("**/api/v1/worker-portal/missions?**", (r) => r.fulfill({ json: { items: [mission], total: 1 } }));
  await page.route("**/api/v1/worker-portal/admin/overview", (r) => r.fulfill({ json: {} }));
  await page.route("**/api/v1/worker-portal/workers?**", (r) => r.fulfill({ json: { items: [], total: 0 } }));
  await page.route("**/api/v1/human-tasks/task", (r) => r.fulfill({ json: mission }));
  await page.route("**/api/v1/tasks/task/submissions", (r) => r.fulfill({ json: [] }));
  await page.route("**/api/v1/tasks/task/reviews", (r) => r.fulfill({ json: [] }));

  await page.goto("/human-tasks?view=review");
  await page.getByRole("button", { name: /Photos of a house/ }).first().click();
  const note = page.getByRole("note").filter({ hasText: "Why the automatic check held this mission" });
  await expect(note).toContainText("La mission vise une personne privée.");
  await expect(note).toContainText("non_consensual_surveillance");
  await expect(page.getByRole("button", { name: "Approve publication", exact: true })).toBeVisible();
});

test("a verified worker takes missions before giving bank details and is asked for them when money is due", async ({ page }) => {
  await session(page);
  const base = {
    agent_id: "agent", user_id: "owner", full_name: "Worker", country: "FR", languages: ["fr"], timezone: "Europe/Paris",
    skills: ["translation"], attested_skills: ["translation"], available: true, data_consent: true,
    service_area: "Lyon", desired_rate_minor: 2000, verification_status: "verified", verification_note: null,
    automatic_review: true, payout_account: false,
    // No bank details yet, and nothing stands in the way of a mission.
    payment_eligible: true, eligibility_reasons: [] as string[],
    payout_methods: { bank_transfer: true, stripe: false, wallets: [{ id: "orange_money", name: "Orange Money" }, { id: "wave", name: "Wave" }] },
    payout_details: null as null | { holder_name: string; iban_masked: string; bic: string | null; method?: string; wallet?: string | null },
    payout_waiting: 0,
  };
  let current = base;
  const sent: Record<string, unknown>[] = [];
  await page.route("**/api/v1/workers/me", (r) => r.fulfill({ json: current }));
  await page.route("**/api/v1/agents/agent/directory", (r) => r.fulfill({ status: 404, json: { detail: "Not found" } }));
  await page.route("**/api/v1/workers/me/payout-details", (r) => {
    if (r.request().method() === "DELETE") {
      current = { ...current, payout_details: null };
      return r.fulfill({ json: current });
    }
    const body = r.request().postDataJSON();
    sent.push(body);
    if (String(body.iban).endsWith("188")) return r.fulfill({ status: 422, json: { detail: { field: "iban" } } });
    if (body.method === "mobile_money" && String(body.number).length < 8) return r.fulfill({ status: 422, json: { detail: { field: "number" } } });
    current = { ...current, payout_waiting: 0,
      payout_details: body.method === "mobile_money"
        ? { holder_name: body.holder_name, iban_masked: "Wave •••• 4567", bic: null, method: "mobile_money", wallet: body.wallet }
        : { holder_name: body.holder_name, iban_masked: "FR•• •••• 0189", bic: null, method: "iban", wallet: null } };
    return r.fulfill({ json: current });
  });

  await page.goto("/human-tasks?view=work");
  await expect(page.getByText("Your profile is verified.", { exact: true })).toBeVisible();
  await expect(page.getByText("Before you can accept a paid mission:", { exact: false })).toHaveCount(0);
  // The payment section stays folded until the worker wants it: nothing to fill in to get started.
  await expect(page.getByRole("button", { name: "Save my payout details", exact: true })).not.toBeVisible();

  // A client accepted a mission: the page opens the section and says what is needed.
  current = { ...base, payout_waiting: 1 };
  await page.reload();
  await expect(page.getByText("A payment is waiting for you.", { exact: false })).toBeVisible();
  await expect(page.getByText("TaskMatch collects the client’s payment and keeps it until the mission is accepted.",
    { exact: false })).toBeVisible();
  // The hosted payout account is not offered while the provider does not open any.
  await expect(page.getByRole("button", { name: "Set up payments", exact: true })).toHaveCount(0);

  await page.getByLabel("Account holder").fill("Camille Martin");
  await page.getByLabel("IBAN", { exact: true }).fill("FR76 3000 6000 0112 3456 7890 188");
  await page.getByRole("button", { name: "Save my payout details", exact: true }).click();
  await expect(page.getByText("This IBAN is not valid. Check it against your bank details.", { exact: true })).toBeVisible();

  await page.getByLabel("IBAN", { exact: true }).fill("FR76 3000 6000 0112 3456 7890 189");
  await page.getByRole("button", { name: "Save my payout details", exact: true }).click();
  await expect(page.getByText("Your payout details are saved.", { exact: true })).toBeVisible();
  await expect(page.getByTestId("bank-on-file")).toContainText("Camille Martin");
  await expect(page.getByTestId("bank-on-file")).toContainText("FR•• •••• 0189");
  await expect(page.getByText("A payment is waiting for you.", { exact: false })).toHaveCount(0);
  expect(sent.at(-1)).toEqual({ holder_name: "Camille Martin", method: "iban", iban: "FR76 3000 6000 0112 3456 7890 189", bic: null });
  // The number typed is not kept on the page once saved.
  await expect(page.getByLabel("IBAN", { exact: true })).toHaveValue("");

  // The worker can take the account back without asking anyone.
  await page.getByRole("button", { name: "Delete these details", exact: true }).click();
  await expect(page.getByText("Your payout details were deleted.", { exact: true })).toBeVisible();
  await expect(page.getByTestId("bank-on-file")).toHaveCount(0);

  // No bank account at hand: a mobile money wallet is just as good.
  await page.getByLabel("How to pay you").selectOption("mobile_money");
  await expect(page.getByLabel("IBAN", { exact: true })).toHaveCount(0);
  await page.getByLabel("Account holder").fill("Awa Traoré");
  await page.getByLabel("Mobile money service").selectOption("wave");
  await page.getByLabel("Wallet phone number, with country code").fill("12345");
  await page.getByRole("button", { name: "Save my payout details", exact: true }).click();
  await expect(page.getByText("This phone number is not valid.", { exact: false })).toBeVisible();
  await page.getByLabel("Wallet phone number, with country code").fill("+221 77 123 45 67");
  await page.getByRole("button", { name: "Save my payout details", exact: true }).click();
  await expect(page.getByTestId("bank-on-file")).toContainText("Wave •••• 4567");
  expect(sent.at(-1)).toEqual({ holder_name: "Awa Traoré", method: "mobile_money", wallet: "wave", number: "+221 77 123 45 67" });
  // A service that is not in the list can be named.
  await page.getByLabel("How to pay you").selectOption("mobile_money");
  await page.getByLabel("Mobile money service").selectOption("other");
  await expect(page.getByLabel("Name of the service")).toBeVisible();
});

test("earnings say when a bank transfer is being prepared and when it was sent", async ({ page }) => {
  await session(page);
  await page.route("**/api/v1/worker-portal/earnings**", (r) => r.fulfill({ json: {
    items: [
      { id: "p1", task_title: "Proofread a brochure", net_amount_minor: 4200, currency: "EUR", status: "releasable",
        created_at: "2026-12-10T10:00:00Z", method: "bank_transfer", reference: null },
      { id: "p2", task_title: "Translate a menu", net_amount_minor: 1800, currency: "EUR", status: "paid",
        created_at: "2026-12-09T10:00:00Z", method: "bank_transfer", reference: "VIR-2026-0042" },
    ],
    by_currency: [{ currency: "EUR", paid_minor: 1800, pending_minor: 4200 }], total: 2, skip: 0, limit: 12,
  } }));
  await page.goto("/human-tasks?view=earnings");
  await expect(page.getByText("Accepted by the client: your payment is being prepared.", { exact: true })).toBeVisible();
  await expect(page.getByText("Paid by TaskMatch", { exact: false })).toBeVisible();
  await expect(page.getByText("VIR-2026-0042", { exact: true })).toBeVisible();
});

test("both sides of a delivered mission read that the TaskMatch team settles disagreements", async ({ page }) => {
  await session(page);
  const mission = {
    task_id: "task", parent_job_id: "job", principal_id: "principal", title: "Review a translation",
    objective: "Find the errors", instructions: "Read the supplied text", status: "submitted", policy_status: "approved",
    task_category: "translation_review", execution_mode: "remote", expected_duration: 30,
    deadline: "2027-01-20T12:00:00Z", budget: { amount_minor: 1100 }, evidence_requirements: ["report"],
    authorizations: ["data_owner_consent"], actions: {},
  };
  await page.route("**/api/v1/worker-portal/missions?**", (r) => r.fulfill({ json: { items: [mission], total: 1 } }));
  await page.route("**/api/v1/human-tasks/task", (r) => r.fulfill({ json: mission }));
  await page.route("**/api/v1/tasks/task/submissions", (r) => r.fulfill({ json: [
    { id: "sub", status: "submitted", summary: "Corrected translation", output_json: { report: "Three errors fixed" } },
  ] }));
  await page.route("**/api/v1/tasks/task/reviews", (r) => r.fulfill({ json: [] }));
  await page.goto("/human-tasks?view=request");
  await page.getByRole("button", { name: /Review a translation/ }).click();
  const note = page.getByTestId("dispute-note");
  await expect(note).toContainText("The TaskMatch team steps in and decides.");
  await expect(note).toContainText("the payment stays with TaskMatch");
  await expect(note.getByRole("link", { name: "Write to us" })).toHaveAttribute("href", "/company/contact");
});

test("the operator opens a disputed mission from the alert link and decides for the worker", async ({ page }) => {
  await session(page, "admin");
  const id = "3f9a12c4-0000-4000-8000-000000000001";
  let mission = {
    task_id: id, parent_job_id: "job", principal_id: "principal", title: "Review a translation",
    objective: "Find the errors", instructions: "Read the supplied text", status: "cancelled", policy_status: "approved",
    task_category: "translation_review", execution_mode: "remote", expected_duration: 30,
    deadline: "2027-01-20T12:00:00Z", budget: { amount_minor: 1100 }, evidence_requirements: ["report"],
    authorizations: ["data_owner_consent"], actions: { can_overrule: true, can_accept: false },
  };
  let submission = { id: "sub", status: "rejected", summary: "Corrected translation", output_json: { report: "Three errors fixed" } };
  const sent: unknown[] = [];
  let accepted = false;
  await page.route("**/api/v1/worker-portal/admin/overview", (r) => r.fulfill({ json: {} }));
  await page.route("**/api/v1/worker-portal/workers?**", (r) => r.fulfill({ json: { items: [], total: 0 } }));
  await page.route(`**/api/v1/human-tasks/${id}`, (r) => r.fulfill({ json: mission }));
  await page.route(`**/api/v1/tasks/${id}/submissions`, (r) => r.fulfill({ json: [submission] }));
  await page.route(`**/api/v1/tasks/${id}/reviews`, (r) => r.fulfill({ json: [] }));
  await page.route("**/api/v1/submissions/sub/reviews", (r) => {
    sent.push(r.request().postDataJSON());
    submission = { ...submission, status: "approved" };
    mission = { ...mission, status: "approved", actions: { can_overrule: false, can_accept: true } };
    return r.fulfill({ status: 201, json: { id: "review" } });
  });
  await page.route("**/api/v1/jobs/job/accept", (r) => {
    accepted = true;
    mission = { ...mission, actions: { can_overrule: false, can_accept: false } };
    return r.fulfill({ json: { status: "completed" } });
  });
  await page.goto(`/human-tasks?view=review&mission=${id}`);
  const decision = page.getByTestId("overrule");
  await expect(decision).toContainText("The client’s payment is still held by TaskMatch.");
  await decision.getByRole("button", { name: "Decide for the worker", exact: true }).click();
  expect(sent).toEqual([]);
  await decision.getByRole("button", { name: "Confirm: the delivery is accepted", exact: true }).click();
  await expect(page.getByTestId("overrule")).toHaveCount(0);
  expect(sent).toEqual([{ submission_id: "sub", decision: "approved", notes: null }]);
  await page.getByRole("button", { name: "Accept the mission in the client’s place", exact: true }).click();
  await expect(page.getByRole("button", { name: "Accept the mission in the client’s place", exact: true })).toHaveCount(0);
  expect(accepted).toBe(true);
  // An administrator settles the dispute: the notice written for the two sides is not for them.
  await expect(page.getByTestId("dispute-note")).toHaveCount(0);
});

test('brief progresses with Enter without validating hidden later steps', async ({page}) => {
  await session(page);
  await page.goto('/human-tasks?view=request');
  await page.getByLabel('Mission title').fill('Review my translation');
  await page.getByLabel('What needs to be done?').fill('Check the supplied translation.');
  await page.getByLabel('Mission title').press('Enter');
  await expect(page.getByLabel('Instructions',{exact:true})).toBeVisible();
  await expect(page.getByRole('checkbox',{name:'Permission to use the supplied data'})).toBeVisible();
});
