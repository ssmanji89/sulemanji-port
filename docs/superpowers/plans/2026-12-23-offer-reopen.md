# Reopen the sulemanji.com Paid Offer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reopen the site's intake for a free product review that leads to a price by email, with the approved offer page, a weekly review cap, a prepared acknowledgement email, and call windows limited to evenings and weekends, in one release.

**Architecture:** The Cloudflare Worker behind `api.sulemanji.com` already takes intakes, stores them in D1 and talks to Gmail and Google Calendar. This plan reuses it: two intake fields and a review cap in the Worker, a call-window filter in the calendar adapter, a Gmail acknowledgement draft prepared for Suleman to send, the restored Jekyll offer page, and rewritten build checks. No new service, storage or payment route is added.

**Tech Stack:** TypeScript, Hono, Cloudflare Workers, D1, Gmail API, Google Calendar API, Vitest with `@cloudflare/vitest-pool-workers`, Jekyll, Liquid, browser JavaScript, Python 3 (stdlib verification scripts, `unittest`).

## Global Constraints

- Repository `ssmanji89/sulemanji-port`; production branch `main`. Start from freshly fetched `main`.
- Headline, approved by Suleman on 2026-12-23, used verbatim: "You started an app with AI. I make it work for your business."
- No price appears anywhere on the site. A price is given only in an email after Suleman reviews the submitted product.
- The intake is free. The deposit and paid-session links stay removed. `_config.yml` keeps `priority_discovery_checkout_ready: false`.
- Discussions run by email. Suleman presses send on every email. The Worker creates drafts only and never calls `sendDraft` on the acknowledgement path.
- Calls are scheduled only on Saturdays, Sundays and weekdays after 8 PM America/Chicago.
- Free reviews are capped at 10 a week (weeks start Monday, America/Chicago). A submission above the cap is stored and told its later review week; it is never rejected for that reason.
- The intake asks which AI tools the owner started with and how the owner heard about the offer.
- The generated product is submitted as a link. No file uploads.
- Viyu client names and Viyu internal system names never appear in public pages, repository changes or notes. Suleman's own engagement (Silvertip) may appear, described by what the system lets the owner do.
- Public content follows `docs/PUBLIC-CLAIMS-POLICY.md`. No invented results, testimonials or statistics.
- Keep every private or operational record out of the public repository. Never commit secrets.
- No live change (Worker deploy, remote migration, `PUBLIC_OFFER_MODE`, DNS, Stripe) happens without Suleman's explicit go-ahead for that release. Tasks 1 to 7 are local only.
- Historical paid cases keep their servicing routes: `/work-with-me/quote`, `/work-with-me/thanks` and `/work-with-me/terms` stay reachable.

### Live state observed on 2026-12-23 (read-only probes, no record created)

- `POST https://api.sulemanji.com/v1/intakes` without an `Origin` header returns 403; with `Origin: https://www.sulemanji.com` and an empty body it returns `{"error":"invalid_intake"}` (422), not the 410 `offer_retired` the repository returns. The deployed Worker therefore predates the November retirement code, and its intake is open at the API today.
- `GET https://api.sulemanji.com/v1/readiness` returns `{"mode":"live","ready":true,"missing":[]}`.
- The site is served through Cloudflare (`server: cloudflare`).
- Consequence for the release (Task 8): the current repository Worker code must be deployed for the retirement switches, the new fields and the cap to exist in production. Remote migration state is unknown until read.

---

## File Structure

| File | Responsibility | Change |
|---|---|---|
| `worker/migrations/0009_offer_reopen.sql` | Two new intake columns | Create |
| `worker/src/domain/case.ts` | Intake schema, categories, referral source | Modify |
| `worker/src/repositories/cases.ts` | Store new fields; count intakes in a period | Modify |
| `worker/src/scheduled/retention.ts` | Redact the new free-text field at closure | Modify |
| `worker/src/domain/review-window.ts` | Week start and dates in America/Chicago; review cap logic | Create |
| `worker/src/domain/intake-ack.ts` | Acknowledgement email text | Create |
| `worker/src/domain/call-windows.ts` | Evenings-and-weekends rule for call slots | Create |
| `worker/src/integrations/calendar.ts` | Apply the call-window rule to availability | Modify |
| `worker/src/integrations/gmail.ts` | Export the client type | Modify |
| `worker/src/env.ts` | `FREE_REVIEW_WEEKLY_CAP` | Modify |
| `worker/src/routes/intakes.ts` | New fields, cap, acknowledgement draft | Modify |
| `worker/src/index.ts` | Wire the Gmail factory into intake routes | Modify |
| `worker/wrangler.jsonc` | `PUBLIC_OFFER_MODE`, `TERMS_VERSION`, `FREE_REVIEW_WEEKLY_CAP` | Modify |
| `worker/test/intakes.test.ts`, `worker/test/calendar.test.ts`, `worker/test/review-window.test.ts`, `worker/test/call-windows.test.ts` | Tests | Modify or create |
| `work-with-me.md` | The offer page with the intake form | Rewrite |
| `work-with-me-personal.md`, `work-with-me-priority.md` | Redirects to the offer page | Modify |
| `work-with-me-thanks.md`, `work-with-me-terms.md`, `privacy.md`, `contact.md`, `_data/navigation.yml` | Supporting copy and navigation | Modify |
| `assets/js/work-with-me.js` | Send the new fields | Modify |
| `scripts/verify_work_with_me.py`, `scripts/verify_viyu_positioning.py`, `scripts/verify_portfolio_review.py` | Build checks for the reopened offer | Modify |
| `scripts/tests/test_verify_work_with_me.py` | Unit test for the rewritten check | Create |

---

### Task 1: Intake fields (AI tools used, referral source, new categories)

**Files:**
- Create: `worker/migrations/0009_offer_reopen.sql`
- Modify: `worker/src/domain/case.ts:26-72`
- Modify: `worker/src/repositories/cases.ts:398-455` (the `intakes` INSERT in `createIntakeInStatus`)
- Modify: `worker/src/scheduled/retention.ts:65-76`
- Modify: `worker/test/intakes.test.ts:23-37` (fixture), `:311-336` (inline schema)
- Modify: `worker/src/agent/prompts.ts:5-8` (category lines in the discovery prompt)
- Modify: test fixtures and assertions that name a retired category, in `worker/test/admin.test.ts`, `agent-jobs.test.ts`, `booking.test.ts`, `calendar.test.ts`, `discovery-repository-d1.test.ts`, `payments.test.ts`, `priority-discovery.test.ts`, `retention.test.ts` and `repository/cases.test.ts`

**Interfaces:**
- Produces: `IntakeInput` gains `aiToolsUsed: string` (max 300, default `""`) and `referralSource: "upwork" | "site_article" | "reddit" | "direct_email" | "search" | "other"` (default `"other"`). `WorkshopCategory` becomes `"finish_ai_built_app" | "dashboard_or_report" | "operations_portal_or_erp" | "automation_or_integration" | "not_sure_other"`. `normalizeWorkshopCategory` keeps mapping any other string to `"not_sure_other"`, so rows written before this change still read.

- [ ] **Step 1: Write the failing test**

In `worker/test/intakes.test.ts`, change the fixture and add one test:

```ts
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
```

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd worker && npx vitest run test/intakes.test.ts`
Expected: FAIL. The first new test fails on `no such column: ai_tools_used`; tests that send the old category `github_codebase_review` still pass because `normalizeWorkshopCategory` maps it to `not_sure_other`.

- [ ] **Step 3: Add the migration**

Create `worker/migrations/0009_offer_reopen.sql`:

```sql
ALTER TABLE intakes
  ADD COLUMN ai_tools_used TEXT NOT NULL DEFAULT '';

ALTER TABLE intakes
  ADD COLUMN referral_source TEXT NOT NULL DEFAULT 'other';
```

- [ ] **Step 4: Update the schema in `worker/src/domain/case.ts`**

Replace the category block (lines 26-41) with:

```ts
export const WorkshopCategory = z.enum([
  "finish_ai_built_app",
  "dashboard_or_report",
  "operations_portal_or_erp",
  "automation_or_integration",
  "not_sure_other",
]);
export type WorkshopCategory = z.infer<typeof WorkshopCategory>;
export const WORKSHOP_CATEGORY_LABELS: Record<WorkshopCategory, string> = {
  finish_ai_built_app: "Finish an app built with AI",
  dashboard_or_report: "Dashboard or report over existing data",
  operations_portal_or_erp: "Operations portal, ERP or business process",
  automation_or_integration: "Automation or connection between systems",
  not_sure_other: "Not sure / Other",
};

