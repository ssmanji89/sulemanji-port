import { applyD1Migrations, type D1Migration } from "cloudflare:test";
import migration0001 from "../../migrations/0001_cases.sql?raw";
import migration0002 from "../../migrations/0002_priority_discovery.sql?raw";
import migration0003 from "../../migrations/0003_payment_workflow_idempotency.sql?raw";
import migration0004 from "../../migrations/0004_automation_state.sql?raw";
import migration0005 from "../../migrations/0005_booking_retention.sql?raw";
import migration0006 from "../../migrations/0006_launch_review_and_quotes.sql?raw";
import migration0007 from "../../migrations/0007_agent_jobs.sql?raw";
import migration0008 from "../../migrations/0008_workshop_category.sql?raw";
import migration0009 from "../../migrations/0009_offer_reopen.sql?raw";

/**
 * Rebuilds the test database from the real migration files, so tests run
 * against the same tables, triggers and foreign keys as production.
 */
export const applyWorkerMigrations = async (
  db: D1Database,
): Promise<void> => {
  for (const table of [
    "test_d1_migrations",
    ...Object.values(MIGRATION_TABLES).flat().reverse(),
  ]) {
    await db.prepare(`DROP TABLE IF EXISTS ${table}`).run();
  }
  await applyD1Migrations(
    db,
    [
      migration("0001_cases.sql", migration0001),
      migration("0002_priority_discovery.sql", migration0002),
      migration("0003_payment_workflow_idempotency.sql", migration0003),
      migration("0004_automation_state.sql", migration0004),
      migration("0005_booking_retention.sql", migration0005),
      migration("0006_launch_review_and_quotes.sql", migration0006),
      migration("0007_agent_jobs.sql", migration0007),
      migration("0008_workshop_category.sql", migration0008),
      migration("0009_offer_reopen.sql", migration0009),
    ],
    "test_d1_migrations",
  );
};

/** Every table the migrations create, grouped so the list stays readable. */
const MIGRATION_TABLES = {
  bookkeeping: ["automation_state", "offer_counters"],
  cases: ["cases"],
  caseChildren: [
    "intakes",
    "consents",
    "audit_events",
    "payments",
    "credits",
    "gmail_threads",
    "discovery_state",
    "artifacts",
    "risk_decisions",
    "workflow_events",
    "agent_jobs",
  ],
  booking: ["calendar_events", "slot_holds", "session_quotes"],
} as const;

const migration = (name: string, text: string): D1Migration => ({
  name,
  queries: splitSql(text),
});

const splitSql = (text: string): string[] => {
  const queries: string[] = [];
  let current = "";
  let inTrigger = false;

  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (/^CREATE\s+TRIGGER\b/i.test(trimmed)) {
      inTrigger = true;
    }

    current += `${line}\n`;

    if (inTrigger) {
      if (/^END;$/i.test(trimmed)) {
        queries.push(current.trim());
        current = "";
        inTrigger = false;
      }
      continue;
    }

    if (trimmed.endsWith(";")) {
      queries.push(current.trim().slice(0, -1).trim());
      current = "";
    }
  }

  if (current.trim()) queries.push(current.trim());
  return queries;
};
