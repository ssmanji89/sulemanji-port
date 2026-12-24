/// <reference types="@cloudflare/vitest-pool-workers/types" />

import { env, SELF } from "cloudflare:test";
import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../src/env";
import { createIntakeRoutes } from "../src/routes/intakes";
import type { DiscoveryMessageRequest, GmailClient } from "../src/integrations/gmail";
import { applyWorkerMigrations } from "./helpers/worker-migrations";

const SITE_ORIGIN = "https://www.sulemanji.com";
const testEnv = env as unknown as Env;
/** A Turnstile token that a real visitor could present; the test stubs Cloudflare's answer. */
const VISITOR_TOKEN = "test-pass";
/** The value of TURNSTILE_TEST_BYPASS in these tests; only the nightly check presents it. */
const BYPASS_TOKEN = "nightly-check-token";
/** The request header that authorises the nightly check's cleanup route. */
const CHECK_HEADER = "x-intake-check-token";

const valid = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  contextType: "professional",
  workshopCategory: "finish_ai_built_app",
  problem:
    "I built a booking tool with an AI assistant. It works in the demo but drops bookings.",
  desiredOutcome:
    "Customers can book and pay without me re-entering anything by hand.",
  priorAttempts: "I asked the same assistant to fix it three times.",
  aiToolsUsed: "Lovable and Cursor",
  referralSource: "reddit",
  sanitizedLinks: ["https://github.com/ada/booking-tool"],
  path: "normal",
  termsAccepted: true,
  turnstileToken: VISITOR_TOKEN,
  website: "",
};