export const ReferralSource = z.enum([
  "upwork",
  "site_article",
  "reddit",
  "direct_email",
  "search",
  "other",
]);
export type ReferralSource = z.infer<typeof ReferralSource>;
```

Leave `normalizeWorkshopCategory` as it is. In `IntakeInput`, add two lines directly after `priorAttempts`:

```ts
    priorAttempts: z.string().trim().max(3000).default(""),
    aiToolsUsed: z.string().trim().max(300).default(""),
    referralSource: ReferralSource.default("other"),
```

- [ ] **Step 5: Store the fields in `worker/src/repositories/cases.ts`**

In `createIntakeInStatus`, change the `intakes` INSERT and its binds to:

```ts
          `INSERT INTO intakes (
            case_id, workshop_category, problem, desired_outcome,
            prior_attempts, ai_tools_used, referral_source,
            sanitized_links_json, redacted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id,
          parsedInput.workshopCategory,
          parsedInput.problem,
          parsedInput.desiredOutcome,
          parsedInput.priorAttempts,
          parsedInput.aiToolsUsed,
          parsedInput.referralSource,
          JSON.stringify(parsedInput.sanitizedLinks),
          null,
        ),
```

- [ ] **Step 6: Redact the new free-text field in `worker/src/scheduled/retention.ts`**

In the `UPDATE intakes` statement (lines 65-76) add `ai_tools_used = ?,` after `prior_attempts = ?,` and add one more `"[redacted]"` to the `.bind(...)` list so the list reads:

```ts
        .bind("[redacted]", "[redacted]", "[redacted]", "[redacted]", "[]", redactedAt, caseId),
```

- [ ] **Step 7: Update the inline test schema**

In `worker/test/intakes.test.ts` lines 328-336, add two columns to `CREATE TABLE intakes`:

```sql
      CREATE TABLE intakes (
        case_id TEXT PRIMARY KEY REFERENCES cases(id),
        workshop_category TEXT NOT NULL DEFAULT 'not_sure_other',
        problem TEXT NOT NULL,
        desired_outcome TEXT NOT NULL,
        prior_attempts TEXT NOT NULL,
        ai_tools_used TEXT NOT NULL DEFAULT '',
        referral_source TEXT NOT NULL DEFAULT 'other',
        sanitized_links_json TEXT NOT NULL,
        redacted_at TEXT
      ),
```

`intakes.test.ts` is the only test file with an inline `intakes` table. Six other test files apply the migration files through `applyD1Migrations` and also create `agent_jobs` inline: `agent-jobs`, `booking`, `calendar`, `discovery-repository-d1`, `payments` and `retention` (find them with `grep -rn "applyD1Migrations" worker/test`). In each of those six files:

- Add imports for any of the three migrations that are missing and list them in order. For example in `worker/test/calendar.test.ts`, whose list stopped at `0006`:

```ts
import migration0007 from "../migrations/0007_agent_jobs.sql?raw";
import migration0008 from "../migrations/0008_workshop_category.sql?raw";
import migration0009 from "../migrations/0009_offer_reopen.sql?raw";
```

- Append to the list returned by `loadMigrations`:

```ts
    migration("0007_agent_jobs.sql", migration0007),
    migration("0008_workshop_category.sql", migration0008),
    migration("0009_offer_reopen.sql", migration0009),
```

- Add `"agent_jobs",` to the file's reset drop list (the list that already contains `"test_d1_migrations",`), or the applied `0007` fails with `table agent_jobs already exists` on the next reset.

Three further edits the first implementation showed to be necessary:

- Typed intake fixtures in `worker/test/payments.test.ts` and `worker/test/repository/cases.test.ts` must include `aiToolsUsed` and `referralSource`, because the inferred `IntakeInput` type now requires them.
- Every test fixture and assertion that names a retired category (`github_codebase_review`, `ai_business_operations`, `home_personal_automation`) changes to a current category, and the admin label assertion changes to that category's label. `intakes.test.ts`, `discovery-repository-d1.test.ts` and `admin.test.ts` hold the assertions.
- `worker/src/agent/prompts.ts` names the retired categories in `DISCOVERY_SYSTEM_PROMPT`. Replace its four category lines with:

```text
- finish_ai_built_app: ask what the app is for, who uses it, what works in the demo, what breaks with real users (sign-in, who can read whose data, payments), where it runs, and the link to the code.
- dashboard_or_report: ask what decision the dashboard supports, where the data lives today, how often it must refresh, and who reads it.
- operations_portal_or_erp: ask what process the tool supports, the roles involved, handoffs between them, what must keep working, and the business risk if it fails.
- automation_or_integration: ask about the systems involved at a high level, what triggers the work, handoffs, frequency and volume, approval needs, and data sensitivity boundaries.
- not_sure_other: ask generic messy-work triage questions about desired outcome, current process, pain points, tools involved, volume/frequency, and risk boundaries.
```

- The second `intakes` INSERT, in `createIntake` in `worker/src/repositories/cases.ts`, stores the two new fields the same way as `createIntakeInStatus`.

- [ ] **Step 8: Run the Worker checks**

Run: `cd worker && npm run check`
Expected: PASS, `tsc --noEmit` clean, every Vitest file green.

- [ ] **Step 9: Commit**

```bash
git add worker/migrations/0009_offer_reopen.sql worker/src/domain/case.ts worker/src/repositories/cases.ts worker/src/scheduled/retention.ts worker/test
git commit -m "feat(worker): intake fields for AI tools used and referral source"
```

---

### Task 2: Weekly review cap

**Files:**
- Create: `worker/src/domain/review-window.ts`
- Create: `worker/test/review-window.test.ts`
- Modify: `worker/src/repositories/cases.ts` (add one method)
- Modify: `worker/src/env.ts`
- Modify: `worker/src/routes/intakes.ts:53-70`
- Modify: `worker/test/intakes.test.ts`

**Interfaces:**
- Produces: `weekStartCentral(now: Date): Date`, `isoDateCentral(at: Date): string`, `addDays(at: Date, days: number): Date`, `FREE_REVIEW_WEEKLY_CAP_DEFAULT = 10`, `reviewPlacement(countThisWeek: number, cap: number, now: Date): { reviewPosition: number; reviewWeekOf: string; waitlisted: boolean }`, and `D1CaseRepository.countCasesCreatedSince(createdSince: string): Promise<number>`.
- The intake response becomes `{ caseToken, next, reviewPosition, reviewWeekOf }`.

- [ ] **Step 1: Write the failing tests**

Create `worker/test/review-window.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  FREE_REVIEW_WEEKLY_CAP_DEFAULT,
  addDays,
  isoDateCentral,
  reviewPlacement,
  weekStartCentral,
} from "../src/domain/review-window";

describe("weekStartCentral", () => {
  it("returns Monday 00:00 in Central time for a Wednesday", () => {
    // 2026-12-23 14:00 America/Chicago is 20:00 UTC.
    expect(weekStartCentral(new Date("2026-12-23T20:00:00Z")).toISOString()).toBe(
      "2026-12-21T06:00:00.000Z",
    );
  });

  it("treats late Sunday UTC as still Sunday in Central time", () => {
    // 2026-12-28 03:30 UTC is Sunday 2026-12-27 21:30 in Central time.
    expect(isoDateCentral(new Date("2026-12-28T03:30:00Z"))).toBe("2026-12-27");
    expect(weekStartCentral(new Date("2026-12-28T03:30:00Z")).toISOString()).toBe(
      "2026-12-21T06:00:00.000Z",
    );
  });

  it("returns Monday 00:00 Central in summer (UTC-5)", () => {
    // 2026-07-08 15:00 America/Chicago is 20:00 UTC.
    expect(weekStartCentral(new Date("2026-07-08T20:00:00Z")).toISOString()).toBe(
      "2026-07-06T05:00:00.000Z",
    );
  });

  it("returns the correct Monday on both daylight-saving change weeks", () => {
    // 2026-03-09 is the Monday after Central time moves to UTC-5.
    expect(weekStartCentral(new Date("2026-03-09T14:00:00Z")).toISOString()).toBe(
      "2026-03-09T05:00:00.000Z",
    );
    // 2026-11-02 is the Monday after Central time returns to UTC-6.
    expect(weekStartCentral(new Date("2026-11-02T14:00:00Z")).toISOString()).toBe(
      "2026-11-02T06:00:00.000Z",
    );
  });
});

describe("reviewPlacement", () => {
  const now = new Date("2026-12-23T20:00:00Z");

  it("places a case inside the cap in the current week", () => {
    expect(reviewPlacement(4, 10, now)).toEqual({
      reviewPosition: 4,
      reviewWeekOf: "2026-12-21",
      waitlisted: false,
    });
  });

  it("places the last case inside the cap in the current week", () => {
    expect(reviewPlacement(10, 10, now).waitlisted).toBe(false);
  });

  it("places a case above the cap in the following week", () => {
    expect(reviewPlacement(11, 10, now)).toEqual({
      reviewPosition: 11,
      reviewWeekOf: "2026-12-28",
      waitlisted: true,
    });
  });

  it("defaults the cap to ten", () => {
    expect(FREE_REVIEW_WEEKLY_CAP_DEFAULT).toBe(10);
    expect(addDays(new Date("2026-12-21T06:00:00Z"), 7).toISOString()).toBe(
      "2026-12-28T06:00:00.000Z",
    );
  });

  it("names the Monday after a week in which the clocks fall back", () => {
    // The week of 2026-10-26 ends with the clock change on 2026-11-01.
    expect(reviewPlacement(11, 10, new Date("2026-10-29T15:00:00Z")).reviewWeekOf).toBe(
      "2026-11-02",
    );
    // The week of 2026-03-30 begins with the clock change on 2026-03-29.
    expect(reviewPlacement(11, 10, new Date("2026-04-02T15:00:00Z")).reviewWeekOf).toBe(
      "2026-04-06",
    );
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd worker && npx vitest run test/review-window.test.ts`
Expected: FAIL with `Cannot find module '../src/domain/review-window'`.

