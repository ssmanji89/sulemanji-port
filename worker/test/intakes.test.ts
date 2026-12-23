/// <reference types="@cloudflare/vitest-pool-workers/types" />

import { env, SELF } from "cloudflare:test";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";
import type { Env } from "../src/env";
import { createIntakeRoutes } from "../src/routes/intakes";
import type { DiscoveryMessageRequest, GmailClient } from "../src/integrations/gmail";

const SITE_ORIGIN = "https://www.sulemanji.com";
const testEnv = env as unknown as Env;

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
  turnstileToken: "test-pass",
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

  beforeEach(async () => {
    draftRequests.length = 0;
    labelCalls.length = 0;
    Object.assign(testEnv, {
      TURNSTILE_TEST_BYPASS: "test-pass",
      PUBLIC_OFFER_MODE: "active",
    });
    await resetDatabase();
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

const resetDatabase = async (): Promise<void> => {
  for (const statement of schemaStatements) {
    await testEnv.DB.prepare(statement).run();
  }
};

const schemaStatements = [
  "DROP TABLE IF EXISTS audit_events",
  "DROP TABLE IF EXISTS consents",
  "DROP TABLE IF EXISTS intakes",
  "DROP TABLE IF EXISTS cases",
  `CREATE TABLE cases (
      id TEXT PRIMARY KEY,
      public_token_hash TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      context_type TEXT NOT NULL,
      path TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      closed_at TEXT
    )`,
  `CREATE TABLE intakes (
      case_id TEXT PRIMARY KEY REFERENCES cases(id),
      workshop_category TEXT NOT NULL DEFAULT 'not_sure_other',
      problem TEXT NOT NULL,
      desired_outcome TEXT NOT NULL,
      prior_attempts TEXT NOT NULL,
      ai_tools_used TEXT NOT NULL DEFAULT '',
      referral_source TEXT NOT NULL DEFAULT 'other',
      sanitized_links_json TEXT NOT NULL,
      redacted_at TEXT
    )`,
  `CREATE TABLE consents (
      id TEXT PRIMARY KEY,
      case_id TEXT NOT NULL REFERENCES cases(id),
      terms_version TEXT NOT NULL,
      accepted_at TEXT NOT NULL,
      evidence_json TEXT NOT NULL
    )`,
  `CREATE TABLE audit_events (
      id TEXT PRIMARY KEY,
      case_id TEXT,
      event_type TEXT NOT NULL,
      data_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`,
  "CREATE INDEX cases_email_created_idx ON cases(email, created_at)",
  "CREATE INDEX cases_status_idx ON cases(status)",
];