describe("intake routes", () => {
  const draftRequests: DiscoveryMessageRequest[] = [];
  const labelCalls: string[] = [];
  const fakeGmail: Pick<
    GmailClient,
    "createDiscoveryThread" | "applyCaseLabels"
  > = {
    createDiscoveryThread: async (request: DiscoveryMessageRequest) => {
      draftRequests.push(request);
      return { draftId: "draft-1", messageId: "message-1", threadId: "thread-1" };
    },
    applyCaseLabels: async (messageId: string) => {
      labelCalls.push(messageId);
    },
  };

  const siteverifyTokens: string[] = [];

  beforeEach(async () => {
    draftRequests.length = 0;
    labelCalls.length = 0;
    siteverifyTokens.length = 0;
    Object.assign(testEnv, {
      TURNSTILE_TEST_BYPASS: BYPASS_TOKEN,
      TURNSTILE_SECRET: "unit-test-secret",
      PUBLIC_OFFER_MODE: "active",
    });
    // Every submission but the nightly check is verified by Cloudflare, as in
    // production; the stub answers for one real-visitor token only.
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        const token = new URLSearchParams(String(init?.body)).get("response");
        siteverifyTokens.push(token ?? "");
        return new Response(JSON.stringify({ success: token === VISITOR_TOKEN }), {
          status: 200,
        });
      }),
    );
    await applyWorkerMigrations(testEnv.DB);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("creates a normal intake and returns only the public case token and next step", async () => {
    const response = await postIntake(valid);

    expect(response.status).toBe(201);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
      SITE_ORIGIN,
    );
    const body = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(
      ["caseToken", "next", "reviewPosition", "reviewWeekOf"].sort(),
    );
    expect(body.next).toBe("normal_queue");
    expect(body.reviewPosition).toBe(1);
    expect(typeof body.caseToken).toBe("string");

    const caseRecord = await testEnv.DB.prepare(
      "SELECT status, path FROM cases WHERE email = ?",
    )
      .bind(valid.email)
      .first<{ status: string; path: string }>();
    expect(caseRecord).toEqual({ status: "normal_queue", path: "normal" });
  });

  it("stores the AI tools used, the referral source and the new category", async () => {
    const response = await postIntake(valid);
    expect(response.status).toBe(201);

    const row = await testEnv.DB.prepare(
      "SELECT workshop_category, ai_tools_used, referral_source FROM intakes",
    ).first<{ workshop_category: string; ai_tools_used: string; referral_source: string }>();

    expect(row).toEqual({
      workshop_category: "finish_ai_built_app",
      ai_tools_used: "Lovable and Cursor",
      referral_source: "reddit",
    });
  });

  it("defaults the two new fields when a client omits them", async () => {
    const { aiToolsUsed, referralSource, ...legacy } = valid;
    const response = await postIntake(legacy);

    expect(response.status).toBe(201);
    const row = await testEnv.DB.prepare(
      "SELECT ai_tools_used, referral_source FROM intakes",
    ).first<{ ai_tools_used: string; referral_source: string }>();
    expect(row).toEqual({ ai_tools_used: "", referral_source: "other" });
  });

  it("persists the selected workshop category", async () => {
    const response = await postIntake({
      ...valid,
      workshopCategory: "dashboard_or_report",
    });

    expect(response.status).toBe(201);
    const intake = await testEnv.DB.prepare(
      "SELECT workshop_category FROM intakes INNER JOIN cases ON cases.id = intakes.case_id WHERE cases.email = ?",
    )
      .bind(valid.email)
      .first<{ workshop_category: string }>();
    expect(intake).toEqual({ workshop_category: "dashboard_or_report" });
  });

  it("defaults missing workshop category for legacy submissions", async () => {
    const { workshopCategory: _workshopCategory, ...legacyInput } = valid;
    const response = await postIntake(legacyInput);

    expect(response.status).toBe(201);
    const intake = await testEnv.DB.prepare(
      "SELECT workshop_category FROM intakes INNER JOIN cases ON cases.id = intakes.case_id WHERE cases.email = ?",
    )
      .bind(valid.email)
      .first<{ workshop_category: string }>();
    expect(intake).toEqual({ workshop_category: "not_sure_other" });
  });

  it("normalizes unknown workshop categories instead of rejecting the intake", async () => {
    const response = await postIntake({
      ...valid,
      workshopCategory: "unsupported_category",
    });

    expect(response.status).toBe(201);
    const intake = await testEnv.DB.prepare(
      "SELECT workshop_category FROM intakes INNER JOIN cases ON cases.id = intakes.case_id WHERE cases.email = ?",
    )
      .bind(valid.email)
      .first<{ workshop_category: string }>();
    expect(intake).toEqual({ workshop_category: "not_sure_other" });
  });

  it("rejects invalid intake input without persistence", async () => {
    const response = await postIntake({ ...valid, name: "A" });

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({ error: "invalid_intake" });
    await expect(caseCount()).resolves.toBe(0);
  });

  it("rejects AI tools text over 300 characters", async () => {
    const response = await postIntake({ ...valid, aiToolsUsed: "x".repeat(301) });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_intake" });
    expect(await caseCount()).toBe(0);
  });

  it("accepts AI tools text of exactly 300 characters", async () => {
    const response = await postIntake({
      ...valid,
      aiToolsUsed: "x".repeat(300),
    });

    expect(response.status).toBe(201);
    expect(await caseCount()).toBe(1);
  });

  it("rejects an unknown referral source", async () => {
    const response = await postIntake({ ...valid, referralSource: "billboard" });
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_intake" });
    expect(await caseCount()).toBe(0);
  });

  it("silently accepts honeypot submissions without persistence", async () => {
    const response = await postIntake({
      ...valid,
      website: "https://spam.example",
    });

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    await expect(caseCount()).resolves.toBe(0);
  });

  it("rejects attachment-like links without persistence", async () => {
    const response = await postIntake({
      ...valid,
      sanitizedLinks: ["https://example.com/context.pdf"],
    });

    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({ error: "invalid_intake" });
    await expect(caseCount()).resolves.toBe(0);
  });

  it("rejects an unverified Turnstile token without persistence", async () => {
    const response = await postIntake({ ...valid, turnstileToken: "bad-token" });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({
      error: "turnstile_failed",
    });
    await expect(caseCount()).resolves.toBe(0);
  });

  it("does not echo arbitrary request origins in CORS responses", async () => {
    const response = await SELF.fetch("https://api.example/v1/intakes", {
      method: "OPTIONS",
      headers: {
        origin: "https://attacker.example",
        "access-control-request-method": "POST",
      },
    });

    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
      SITE_ORIGIN,
    );
  });

  it("rejects mutating requests from arbitrary origins without persistence", async () => {
    const response = await SELF.fetch("https://api.example/v1/intakes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://attacker.example",
      },
      body: JSON.stringify(valid),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "forbidden_origin" });
    await expect(caseCount()).resolves.toBe(0);
  });

  it("rejects mutating requests without an origin header", async () => {
    const response = await SELF.fetch("https://api.example/v1/intakes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(valid),
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "forbidden_origin" });
    await expect(caseCount()).resolves.toBe(0);
  });

  it.each([undefined, "future-value"])(
    "retires intake when public offer mode is %s",
    async (mode) => {
      Object.assign(testEnv, { PUBLIC_OFFER_MODE: mode });
      const request = new Request("https://api.example/v1/intakes", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: SITE_ORIGIN,
        },
        body: "{not-json",
      });

      const app = new Hono<{ Bindings: Env }>();
      app.route("/v1", createIntakeRoutes());
      const response = await app.fetch(request, testEnv);

      expect(response.status).toBe(410);
      await expect(response.json()).resolves.toEqual({
        error: "offer_retired",
        contactUrl: "https://viyu.net/contact-support/contact-us/",
      });
      expect(request.bodyUsed).toBe(false);
      await expect(caseCount()).resolves.toBe(0);
    },
  );

  it("checks origin before returning the retired intake response", async () => {
    Object.assign(testEnv, { PUBLIC_OFFER_MODE: "retired" });
    const response = await SELF.fetch("https://api.example/v1/intakes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://attacker.example",
      },
      body: "{not-json",
    });

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "forbidden_origin" });
    await expect(caseCount()).resolves.toBe(0);
  });

  it("rejects oversized request bodies before persistence", async () => {
    const body = JSON.stringify({
      ...valid,
      problem: "x".repeat(20_000),
    });
    const response = await SELF.fetch("https://api.example/v1/intakes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: SITE_ORIGIN,
        "content-length": String(body.length),
      },
      body,
    });

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({ error: "request_too_large" });
    await expect(caseCount()).resolves.toBe(0);
  });

  it("rejects oversized request bodies without relying on content length", async () => {
    const body = JSON.stringify({
      ...valid,
      problem: "x".repeat(20_000),
    });
    const response = await SELF.fetch("https://api.example/v1/intakes", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: SITE_ORIGIN,
      },
      body,
    });

    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toEqual({ error: "request_too_large" });
    await expect(caseCount()).resolves.toBe(0);
  });

  it("rejects the paid priority path on the public intake", async () => {
    const response = await postIntake({ ...valid, path: "priority" });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "invalid_intake" });
    expect(await caseCount()).toBe(0);
  });

  it("returns only public fields for a submitted case", async () => {
    const created = (await (await postIntake(valid)).json()) as { caseToken: string };

    const response = await SELF.fetch(`https://api.example/v1/cases/${created.caseToken}`);

    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(
      ["closedAt", "contextType", "createdAt", "path", "status", "updatedAt"].sort(),
    );
    expect(body.status).toBe("normal_queue");
  });

  it("keeps a submission above the weekly cap and names the following week", async () => {
    const previous = testEnv.FREE_REVIEW_WEEKLY_CAP;
    Object.assign(testEnv, { FREE_REVIEW_WEEKLY_CAP: "2" });

    try {
      const first = (await (await postIntake(valid)).json()) as {
        reviewPosition: number;
        reviewWeekOf: string;
      };
      await postIntake(valid);
      const thirdResponse = await postIntake(valid);
      const third = (await thirdResponse.json()) as {
        reviewPosition: number;
        reviewWeekOf: string;
      };

      expect(thirdResponse.status).toBe(201);
      expect(first.reviewPosition).toBe(1);
      expect(third.reviewPosition).toBe(3);
      expect(third.reviewWeekOf).not.toBe(first.reviewWeekOf);
      expect(await caseCount()).toBe(3);
    } finally {
      testEnv.FREE_REVIEW_WEEKLY_CAP = previous;
    }
  });

  it("restores the default cap of ten when the variable is blank", async () => {
    const previous = testEnv.FREE_REVIEW_WEEKLY_CAP;
    Object.assign(testEnv, { FREE_REVIEW_WEEKLY_CAP: "" });

    try {
      const firstResponse = await postIntake(valid);
      const first = (await firstResponse.json()) as { reviewWeekOf: string };
      for (let i = 1; i < 10; i += 1) {
        expect((await postIntake(valid)).status).toBe(201);
      }
      const eleventh = (await (await postIntake(valid)).json()) as {
        reviewPosition: number;
        reviewWeekOf: string;
      };

      expect(firstResponse.status).toBe(201);
      expect(eleventh.reviewPosition).toBe(11);
      expect(eleventh.reviewWeekOf).not.toBe(first.reviewWeekOf);
    } finally {
      testEnv.FREE_REVIEW_WEEKLY_CAP = previous;
    }
  });

  it("falls back to ten when the cap variable is malformed", async () => {
    const previous = testEnv.FREE_REVIEW_WEEKLY_CAP;
    testEnv.FREE_REVIEW_WEEKLY_CAP = "2.5";
    try {
      const firstResponse = await postIntake(valid);
      const first = (await firstResponse.json()) as {
        reviewWeekOf: string;
      };
      for (let i = 1; i < 3; i += 1) {
        expect((await postIntake(valid)).status).toBe(201);
      }
      const fourthResponse = await postIntake(valid);
      const fourth = (await fourthResponse.json()) as {
        reviewPosition: number;
        reviewWeekOf: string;
      };
      for (let i = 4; i < 10; i += 1) {
        expect((await postIntake(valid)).status).toBe(201);
      }
      const eleventh = (await (await postIntake(valid)).json()) as { reviewPosition: number };

      expect(firstResponse.status).toBe(201);
      expect(fourthResponse.status).toBe(201);
      expect(fourth.reviewWeekOf).toBe(first.reviewWeekOf);
      expect(eleventh.reviewPosition).toBe(11);
    } finally {
      testEnv.FREE_REVIEW_WEEKLY_CAP = previous;
    }
  });

  it("prepares an acknowledgement draft for the owner and labels its thread", async () => {
    const app = new Hono<{ Bindings: Env }>();
    app.route(
      "/v1",
      createIntakeRoutes({ gmailForEnv: () => fakeGmail }),
    );
    const response = await app.fetch(
      new Request("https://api.example/v1/intakes", {
        method: "POST",
        headers: { "content-type": "application/json", origin: SITE_ORIGIN },
        body: JSON.stringify(valid),
      }),
      testEnv,
    );
    const body = (await response.json()) as {
      reviewPosition: number;
      reviewWeekOf: string;
    };

    expect(response.status).toBe(201);
    expect(draftRequests).toHaveLength(1);
    const draft = draftRequests[0];
    if (!draft) throw new Error("no acknowledgement draft was prepared");
    expect(draft.to).toBe("ada@example.com");
    expect(draft.subject).toBe(
      "Your submission to Suleman Manji: review slot 1",
    );
    expect(draft.bodyText).toContain(
      `Your review slot is ${body.reviewPosition} in the week of ${body.reviewWeekOf}.`,
    );
    expect(draft.bodyText).not.toContain("$");
    expect(labelCalls).toEqual(["message-1"]);
  });

  it("still accepts the intake when the draft cannot be created", async () => {
    const app = new Hono<{ Bindings: Env }>();
    app.route(
      "/v1",
      createIntakeRoutes({
        gmailForEnv: () => ({
          createDiscoveryThread: async () => {
            throw new Error("gmail unavailable");
          },
        }),
      }),
    );
    const response = await app.fetch(
      new Request("https://api.example/v1/intakes", {
        method: "POST",
        headers: { "content-type": "application/json", origin: SITE_ORIGIN },
        body: JSON.stringify(valid),
      }),
      testEnv,
    );

    expect(response.status).toBe(201);
    expect(await caseCount()).toBe(1);
  });

  describe("automated intake check", () => {
    const automated = { ...valid, turnstileToken: BYPASS_TOKEN };

    it("flags a bypass-token submission and prepares no acknowledgement draft", async () => {
      const app = new Hono<{ Bindings: Env }>();
      app.route(
        "/v1",
        createIntakeRoutes({ gmailForEnv: () => fakeGmail }),
      );

      const response = await postIntakeTo(app, automated);
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(201);
      expect(body).toMatchObject({
        automatedCheck: true,
        next: "normal_queue",
        reviewPosition: 1,
      });
      expect(typeof body.caseToken).toBe("string");
      expect(draftRequests).toHaveLength(0);
      expect(labelCalls).toHaveLength(0);
      expect(siteverifyTokens).toHaveLength(0);
      expect(await caseCount()).toBe(1);
      expect(await rowCount("consents")).toBe(0);
    });

    it("does not flag a real visitor's submission", async () => {
      const response = await postIntake(valid);
      const body = (await response.json()) as Record<string, unknown>;

      expect(response.status).toBe(201);
      expect(body).not.toHaveProperty("automatedCheck");
      expect(await rowCount("consents")).toBe(1);
    });

    it("rejects the bypass token when no bypass is configured", async () => {
      Object.assign(testEnv, { TURNSTILE_TEST_BYPASS: undefined });
      const app = new Hono<{ Bindings: Env }>();
      app.route(
        "/v1",
        createIntakeRoutes({ gmailForEnv: () => fakeGmail }),
      );

      const response = await postIntakeTo(app, automated);

      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: "turnstile_failed" });
      expect(draftRequests).toHaveLength(0);
      expect(await caseCount()).toBe(0);
    });

    it("removes its own case on request and answers 204", async () => {
      const created = (await (await postIntake(automated)).json()) as {
        caseToken: string;
      };
      expect((await fetchCase(created.caseToken)).status).toBe(200);

      const response = await deleteIntake(created.caseToken, {
        [CHECK_HEADER]: BYPASS_TOKEN,
      });

      expect(response.status).toBe(204);
      expect(await response.text()).toBe("");
      expect((await fetchCase(created.caseToken)).status).toBe(404);
      expect(await caseCount()).toBe(0);
      expect(await rowCount("intakes")).toBe(0);
      expect(await rowCount("audit_events")).toBe(0);
    });

    it("removes every row that refers to the case, children of children first", async () => {
      const created = (await (await postIntake(automated)).json()) as {
        caseToken: string;
      };
      await insertChildRows(valid.email);

      const response = await deleteIntake(created.caseToken, {
        [CHECK_HEADER]: BYPASS_TOKEN,
      });

      expect(response.status).toBe(204);
      for (const table of [
        "calendar_events",
        "slot_holds",
        "session_quotes",
        "agent_jobs",
        "workflow_events",
        "risk_decisions",
        "artifacts",
        "discovery_state",
        "gmail_threads",
        "credits",
        "payments",
        "intakes",
        "audit_events",
        "cases",
      ]) {
        expect(await rowCount(table), table).toBe(0);
      }
    });

    it("answers 204 again for a case that is already gone", async () => {
      const response = await deleteIntake("no-such-case-token", {
        [CHECK_HEADER]: BYPASS_TOKEN,
      });

      expect(response.status).toBe(204);
    });

    it("refuses the cleanup without the header and keeps the case", async () => {
      const created = (await (await postIntake(automated)).json()) as {
        caseToken: string;
      };

      const headerVariants: Record<string, string>[] = [
        {},
        { [CHECK_HEADER]: "wrong-value" },
      ];
      for (const headers of headerVariants) {
        const response = await deleteIntake(created.caseToken, headers);

        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: "not_found" });
      }
      expect((await fetchCase(created.caseToken)).status).toBe(200);
      expect(await caseCount()).toBe(1);
    });

    it("refuses the cleanup when no bypass is configured, even with the header", async () => {
      const created = (await (await postIntake(automated)).json()) as {
        caseToken: string;
      };
      Object.assign(testEnv, { TURNSTILE_TEST_BYPASS: undefined });

      const response = await deleteIntake(created.caseToken, {
        [CHECK_HEADER]: BYPASS_TOKEN,
      });

      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "not_found" });
      expect(await caseCount()).toBe(1);
    });

    it("leaves a real visitor's case alone because its consent record is kept", async () => {
      const created = (await (await postIntake(valid)).json()) as {
        caseToken: string;
      };

      const response = await deleteIntake(created.caseToken, {
        [CHECK_HEADER]: BYPASS_TOKEN,
      });

      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: "request_failed" });
      expect((await fetchCase(created.caseToken)).status).toBe(200);
      expect(await caseCount()).toBe(1);
      expect(await rowCount("consents")).toBe(1);
    });

    it("frees the review slot once the test row is removed", async () => {
      const automatedResponse = await postIntake(automated);
      const automatedCase = (await automatedResponse.json()) as {
        caseToken: string;
      };
      await deleteIntake(automatedCase.caseToken, { [CHECK_HEADER]: BYPASS_TOKEN });

      const visitor = (await (await postIntake(valid)).json()) as {
        reviewPosition: number;
      };

      expect(visitor.reviewPosition).toBe(1);
    });
  });
});