- [ ] **Step 3: Implement `worker/src/domain/review-window.ts`**

```ts
export const REVIEW_TIME_ZONE = "America/Chicago";
export const FREE_REVIEW_WEEKLY_CAP_DEFAULT = 10;

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  weekday: number; // Monday is 0, Sunday is 6.
  hour: number;
  minute: number;
  second: number;
}

const zonedParts = (at: Date): ZonedParts => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: REVIEW_TIME_ZONE,
    hourCycle: "h23",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const value = (type: string): number =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    weekday: WEEKDAYS.indexOf(
      parts.find((part) => part.type === "weekday")?.value ?? "Mon",
    ),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
};

/** The instant at which the current week began: Monday 00:00 in Central time. */
export const weekStartCentral = (now: Date): Date => {
  const parts = zonedParts(now);
  const wallClockAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day - parts.weekday,
  );
  const observed = zonedParts(new Date(wallClockAsUtc));
  const observedAsUtc = Date.UTC(
    observed.year,
    observed.month - 1,
    observed.day,
    observed.hour,
    observed.minute,
    observed.second,
  );
  return new Date(wallClockAsUtc - (observedAsUtc - wallClockAsUtc));
};

export const isoDateCentral = (at: Date): string => {
  const parts = zonedParts(at);
  const month = String(parts.month).padStart(2, "0");
  const day = String(parts.day).padStart(2, "0");
  return `${parts.year}-${month}-${day}`;
};

export const addDays = (at: Date, days: number): Date =>
  new Date(at.getTime() + days * 86_400_000);

/**
 * The Monday after the week that begins at `weekStart`. Built from the wall
 * date, not by adding hours, so the week clocks fall back still ends on a Monday.
 */
export const nextWeekStartCentral = (weekStart: Date): Date => {
  const parts = zonedParts(weekStart);
  const wallClockAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day + 7);
  const observed = zonedParts(new Date(wallClockAsUtc));
  const observedAsUtc = Date.UTC(
    observed.year,
    observed.month - 1,
    observed.day,
    observed.hour,
    observed.minute,
    observed.second,
  );
  return new Date(wallClockAsUtc - (observedAsUtc - wallClockAsUtc));
};

export interface ReviewPlacement {
  reviewPosition: number;
  reviewWeekOf: string;
  waitlisted: boolean;
}

/**
 * `countThisWeek` includes the case just created, so it is also the review position.
 */
export const reviewPlacement = (
  countThisWeek: number,
  cap: number,
  now: Date,
): ReviewPlacement => {
  const weekStart = weekStartCentral(now);
  const waitlisted = countThisWeek > cap;
  return {
    reviewPosition: countThisWeek,
    reviewWeekOf: isoDateCentral(
      waitlisted ? nextWeekStartCentral(weekStart) : weekStart,
    ),
    waitlisted,
  };
};
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd worker && npx vitest run test/review-window.test.ts`
Expected: PASS, 7 tests.

- [ ] **Step 5: Add the repository count**

In `worker/src/repositories/cases.ts`, add this method to the `D1CaseRepository` class directly above `async getByPublicToken` (line 497):

```ts
  async countCasesCreatedSince(createdSince: string): Promise<number> {
    const result = await this.db
      .prepare("SELECT COUNT(*) AS count FROM cases WHERE created_at >= ?")
      .bind(createdSince)
      .first<{ count: number }>();
    return result?.count ?? 0;
  }
```

- [ ] **Step 6: Add the environment variable**

In `worker/src/env.ts`, add after `PUBLIC_OFFER_MODE?: string;`:

```ts
  FREE_REVIEW_WEEKLY_CAP?: string;
```

- [ ] **Step 7: Write the failing route test**

In `worker/test/intakes.test.ts`, update the existing success test's expected body and add a cap test. Replace the `toEqual({ ... })` in "creates a normal intake and returns only the public case token and next step" with:

```ts
    const body = (await response.json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(
      ["caseToken", "next", "reviewPosition", "reviewWeekOf"].sort(),
    );
    expect(body.next).toBe("normal_queue");
    expect(body.reviewPosition).toBe(1);
    expect(typeof body.caseToken).toBe("string");
```

and add:

```ts
  it("keeps a submission above the weekly cap and names the following week", async () => {
    Object.assign(testEnv, { FREE_REVIEW_WEEKLY_CAP: "2" });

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
  });

  it("restores the default cap of ten when the variable is blank", async () => {
    Object.assign(testEnv, { FREE_REVIEW_WEEKLY_CAP: "" });

    for (let i = 0; i < 10; i += 1) {
      expect((await postIntake(valid)).status).toBe(201);
    }
    const eleventh = (await (await postIntake(valid)).json()) as {
      reviewPosition: number;
    };

    expect(eleventh.reviewPosition).toBe(11);
  });
```

- [ ] **Step 8: Run the tests to verify they fail**

Run: `cd worker && npx vitest run test/intakes.test.ts`
Expected: FAIL on the two new tests and on the updated success test (`reviewPosition` missing).

- [ ] **Step 9: Apply the cap in `worker/src/routes/intakes.ts`**

Add imports at the top:

```ts
import {
  FREE_REVIEW_WEEKLY_CAP_DEFAULT,
  reviewPlacement,
  weekStartCentral,
} from "../domain/review-window";
```

Replace lines 70 (`return c.json({ caseToken: created.publicToken, next }, 201);`) with:

```ts
    const now = new Date();
    const reviewedThisWeek = await repository.countCasesCreatedSince(
      weekStartCentral(now).toISOString(),
    );
    const cap = positiveInteger(c.env.FREE_REVIEW_WEEKLY_CAP) ?? FREE_REVIEW_WEEKLY_CAP_DEFAULT;
    const placement = reviewPlacement(reviewedThisWeek, cap, now);

    return c.json(
      {
        caseToken: created.publicToken,
        next,
        reviewPosition: placement.reviewPosition,
        reviewWeekOf: placement.reviewWeekOf,
      },
      201,
    );
```

Add this helper at the bottom of `worker/src/routes/intakes.ts`, and use one `now` for both the count and the placement so a submission at the Monday boundary cannot draw on two different weeks:

```ts
const positiveInteger = (value: string | undefined): number | null => {
  if (!value || !/^\d+$/.test(value.trim())) {
    return null;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};
```

An unset, blank or malformed variable falls back to the default.

- [ ] **Step 10: Run the Worker checks**

Run: `cd worker && npm run check`
Expected: PASS.

- [ ] **Step 11: Commit**

```bash
git add worker/src/domain/review-window.ts worker/src/repositories/cases.ts worker/src/env.ts worker/src/routes/intakes.ts worker/test
git commit -m "feat(worker): cap free reviews at ten a week"
```

---

### Task 3: Acknowledgement draft in Gmail