const postIntake = (body: unknown): Promise<Response> =>
  SELF.fetch("https://api.example/v1/intakes", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: SITE_ORIGIN,
    },
    body: JSON.stringify(body),
  });

const caseCount = async (): Promise<number> => {
  const result = await testEnv.DB.prepare("SELECT COUNT(*) AS count FROM cases").first<{
    count: number;
  }>();
  return result?.count ?? 0;
};

const rowCount = async (table: string): Promise<number> => {
  const result = await testEnv.DB.prepare(`SELECT COUNT(*) AS count FROM ${table}`).first<{
    count: number;
  }>();
  return result?.count ?? 0;
};

const deleteIntake = async (
  caseToken: string,
  headers: Record<string, string> = {},
): Promise<Response> =>
  SELF.fetch(`https://api.example/v1/intakes/${caseToken}`, {
    method: "DELETE",
    headers,
  });

const fetchCase = async (caseToken: string): Promise<Response> =>
  SELF.fetch(`https://api.example/v1/cases/${caseToken}`);

const postIntakeTo = async (
  app: Hono<{ Bindings: Env }>,
  body: unknown,
): Promise<Response> =>
  await app.fetch(
    new Request("https://api.example/v1/intakes", {
      method: "POST",
      headers: { "content-type": "application/json", origin: SITE_ORIGIN },
      body: JSON.stringify(body),
    }),
    testEnv,
  );

/** Adds one row to every table that refers to a case, directly in SQL. */
const insertChildRows = async (email: string): Promise<void> => {
  const caseRow = await testEnv.DB.prepare("SELECT id FROM cases WHERE email = ?")
    .bind(email)
    .first<{ id: string }>();
  const caseId = caseRow?.id;
  if (!caseId) throw new Error("no case to attach child rows to");
  const now = new Date().toISOString();
  const statements: Array<[string, unknown[]]> = [
    [
      `INSERT INTO payments (id, stripe_event_id, case_id, type, processed_at)
       VALUES ('pay-1', 'evt-1', ?, 'checkout_completed', ?)`,
      [caseId, now],
    ],
    [
      `INSERT INTO credits (id, case_id, stripe_checkout_session_id, stripe_payment_intent_id, cents, created_at)
       VALUES ('credit-1', ?, 'cs-1', 'pi-1', 100, ?)`,
      [caseId, now],
    ],
    [
      `INSERT INTO gmail_threads (case_id, gmail_thread_id, created_at)
       VALUES (?, 'thread-1', ?)`,
      [caseId, now],
    ],
    [
      `INSERT INTO discovery_state (case_id, workflow_id, gmail_thread_id, state_json, updated_at)
       VALUES (?, 'wf-1', 'thread-1', '{}', ?)`,
      [caseId, now],
    ],
    [
      `INSERT INTO artifacts (id, case_id, artifact_type, version, body_json, created_at)
       VALUES ('artifact-1', ?, 'blueprint', 1, '{}', ?)`,
      [caseId, now],
    ],
    [
      `INSERT INTO risk_decisions (id, case_id, reasons_json, draft_id, status, created_at)
       VALUES ('risk-1', ?, '[]', 'draft-1', 'held', ?)`,
      [caseId, now],
    ],
    [
      `INSERT INTO workflow_events (id, case_id, workflow_id, event_type, data_json, created_at)
       VALUES ('event-1', ?, 'wf-1', 'step', '{}', ?)`,
      [caseId, now],
    ],
    [
      `INSERT INTO agent_jobs (id, case_id, workflow_id, source_message_id, job_type, status, input_json, created_at)
       VALUES ('job-1', ?, 'wf-1', 'msg-1', 'agent_decision', 'pending', '{}', ?)`,
      [caseId, now],
    ],
    [
      `INSERT INTO session_quotes (
         id, case_id, blueprint_version, credit_id, public_token_hash,
         duration_minutes, total_cents, credit_cents, balance_cents, expires_at, created_at
       ) VALUES ('quote-1', ?, 1, 'credit-1', 'quote-hash', 30, 100, 50, 50, ?, ?)`,
      [caseId, now, now],
    ],
    [
      `INSERT INTO slot_holds (id, quote_id, calendar_id, starts_at, ends_at, status, expires_at, stripe_checkout_session_id, created_at)
       VALUES ('hold-1', 'quote-1', 'primary', ?, ?, 'active', ?, 'cs-2', ?)`,
      [now, now, now, now],
    ],
    [
      `INSERT INTO calendar_events (id, hold_id, calendar_id, starts_at, ends_at, provider_event_id, created_at)
       VALUES ('cal-1', 'hold-1', 'primary', ?, ?, 'provider-1', ?)`,
      [now, now, now],
    ],
  ];
  for (const [sql, bindings] of statements) {
    await testEnv.DB.prepare(sql).bind(...bindings).run();
  }
};