**Files:**
- Create: `worker/src/domain/intake-ack.ts`
- Modify: `worker/src/integrations/gmail.ts:29-32` (export a type)
- Modify: `worker/src/routes/intakes.ts:7-9` and the block added in Task 2
- Modify: `worker/src/index.ts:26`
- Modify: `worker/test/intakes.test.ts`

**Interfaces:**
- Produces: `createIntakeRoutes(dependencies?: { gmailForEnv?: (env: Env) => GmailClient | null })`. `GmailClient` is `ReturnType<typeof createGmailClient>`. `intakeAcknowledgement(input: AcknowledgementInput): DiscoveryMessageRequest`.

- [ ] **Step 1: Write the failing tests**

In `worker/test/intakes.test.ts` add a fake client and two tests. At the top of the file add:

```ts
import { createIntakeRoutes } from "../src/routes/intakes";
import type { DiscoveryMessageRequest } from "../src/integrations/gmail";
```

The file already imports `createIntakeRoutes`; keep one import. Inside `describe("intake routes")` add:

```ts
  const draftRequests: DiscoveryMessageRequest[] = [];
  const labelCalls: string[] = [];
  const fakeGmail = {
    createDiscoveryThread: async (request: DiscoveryMessageRequest) => {
      draftRequests.push(request);
      return { draftId: "draft-1", messageId: "message-1", threadId: "thread-1" };
    },
    applyCaseLabels: async (messageId: string) => {
      labelCalls.push(messageId);
    },
  };
```

and the tests:

```ts
  it("prepares an acknowledgement draft for the owner and labels its thread", async () => {
    const app = new Hono<{ Bindings: Env }>();
    app.route(
      "/v1",
      createIntakeRoutes({ gmailForEnv: () => fakeGmail as never }),
    );
    const response = await app.request("/v1/intakes", {
      method: "POST",
      headers: { "content-type": "application/json", origin: SITE_ORIGIN },
      body: JSON.stringify(valid),
    });

    expect(response.status).toBe(201);
    expect(draftRequests).toHaveLength(1);
    expect(draftRequests[0].to).toBe("ada@example.com");
    expect(draftRequests[0].subject).toBe(
      "Your submission to Suleman Manji: review slot 1",
    );
    expect(draftRequests[0].bodyText).toContain("week of 20");
    expect(draftRequests[0].bodyText).not.toContain("$");
    expect(labelCalls).toEqual(["message-1"]);
  });

  it("still accepts the intake when the draft cannot be created", async () => {
    const app = new Hono<{ Bindings: Env }>();
    app.route(
      "/v1",
      createIntakeRoutes({
        gmailForEnv: () =>
          ({
            createDiscoveryThread: async () => {
              throw new Error("gmail unavailable");
            },
          }) as never,
      }),
    );
    const response = await app.request("/v1/intakes", {
      method: "POST",
      headers: { "content-type": "application/json", origin: SITE_ORIGIN },
      body: JSON.stringify(valid),
    });

    expect(response.status).toBe(201);
    expect(await caseCount()).toBe(1);
  });
```

The `Hono` import already exists in this test file.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd worker && npx vitest run test/intakes.test.ts`
Expected: FAIL with a TypeScript error: `createIntakeRoutes` accepts no arguments.

- [ ] **Step 3: Export the client type**

In `worker/src/integrations/gmail.ts`, directly under `createGmailClient` (line 32) add:

```ts
export type GmailClient = ReturnType<typeof createGmailClient>;
```

- [ ] **Step 4: Create `worker/src/domain/intake-ack.ts`**

```ts
import type { DiscoveryMessageRequest } from "../integrations/gmail";

export interface AcknowledgementInput {
  caseId: string;
  to: string;
  name: string;
  reviewPosition: number;
  reviewWeekOf: string;
  waitlisted: boolean;
}

export const intakeAcknowledgement = (
  input: AcknowledgementInput,
): DiscoveryMessageRequest => {
  const when = input.waitlisted
    ? `The reviews for this week are full, so yours is slot ${input.reviewPosition} in the week of ${input.reviewWeekOf}.`
    : `Your review slot is ${input.reviewPosition} in the week of ${input.reviewWeekOf}.`;

  return {
    caseId: input.caseId,
    to: input.to,
    subject: `Your submission to Suleman Manji: review slot ${input.reviewPosition}`,
    bodyText: [
      `Hello ${input.name},`,
      "",
      "Thank you. Your description and your link were received.",
      "",
      when,
      "The review is free. If the work fits, you receive a price by email before anything is charged.",
      "If anything must change before then, reply to this email.",
      "",
      "Calls are by appointment, on evenings and weekends.",
      "Do not send passwords, keys or customer data. If something was shared that should not have been, say so in your reply.",
      "",
      "Suleman Manji",
    ].join("\n"),
  };
};
```

The draft contains no price, as the global constraint requires.

- [ ] **Step 5: Wire the draft into the route**

In `worker/src/routes/intakes.ts` add:

```ts
import type { GmailClient } from "../integrations/gmail";
import { intakeAcknowledgement } from "../domain/intake-ack";

export interface IntakeRouteDependencies {
  gmailForEnv?: (env: Env) => GmailClient | null;
}
```

Change the factory signature to:

```ts
export const createIntakeRoutes = (dependencies: IntakeRouteDependencies = {}) => {
```

Between the `const placement = reviewPlacement(...)` statement added in Task 2 and the `return c.json(...)` that follows it, insert:

```ts
    const gmail = dependencies.gmailForEnv?.(c.env);
    if (gmail) {
      try {
        const thread = await gmail.createDiscoveryThread(
          intakeAcknowledgement({
            caseId: created.id,
            to: parsed.data.email,
            name: parsed.data.name,
            reviewPosition: placement.reviewPosition,
            reviewWeekOf: placement.reviewWeekOf,
            waitlisted: placement.waitlisted,
          }),
        );
        await gmail.applyCaseLabels(thread.messageId);
      } catch (error) {
        console.error("intake_acknowledgement_draft_failed", error);
      }
    }
```

The route never calls `sendDraft`, so the acknowledgement stays a draft until Suleman sends it. In `worker/src/index.ts` change line 26 to:

```ts
app.route(
  "/v1",
  createIntakeRoutes({
    gmailForEnv: (env) =>
      env.GMAIL_CLIENT_ID
        ? createGmailClient({
            clientId: env.GMAIL_CLIENT_ID,
            clientSecret: env.GMAIL_CLIENT_SECRET,
            refreshToken: env.GMAIL_REFRESH_TOKEN,
            sender: env.GMAIL_SENDER,
            labelId: env.GMAIL_CLINIC_LABEL,
          })
        : null,
  }),
);
```

and add at the top of `index.ts`:

```ts
import { createGmailClient } from "./integrations/gmail";
```

- [ ] **Step 6: Run the Worker checks**

Run: `cd worker && npm run check`
Expected: PASS, including "prepares an acknowledgement draft for the owner" with `review slot 1` and "still accepts the intake when the draft cannot be created".

- [ ] **Step 7: Commit**

```bash
git add worker/src/domain/intake-ack.ts worker/src/integrations/gmail.ts worker/src/routes/intakes.ts worker/src/index.ts worker/test/intakes.test.ts
git commit -m "feat(worker): prepare an acknowledgement draft for each intake"
```

---

### Task 4: Call windows limited to evenings and weekends

**Files:**
- Create: `worker/src/domain/call-windows.ts`
- Create: `worker/test/call-windows.test.ts`
- Modify: `worker/src/integrations/calendar.ts:54-81`
- Modify: `worker/src/routes/quotes.ts:57-61`

**Interfaces:**
- Produces: `isWithinCallWindow(startsAt: Date): boolean`. It is true on Saturday or Sunday, or when the hour in America/Chicago is 20 or later.

- [ ] **Step 1: Write the failing tests**

Create `worker/test/call-windows.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { CALL_TIME_ZONE, isWithinCallWindow } from "../src/domain/call-windows";

describe("isWithinCallWindow", () => {
  it("accepts a Saturday morning in Central time", () => {
    // 2026-12-26 15:00 UTC is Saturday 09:00 in Central time.
    expect(isWithinCallWindow(new Date("2026-12-26T15:00:00Z"))).toBe(true);
  });

  it("accepts a Sunday evening in Central time", () => {
    // 2026-12-27 02:00 UTC is Saturday 20:00; 2026-12-28 02:00 UTC is Sunday 20:00.
    expect(isWithinCallWindow(new Date("2026-12-28T02:00:00Z"))).toBe(true);
  });

  it("accepts a weekday at 8 PM and rejects 7 PM in Central time", () => {
    expect(isWithinCallWindow(new Date("2026-12-24T02:00:00Z"))).toBe(true);
    expect(isWithinCallWindow(new Date("2026-12-24T01:00:00Z"))).toBe(false);
  });

  it("rejects a weekday afternoon in Central time", () => {
    expect(isWithinCallWindow(new Date("2026-12-23T20:00:00Z"))).toBe(false);
  });

  it("uses Central time in summer too", () => {
    // 2026-07-08 01:00 UTC is Tuesday 20:00 in Central time (UTC-5).
    expect(isWithinCallWindow(new Date("2026-07-08T01:00:00Z"))).toBe(true);
    expect(CALL_TIME_ZONE).toBe("America/Chicago");
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd worker && npx vitest run test/call-windows.test.ts`
Expected: FAIL with `Cannot find module '../src/domain/call-windows'`.

- [ ] **Step 3: Create `worker/src/domain/call-windows.ts`**

```ts
export const CALL_TIME_ZONE = "America/Chicago";
export const CALL_WEEKDAY_EARLIEST_HOUR = 20;

/** True on Saturday or Sunday, or on a weekday at or after 8 PM in Central time. */
export const isWithinCallWindow = (startsAt: Date): boolean => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CALL_TIME_ZONE,
    hourCycle: "h23",
    weekday: "short",
    hour: "2-digit",
  }).formatToParts(startsAt);
  const weekday = parts.find((part) => part.type === "weekday")?.value;
  const hour = Number(parts.find((part) => part.type === "hour")?.value);

  if (weekday === "Sat" || weekday === "Sun") {
    return true;
  }
  return hour >= CALL_WEEKDAY_EARLIEST_HOUR;
};
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd worker && npx vitest run test/call-windows.test.ts`
Expected: PASS, 5 tests.

- [ ] **Step 5: Write the failing calendar test**

In `worker/test/calendar.test.ts`, add this test inside the same `describe` block as the existing test that builds an adapter with a `fakeFetch` (around line 36):

```ts
  it("offers only evening and weekend start times", async () => {
    const fakeFetch = (async (url: URL | RequestInfo, init?: RequestInit) => {
      if (String(url) === "https://oauth2.googleapis.com/token") {
        return Response.json({ access_token: "access_token", expires_in: 3600 });
      }
      return Response.json({ calendars: { primary: { busy: [] } } });
    }) as typeof fetch;

    const calendar = createGoogleCalendarAdapter(
      { clientId: "client", clientSecret: "secret", refreshToken: "refresh" },
      fakeFetch,
    );

    const windows = await calendar.listAvailability({
      calendarId: "primary",
      durationMinutes: 60,
      from: "2026-12-21T06:00:00.000Z", // Monday 00:00 in Central time.
      to: "2026-12-22T06:00:00.000Z", // Tuesday 00:00 in Central time.
    });

    expect(windows.map((window) => window.startsAt)).toEqual([
      "2026-12-22T02:00:00.000Z", // Monday 20:00
      "2026-12-22T03:00:00.000Z", // Monday 21:00
      "2026-12-22T04:00:00.000Z", // Monday 22:00
      "2026-12-22T05:00:00.000Z", // Monday 23:00
    ]);
  });
```

- [ ] **Step 6: Run the test to verify it fails**

Run: `cd worker && npx vitest run test/calendar.test.ts`
Expected: FAIL. The adapter returns all 24 free hours of that Monday, not the four evening starts.

- [ ] **Step 7: Apply the rule in the adapter**

In `worker/src/integrations/calendar.ts` add at the top:

```ts
import { isWithinCallWindow } from "../domain/call-windows";
```

and change the loop condition in `listAvailability` from

```ts
      if (!overlapsBusy(startsAt, endsAt, busy)) {
```

to

```ts
      if (isWithinCallWindow(cursor) && !overlapsBusy(startsAt, endsAt, busy)) {
```

- [ ] **Step 8: Widen the booking search so weekend slots appear**

In `worker/src/routes/quotes.ts` line 61 change `14 * 86_400_000` to `21 * 86_400_000`. With roughly two usable hours per weekday plus weekends, 14 days can yield too few start times; 21 days keeps the twelve-window cap reachable.

- [ ] **Step 9: Run the Worker checks**

Run: `cd worker && npm run check`
Expected: PASS. If an existing calendar test asserted daytime windows, update its expected start times to the evening and weekend starts the rule allows.

- [ ] **Step 10: Commit**

```bash
git add worker/src/domain/call-windows.ts worker/src/integrations/calendar.ts worker/src/routes/quotes.ts worker/test/calendar.test.ts worker/test/call-windows.test.ts
git commit -m "feat(worker): limit offered call times to evenings and weekends"
```

---

### Task 5: Worker switches for the reopened offer

**Files:**
- Modify: `worker/wrangler.jsonc:13-25`

- [ ] **Step 1: Change the variables**

Set these three values in `vars` and leave every other value as it is:

```jsonc
		"PUBLIC_OFFER_MODE": "active",
		"TERMS_VERSION": "2026-12-23",
		"FREE_REVIEW_WEEKLY_CAP": "10",
```

- [ ] **Step 2: Confirm the retirement branch is still tested**

Run: `cd worker && npx vitest run test/intakes.test.ts test/payments.test.ts`
Expected: PASS. The tests set `PUBLIC_OFFER_MODE` themselves, so they cover both `active` and `retired`; the `retired` branch in `routes/intakes.ts` and `routes/payments.ts` stays in the code as the switch to turn the offer off again.

- [ ] **Step 3: Commit**

```bash
git add worker/wrangler.jsonc
git commit -m "chore(worker): switch the public offer back on"
```

---

### Task 6: The offer page and supporting pages

**Files:**
- Rewrite: `work-with-me.md`
- Modify: `work-with-me-personal.md`, `work-with-me-priority.md` (front matter only)
- Modify: `work-with-me-thanks.md`, `work-with-me-terms.md`, `privacy.md`, `contact.md`, `_data/navigation.yml`
- Modify: `assets/js/work-with-me.js:18-33`

**Interfaces:**
- Produces: the form posts to `{{ site.work_with_me_api_base }}/v1/intakes` with the Task 1 fields and reads `reviewPosition` and `reviewWeekOf` from the response.

- [ ] **Step 1: Write `work-with-me.md`**

```markdown
---
layout: default
title: "Finish the app you started with AI"
description: "You started an app with an AI tool. Suleman Manji reviews it, fixes what will break with real users, puts it online on your accounts and hands it back. Free review, price by email."
permalink: /work-with-me/
work_with_me_form: true
hero_eyebrow: Independent practice
hero_title: "You started an app with AI. I make it work for your business."
hero_lede: "I review what you built, fix what will break with real users, put it online on your own accounts, and hand it back with plain instructions."
---

## What gets finished

- An operations portal for a team still working from spreadsheets.
- A dashboard over data the business already has.
- A booking, order or payment tool that works for real customers.

## How it works

1. Describe what you have and share a link to it. The review is free.
2. I read it and reply by email. If the work fits, that email gives you a price. Nothing is charged before you agree to it.
3. If you go ahead, the work happens in your own repository and accounts, and you receive a written summary of what changed and how it was tested.

Discussions happen by email. Calls are by appointment, on evenings and weekends.

## Who does the work

I am Suleman Manji, a services engineer with a background in identity, security and business systems. This is my own practice, separate from my employer. I build with AI coding agents and review every change before it reaches you. One example: a reservation and operations platform for an adventure club, built this way under my review.

## What not to send

Do not send passwords, keys, tokens or customer data. A link to the code is enough. Do not upload files here.

<form id="work-with-me-intake" class="intake-form" data-endpoint="{{ site.work_with_me_api_base }}/v1/intakes">
  <label class="form-field">Name <input name="name" required minlength="2" maxlength="120" autocomplete="name"></label>
  <label class="form-field">Email <input name="email" type="email" required maxlength="254" autocomplete="email"></label>
  <input type="hidden" name="contextType" value="professional">
  <fieldset class="workshop-category-choice"><legend>What are you finishing?</legend>
    <label><input type="radio" name="workshopCategory" value="finish_ai_built_app" checked> <strong>Finish an app built with AI</strong></label>
    <label><input type="radio" name="workshopCategory" value="dashboard_or_report"> <strong>Dashboard or report over existing data</strong></label>
    <label><input type="radio" name="workshopCategory" value="operations_portal_or_erp"> <strong>Operations portal, ERP or business process</strong></label>
    <label><input type="radio" name="workshopCategory" value="automation_or_integration"> <strong>Automation or connection between systems</strong></label>
    <label><input type="radio" name="workshopCategory" value="not_sure_other"> <strong>Not sure / Other</strong></label>
  </fieldset>
  <label class="form-field">What does your business do, and what must work first? <textarea name="problem" required minlength="40" maxlength="6000"></textarea></label>
  <label class="form-field">What would a finished result let you do? <textarea name="desiredOutcome" required minlength="20" maxlength="3000"></textarea></label>
  <label class="form-field">Which AI tools did you start with? <textarea name="aiToolsUsed" maxlength="300"></textarea></label>
  <label class="form-field">Link to what you built (repository or live address) <textarea name="sanitizedLinks" maxlength="2000" required></textarea></label>
  <label class="form-field">What have you tried so far? <textarea name="priorAttempts" maxlength="3000"></textarea></label>
  <label class="form-field">How did you hear about this?
    <select name="referralSource">
      <option value="search">Search or an AI answer</option>
      <option value="upwork">Upwork</option>
      <option value="reddit">Reddit</option>
      <option value="site_article">An article on this site</option>
      <option value="direct_email">An email from Suleman</option>
      <option value="other">Other</option>
    </select>
  </label>
  <input type="hidden" name="path" value="normal">
  <label><input type="checkbox" name="termsAccepted" required> I accept the <a href="/work-with-me/terms">service terms</a> and <a href="/privacy">privacy notice</a>.</label>
  <input name="website" class="honeypot" tabindex="-1" autocomplete="off" aria-hidden="true">
  <input name="turnstileToken" type="hidden">
  <div class="turnstile-field">
    <div class="cf-turnstile" data-sitekey="{{ site.turnstile_site_key }}" data-size="flexible" data-callback="onWorkWithMeTurnstile" data-expired-callback="onWorkWithMeTurnstileExpired" data-error-callback="onWorkWithMeTurnstileExpired"></div>
  </div>
  <p id="intake-status" class="form-status" role="status" aria-live="polite"></p>
  <button class="btn btn-primary" type="submit">Describe what you have</button>
</form>

Free reviews are limited to ten a week. If this week is full, your submission is held for the following week and the confirmation tells you which week.
```

Check before committing: `site.turnstile_site_key`, `site.work_with_me_api_base` and `site.email` exist in `_config.yml` (the July page used all three). The claim "I build with AI coding agents and review every change" and the adventure-club example are limited to what the Silvertip work supports; add no client name, price or result.

- [ ] **Step 2: Point the two retired routes at the offer page**

In `work-with-me-personal.md` replace the front matter with:

```yaml
---
layout: default
title: "Personal project intake has moved"
description: "Personal project intake has moved. Continue to the current offer page."
permalink: /work-with-me/personal/
noindex: true
sitemap: false
redirect_target: "/work-with-me/"
redirect_title: "Personal project intake has moved"
redirect_label: "Work with me"
---
```

In `work-with-me-priority.md` replace the front matter with:

```yaml
---
layout: default
title: "Priority discovery has moved"
description: "Priority discovery has moved. Continue to the current offer page."
permalink: /work-with-me/priority/
noindex: true
sitemap: false
redirect_target: "/work-with-me/"
redirect_title: "Priority discovery has moved"
redirect_label: "Work with me"
---
```

In `_includes/head-custom.html` line 4 add `/work-with-me/` to the `reviewed_redirects` list so the list reads `"/work/,/about/#background,/about/#interests,/contact/,/work-with-me/"`.

- [ ] **Step 3: Update the thank-you page**

Replace the body of `work-with-me-thanks.md` with:

```markdown
# Request received

Your description and link were submitted.

The review is free and runs in order, up to ten a week. You receive an email with your review slot and the week it falls in. If the work fits, that email gives you a price; nothing is charged before you agree to it.

Do not send passwords, keys, attachments or customer data in reply. A link to the code is enough.
```

Keep its front matter unchanged.

- [ ] **Step 4: Rewrite the terms for the free review and keep the old terms below**

In `work-with-me-terms.md` replace everything from `Version: 2026-07-11` through the sentence `These terms cover the Work With Me intake, normal review, and Priority Discovery path.` with the block below, then add the heading `## Previous version: 2026-07-11` directly before the existing `## Priority Discovery deposit` heading so the old terms stay available for paid cases from July:

```markdown
Version: 2026-12-23

These terms cover the free intake and review offered at /work-with-me/.

## Free review

- The intake and the review of the product you link to are free.
- I look at up to ten new submissions a week, in the order received. If a week is full, your submission is held for the following week and the confirmation tells you which week.
- A review ends with an email. If the work fits, that email gives a price for the work you agree to. You pay nothing unless you accept it in writing.
- No result, launch date or outcome is promised by the review.
- Do not send passwords, keys, tokens or customer data. A link to the code is enough. I do not accept attachments through the intake.

## If you go ahead

- Paid work starts only after you accept a written price.
- The work happens in your own repository and accounts. You own the code and the data.
- You receive a written summary of what changed and how it was tested.

## Contact

Questions about these terms go to <a href="mailto:{{ site.email | escape }}">this address</a>.
```

- [ ] **Step 5: Update the privacy notice**

In `privacy.md` line 12 replace the sentence `New Work With Me intake is not available.` with `New Work With Me intake is available at /work-with-me/ and collects the fields shown on that form: name, email, what the business does, which AI tools were used, a link to the product and how the visitor heard about the offer.`

- [ ] **Step 6: Add the offer to navigation and Contact**

In `_data/navigation.yml` add before the Contact entry:

```yaml
- title: Work with me
  url: /work-with-me/
```

In `contact.md` add a third article inside `<section class="contact-options">` after the Viyu article:

```html
  <article class="contact-option"><p class="kicker">Finish an app built with AI</p><h2>Work with Suleman directly</h2><p>Suleman's own practice reviews, finishes and hosts apps that owners started with AI tools. The first review is free.</p><a class="btn btn-primary" href="/work-with-me/">Describe what you have</a></article>
```

- [ ] **Step 7: Send the new fields from the browser**

In `assets/js/work-with-me.js` add two lines directly after the `sanitizedLinks:` line in `serializeIntake`:

```js
      aiToolsUsed: String(formData.get("aiToolsUsed") || "").trim(),
      referralSource: String(formData.get("referralSource") || "other"),
```

Change the redirect line to pass the review slot to the thank-you page:

```js
          window.location.assign(`/work-with-me/thanks?case=${encodeURIComponent(result.caseToken)}&slot=${encodeURIComponent(result.reviewPosition)}&week=${encodeURIComponent(result.reviewWeekOf)}`);
```

- [ ] **Step 8: Build and look at the page**

Run: `bundle exec jekyll build && grep -c 'work-with-me-intake' _site/work-with-me/index.html`
Expected: `1`. Open `_site/work-with-me/index.html` in a browser and confirm the form, the Turnstile widget and the navigation entry render.

- [ ] **Step 9: Commit**

```bash
git add work-with-me.md work-with-me-personal.md work-with-me-priority.md work-with-me-thanks.md work-with-me-terms.md privacy.md contact.md _data/navigation.yml _includes/head-custom.html assets/js/work-with-me.js
git commit -m "feat(site): restore the offer page with a free review intake"
```

---

### Task 7: Rewrite the build checks for the active offer

**Files:**
- Modify: `scripts/verify_work_with_me.py`
- Modify: `scripts/verify_viyu_positioning.py:11-34`, `:58-71`
- Modify: `scripts/verify_portfolio_review.py:145-152`
- Create: `scripts/tests/test_verify_work_with_me.py`

**Interfaces:**
- Produces: `verify_work_with_me.py` exposes `check_offer_site(site_dir: Path) -> list[str]` so it can be unit-tested on a small fake `_site`.

- [ ] **Step 1: Write the failing test**

Create `scripts/tests/test_verify_work_with_me.py`:

```python
import importlib.util
import tempfile
import unittest
from pathlib import Path


REPO = Path(__file__).resolve().parents[2]
SCRIPT = REPO / "scripts" / "verify_work_with_me.py"


def load():
    spec = importlib.util.spec_from_file_location("verify_work_with_me", SCRIPT)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


OFFER = """<!doctype html><html><head><title>Finish the app</title></head><body>
<form id="work-with-me-intake" data-endpoint="https://api.sulemanji.com/v1/intakes"></form>
<script src="/assets/js/work-with-me.js"></script>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script>
</body></html>"""

REDIRECT = """<!doctype html><html><head><meta http-equiv="refresh" content="0; url=/work-with-me/">
<meta name="robots" content="noindex,follow"></head><body><a href="/work-with-me/">Work with me</a></body></html>"""


class OfferSiteChecks(unittest.TestCase):
    def setUp(self):
        self.module = load()
        self.root = Path(tempfile.mkdtemp())
        self.site = self.root / "_site"

    def write(self, route, html):
        path = self.site / route.strip("/") / "index.html"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(html, encoding="utf-8")

    def test_passes_for_an_active_offer(self):
        self.write("/work-with-me/", OFFER)
        for route in ("/work-with-me/personal/", "/work-with-me/priority/"):
            self.write(route, REDIRECT)
        self.assertEqual(self.module.check_offer_site(self.site), [])

    def test_fails_when_the_offer_page_is_missing_the_form(self):
        self.write("/work-with-me/", "<html><body>moved</body></html>")
        failures = self.module.check_offer_site(self.site)
        self.assertTrue(any("intake form" in failure for failure in failures))

    def test_fails_when_a_retired_route_still_has_a_form(self):
        self.write("/work-with-me/", OFFER)
        self.write("/work-with-me/priority/", OFFER)
        failures = self.module.check_offer_site(self.site)
        self.assertTrue(any("personal" in failure or "priority" in failure for failure in failures))


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `python3 -m unittest scripts.tests.test_verify_work_with_me -v`
Expected: ERROR with `AttributeError: ... has no attribute 'check_offer_site'`.

- [ ] **Step 3: Rewrite `scripts/verify_work_with_me.py`**

Replace the whole file with:

```python
#!/usr/bin/env python3
"""Verify the active offer page while retaining the servicing return pages."""
from html.parser import HTMLParser
from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]
OFFER_ROUTE = "work-with-me"
MOVED_ROUTES = ("work-with-me/personal", "work-with-me/priority")
SERVICING_ROUTES = ("work-with-me/quote", "work-with-me/thanks", "work-with-me/terms")


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.forms = 0
        self.scripts = []
        self.meta_refresh = []
        self.robots = []
        self.links = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "form":
            self.forms += 1
        elif tag == "script" and attrs.get("src"):
            self.scripts.append(attrs.get("src"))
        elif tag == "meta":
            if attrs.get("http-equiv", "").lower() == "refresh":
                self.meta_refresh.append(attrs.get("content", ""))
            if attrs.get("name", "").lower() == "robots":
                self.robots.append(attrs.get("content", ""))


def load(site_dir, route):
    path = site_dir / route.strip("/") / "index.html"
    if not path.exists():
        return None
    return Page(path.read_text(encoding="utf-8"))


def check_offer_site(site_dir: Path):
    failures = []

    offer = load(site_dir, OFFER_ROUTE)
    if offer is None:
        failures.append(f"{OFFER_ROUTE}: offer page is missing")
    else:
        if offer.forms < 1:
            failures.append(f"{OFFER_ROUTE}: intake form is missing")
        if not any("work-with-me.js" in src for src in offer.scripts):
            failures.append(f"{OFFER_ROUTE}: intake script is missing")
        if not any("turnstile" in src for src in offer.scripts):
            failures.append(f"{OFFER_ROUTE}: Turnstile script is missing")
        if offer.meta_refresh:
            failures.append(f"{OFFER_ROUTE}: offer page still redirects")
        if any("noindex" in value for value in offer.robots):
            failures.append(f"{OFFER_ROUTE}: offer page must be indexed")

    for route in MOVED_ROUTES:
        page = load(site_dir, route)
        if page is None:
            failures.append(f"{route}: compatibility route is missing")
            continue
        if page.forms:
            failures.append(f"{route}: retired intake form remains")
        if any("work-with-me.js" in src or "turnstile" in src for src in page.scripts):
            failures.append(f"{route}: retired intake scripts remain")
        if not any("/work-with-me/" in value for value in page.meta_refresh):
            failures.append(f"{route}: reviewed redirect to /work-with-me/ is missing")
        if not any("noindex" in value for value in page.robots):
            failures.append(f"{route}: noindex control is missing")

    for route in SERVICING_ROUTES:
        page = load(site_dir, route)
        if page is None:
            failures.append(f"{route}: obligation servicing route is missing")

    sitemap = site_dir / "sitemap.xml"
    if sitemap.exists():
        text = sitemap.read_text(encoding="utf-8")
        if f"<loc>https://www.sulemanji.com/{OFFER_ROUTE}/</loc>" not in text:
            failures.append(f"{OFFER_ROUTE}: offer page is missing from the sitemap")
        for route in (*MOVED_ROUTES, *SERVICING_ROUTES):
            if f"<loc>https://www.sulemanji.com/{route}" in text:
                failures.append(f"{route}: retired or servicing route is promoted in sitemap")

    return failures


def main():
    failures = check_offer_site(ROOT / "_site")
    if failures:
        print("Offer verification failed:")
        for failure in failures:
            print(f"- {failure}")
        return 1

    print("Offer verification passed: the offer page is active and servicing routes remain.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
```

- [ ] **Step 4: Run the unit test to verify it passes**

Run: `python3 -m unittest scripts.tests.test_verify_work_with_me -v`
Expected: OK, 3 tests.

- [ ] **Step 5: Extend the Viyu positioning check**

In `scripts/verify_viyu_positioning.py` add two entries to `PUBLIC_FILES`:

```python
    ROOT / "work-with-me.md",
    ROOT / "work-with-me-terms.md",
```

Add one required line to `REQUIRED_BY_FILE`:

```python
    "work-with-me.md": [
        "This is my own practice, separate from my employer",
    ],
```

Leave `FORBIDDEN`, `FORBIDDEN_PATTERNS` and every existing required phrase as they are. The existing required sentences (the Viyu role on the home and about pages, "Business delivery is through Viyu" in the service-operations case) remain true.

- [ ] **Step 6: Update the portfolio review check**

In `scripts/verify_portfolio_review.py` replace lines 145-152 with:

```python
        if route == '/work-with-me/':
            check(len(doc.elements('form')) >= 1, route, 'offer route has the intake form')
            check(any('work-with-me.js' in a.get('src', '') for a in doc.elements('script')), route, 'offer route loads the intake script')
            check(doc.meta('robots') != ['noindex,follow'], route, 'offer route is indexable')
            check(not any(a.get('http-equiv', '').lower() == 'refresh' for a in doc.elements('meta')), route, 'offer route does not redirect')
        if route in ('/work-with-me/personal/', '/work-with-me/priority/'):
            check(not doc.elements('form'), route, 'moved admission route has no form')
            check(not any('work-with-me.js' in a.get('src', '') or 'turnstile' in a.get('src', '') for a in doc.elements('script')), route, 'moved admission route has no intake scripts')
            check(doc.meta('robots') == ['noindex,follow'], route, 'moved admission route is noindex')
            check(any(a.get('http-equiv', '').lower() == 'refresh' for a in doc.elements('meta')), route, 'compatibility redirect is present')
        if route in ('/work-with-me/quote', '/work-with-me/thanks', '/work-with-me/terms'):
            check(doc.meta('robots') == ['noindex,follow'], route, 'obligation servicing route is noindex')
```

- [ ] **Step 7: Run every site check**

Run:

```bash
bundle exec jekyll build
python3 scripts/verify_work_with_me.py
python3 scripts/verify_viyu_positioning.py
python3 scripts/verify_portfolio_review.py
python3 scripts/verify_discovery.py
python3 -m unittest discover -s scripts/tests
```

Expected: each verify script prints its passed line and exits 0; unittest reports OK. If `verify_portfolio_review.py` reports the offer page's robots value in a different form than `noindex,follow`, read the meta tag it found and compare against what the Contact page produces for an indexable page.

- [ ] **Step 8: Commit**

```bash
git add scripts/verify_work_with_me.py scripts/verify_viyu_positioning.py scripts/verify_portfolio_review.py scripts/tests/test_verify_work_with_me.py
git commit -m "test(site): verify the active offer instead of its retirement"
```

---

### Task 8: Full local verification and pull request

**Files:** none new.

- [ ] **Step 1: Run the complete local suite**

Run from the repository root:

```bash
npm ci --prefix worker
npm run check --prefix worker
npm run db:migrate:local --prefix worker
bundle exec jekyll build
python3 scripts/verify_work_with_me.py
python3 scripts/verify_viyu_positioning.py
python3 scripts/verify_portfolio_review.py
python3 scripts/verify_discovery.py
python3 scripts/verify_public_safety.py
python3 -m unittest discover -s scripts/tests
bash scripts/check_site_release.sh
```

Expected: every command exits 0. The local migration command ends with `0009_offer_reopen.sql` applied.

- [ ] **Step 2: Submit the intake once against a local Worker**

Run `npm run dev --prefix worker` in a second terminal, then:

```bash
curl -s -X POST http://localhost:8787/v1/intakes \
  -H 'Origin: https://www.sulemanji.com' -H 'content-type: application/json' \
  -d '{"name":"Local Test","email":"local@example.com","contextType":"professional","workshopCategory":"finish_ai_built_app","problem":"A booking tool built with an AI assistant drops bookings.","desiredOutcome":"Customers can book without me re-entering anything.","priorAttempts":"","aiToolsUsed":"Lovable","referralSource":"other","sanitizedLinks":["https://github.com/example/booking"],"path":"normal","termsAccepted":true,"turnstileToken":"local","website":""}'
```

Expected: HTTP 201 with a JSON body containing `"next":"normal_queue"`, `"reviewPosition":1` and `"reviewWeekOf"`. If the local environment requires a Turnstile token, set `TURNSTILE_TEST_BYPASS=local` in `worker/.dev.vars` and use `local` as the token, as the Worker tests do.

- [ ] **Step 3: Open the pull request**

Push the branch and open a pull request against `main` with this plan's Global Constraints as the description. The release in Task 9 waits for Suleman's review of that pull request.

---

### Task 9: Release (only on Suleman's explicit go-ahead)

**Files:** none in the repository. These steps change production.

- [ ] **Step 1: Record the remote migration and open-case state (read-only)**

Run from `worker/`:

```bash
npx wrangler d1 migrations list DB --remote
npx wrangler d1 execute DB --remote --command "SELECT status, COUNT(*) AS n FROM cases GROUP BY status"
```

Expected to learn: which migrations are unapplied (at least `0009`, possibly `0008`) and how many cases sit in an open status. Record the counts in the pull request, with no personal data. Separately, Suleman checks Stripe Dashboard for Checkout sessions still open from July. If any open paid case exists, it keeps its servicing routes; nothing in this release removes them.

- [ ] **Step 2: Apply the remote migration**

Run: `npm run db:migrate:remote --prefix worker`
Expected: `0008` and `0009` (whichever were unapplied) applied, no error.

- [ ] **Step 3: Deploy the Worker**

Run: `npm run deploy --prefix worker`
Expected: a deployed script version and printed variables that include `PUBLIC_OFFER_MODE: "active"`, `TERMS_VERSION: "2026-12-23"` and `FREE_REVIEW_WEEKLY_CAP: "10"`. The secrets listed in `worker/README.md` must already exist in the deployed Worker; if `npm run deploy` reports missing bindings, stop and bring the list to Suleman.

- [ ] **Step 4: Verify the deployed Worker**

Run:

```bash
curl -s https://api.sulemanji.com/v1/readiness
curl -s -X POST https://api.sulemanji.com/v1/intakes -H 'Origin: https://www.sulemanji.com' -H 'content-type: application/json' -d '{}'
```

Expected: readiness `ready: true`; the empty intake returns `{"error":"invalid_intake"}` (422). An empty body creates no record.

- [ ] **Step 5: Publish the site**

Publish through the path the repository documents for a production release in `docs/redesign/2026-11-25/EXECUTION.md`, from the merged commit on `main`. Expected: the production deployment matches the merged commit.

- [ ] **Step 6: Verify what a visitor sees**

Run:

```bash
curl -sL https://www.sulemanji.com/work-with-me/ | grep -c 'work-with-me-intake'
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://www.sulemanji.com/work-with-me/personal/
curl -sL https://www.sulemanji.com/work-with-me/personal/ | grep -c 'href="/work-with-me/"'
python3 scripts/smoke_work_with_me_live.py
```

Expected: `1`; a redirect status pointing at `/work-with-me/`; `1`; the smoke script exits 0. Open `https://www.sulemanji.com/work-with-me/` on a phone, read the headline at rendered size, and submit one real test intake with a throwaway address, then confirm a draft appears in Gmail and is not sent.

- [ ] **Step 7: Record the release**

Add a dated release note to `docs/redesign/2026-11-25/EXECUTION.md` stating the merged commit, the Worker deployment, the applied migrations and the live check results, with no personal data.

**Rollback:** set `"PUBLIC_OFFER_MODE": "retired"` in `worker/wrangler.jsonc`, run `npm run deploy --prefix worker`, and revert the site commit through the same publication path. The new columns stay in the database and are harmless.

---

## Amendments made during implementation (2026-12-23)

- **Task 1:** see the corrected Step 7 (reset drop lists, typed fixtures, retired categories, the discovery prompt, and the second `intakes` INSERT).
- **Task 2:** `weekStartCentral` and its helper were corrected in Step 3 (the offset term must include hour, minute and second), and Step 1 gained a daylight-saving test.
- **Task 6:** `_config.yml` still listed `assets/js/work-with-me.js` under `exclude`, left over from the retirement. Remove that line, or the offer page references a script that is not built. Commit it as `fix(site): build the intake script into the site`.
- **Task 7:** the `load` helper also reads a page Jekyll writes as a flat file (`work-with-me/quote.html`); the test setup writes the three servicing pages; the retired-route test asserts the specific "retired intake form remains" failure; and `scripts/tests/test_redesign.py` is updated for the new navigation label and the reopened privacy sentence.
- **Local build:** this machine has only Ruby 2.6, and `jekyll build` fails on `_data/content-catalog.yml` before writing `_site`. The site build and every check that reads `_site` run in GitHub Actions (Ruby 3.1) when the branch is opened as a pull request. Use `/opt/homebrew/bin/python3.11` for the Python checks; the system Python 3.9 cannot import part of the suite.
- **Call windows, decision of 2026-12-23 after review:** a call may start on weekdays from 20:00 and before 22:00 Central time, and on Saturday or Sunday from 09:00 and before 22:00. Without the latest-start hour, the first twelve offered slots filled with overnight Saturday hours. The booking route (`POST /quotes/:token/holds`) also enforces the rule and answers 409 `slot_unavailable` outside it.
- **Site copy after review:** the privacy notice is dated 2026-12-23 and describes the open intake; the Contact page names Suleman's own practice next to the Viyu route; the thank-you redirect carries no unused parameters; and `verify_work_with_me.py` keeps the paid-case servicing checks (the quote page's script, and a visible link to the offer page on the moved routes).
- **Task 3, after implementation:** the `GmailClient` class is exported directly instead of adding a type alias (the alias collided with the class name); the acknowledgement tests call `app.fetch(request, testEnv)` and guard the possibly undefined draft before reading it; the intake wiring passes a fetch with a five-second `AbortSignal` so a slow Gmail cannot hold the response; and the waitlisted acknowledgement carries its own subject.
- **Claims policy:** `docs/PUBLIC-CLAIMS-POLICY.md` section 1 still records the 2026-11-25 decision that retired the intake. It needs an owner-decision paragraph dated 2026-12-23 that reopens it, or the document and the site disagree. Suleman reviews that wording in the pull request.

## Self-review

- Spec coverage: headline (Task 6), no price on site (Task 6 copy and the Task 3 draft text), free intake with price after review (Tasks 2, 3, 6), AI tools and referral source (Tasks 1, 6), product as a link (Task 6 form, 16 KB body limit unchanged), email-only discussion with Suleman sending (Task 3 creates drafts only), call windows (Task 4), ten reviews a week with later-week placement (Task 2, Task 6 copy), one complete release (Task 9), Viyu lines kept and client names absent (Task 7 keeps the existing required phrases; the positioning check gains the offer page).
- Placeholders: every step shows its code or the exact edit to make. Where an instruction depends on the state of a file (which migrations a test file already lists, how the site publishes its sitemap), the step says what to check and what to do in each case.
- Unknowns named in the plan rather than guessed: the remote migration state (Task 9 Step 1), whether the deployed Worker still holds its secrets (Task 9 Step 3), and the site's production publication path, which Task 9 Step 5 takes from the repository's own execution record.
- Names checked across tasks: `reviewPlacement`, `weekStartCentral`, `countCasesCreatedSince`, `FREE_REVIEW_WEEKLY_CAP`, `isWithinCallWindow`, `intakeAcknowledgement`, `gmailForEnv`, `aiToolsUsed`, `referralSource`, `check_offer_site`.
