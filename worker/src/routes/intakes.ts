import { Hono } from "hono";
import { IntakeInput, type CaseStatus } from "../domain/case";
import {
  FREE_REVIEW_WEEKLY_CAP_DEFAULT,
  reviewPlacement,
  weekStartCentral,
} from "../domain/review-window";
import type { Env } from "../env";
import { D1CaseRepository } from "../repositories/cases";
import { verifyTurnstile } from "../security/turnstile";
import type { GmailClient } from "../integrations/gmail";
import { intakeAcknowledgement } from "../domain/intake-ack";

export interface IntakeRouteDependencies {
  gmailForEnv?: (
    env: Env,
  ) =>
    | (Pick<GmailClient, "createDiscoveryThread"> &
      Partial<Pick<GmailClient, "applyCaseLabels">>)
    | null;
}

export const createIntakeRoutes = (dependencies: IntakeRouteDependencies = {}) => {
  const app = new Hono<{ Bindings: Env }>();

  app.post("/intakes", async (c) => {
    if (c.req.header("Origin") !== c.env.SITE_ORIGIN) {
      return c.json({ error: "forbidden_origin" }, 403);
    }

    if (c.env.PUBLIC_OFFER_MODE !== "active") {
      return c.json(
        {
          error: "offer_retired",
          contactUrl: "https://viyu.net/contact-support/contact-us/",
        },
        410,
      );
    }

    const body = await readBoundedJson(c.req.raw);
    if (body === "too_large") {
      return c.json({ error: "request_too_large" }, 413);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return c.json({ error: "invalid_intake" }, 422);
    }
    const rawInput = body as Record<string, unknown>;

    if (typeof rawInput.website === "string" && rawInput.website.length > 0) {
      return c.body(null, 204);
    }

    const parsed = IntakeInput.safeParse(rawInput);
    if (!parsed.success || hasUnsafeContent(parsed.data)) {
      return c.json({ error: "invalid_intake" }, 422);
    }
    if (parsed.data.path === "priority") {
      return c.json({ error: "invalid_intake" }, 422);
    }

    // The nightly check presents TURNSTILE_TEST_BYPASS as its token. Such a
    // submission is a machine probe, not a visitor: it gets no acknowledgement
    // draft and no consent record, so it can be removed again afterwards.
    const isAutomatedCheck = Boolean(
      c.env.TURNSTILE_TEST_BYPASS &&
        parsed.data.turnstileToken === c.env.TURNSTILE_TEST_BYPASS,
    );

    const ip = c.req.header("CF-Connecting-IP");
    const turnstileOk = await verifyTurnstile(
      c.env,
      parsed.data.turnstileToken,
      ip,
    );
    if (!turnstileOk) {
      return c.json({ error: "turnstile_failed" }, 403);
    }

    const repository = new D1CaseRepository(c.env.DB);
    const next = nextStatusForPath(parsed.data.path);
    const created = await repository.createIntakeInStatus(
      parsed.data,
      {
        termsVersion: c.env.TERMS_VERSION,
        acceptedAt: new Date().toISOString(),
        evidence: {
          ip: ip ?? null,
          origin: c.req.header("Origin") ?? null,
          userAgent: c.req.header("User-Agent") ?? null,
        },
      },
      next,
      "case_queued",
      { automatedCheck: isAutomatedCheck },
    );

    const now = new Date();
    // The weekly count includes a test row until the nightly check deletes it,
    // which it does straight after creating it. A test row can therefore hold a
    // free review slot for a moment only, and never across a visitor's request.
    const reviewedThisWeek = await repository.countCasesCreatedSince(
      weekStartCentral(now).toISOString(),
    );
    const cap =
      positiveInteger(c.env.FREE_REVIEW_WEEKLY_CAP) ?? FREE_REVIEW_WEEKLY_CAP_DEFAULT;
    const placement = reviewPlacement(reviewedThisWeek, cap, now);

    const gmail = isAutomatedCheck ? null : dependencies.gmailForEnv?.(c.env);
    if (gmail) {
      let messageId = "";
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
        messageId = thread.messageId;
      } catch (error) {
        console.error("intake_acknowledgement_draft_failed", error);
      }
      if (messageId && gmail.applyCaseLabels) {
        try {
          await gmail.applyCaseLabels(messageId);
        } catch (error) {
          console.error("intake_acknowledgement_label_failed", error);
        }
      }
    }

    return c.json(
      {
        caseToken: created.publicToken,
        next,
        reviewPosition: placement.reviewPosition,
        reviewWeekOf: placement.reviewWeekOf,
        ...(isAutomatedCheck ? { automatedCheck: true } : {}),
      },
      201,
    );
  });

  // Cleanup for the nightly check, which deletes the row it just created. The
  // route answers 404 unless the request carries TURNSTILE_TEST_BYPASS in the
  // header, so its existence is not revealed to anyone else.
  app.delete("/intakes/:token", async (c) => {
    const bypass = c.env.TURNSTILE_TEST_BYPASS;
    if (!bypass || c.req.header("x-intake-check-token") !== bypass) {
      return c.json({ error: "not_found" }, 404);
    }

    const repository = new D1CaseRepository(c.env.DB);
    await repository.deleteByPublicToken(c.req.param("token"));

    return c.body(null, 204);
  });

  app.get("/cases/:token", async (c) => {
    const repository = new D1CaseRepository(c.env.DB);
    const publicCase = await repository.getByPublicToken(c.req.param("token"));

    if (!publicCase) {
      return c.json({ error: "not_found" }, 404);
    }

    return c.json({
      contextType: publicCase.contextType,
      path: publicCase.path,
      status: publicCase.status,
      createdAt: publicCase.createdAt,
      updatedAt: publicCase.updatedAt,
      closedAt: publicCase.closedAt,
    });
  });

  return app;
};

const MAX_INTAKE_BODY_BYTES = 16_384;

const readBoundedJson = async (
  request: Request,
): Promise<unknown | "too_large" | null> => {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && Number(declaredLength) > MAX_INTAKE_BODY_BYTES) {
    return "too_large";
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_INTAKE_BODY_BYTES) {
    return "too_large";
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
};

const nextStatusForPath = (path: IntakeInput["path"]): CaseStatus =>
  path === "priority" ? "checkout_pending" : "normal_queue";

const hasUnsafeContent = (input: IntakeInput): boolean => {
  const linksAreUnsafe = input.sanitizedLinks.some((link) => {
    const url = new URL(link);
    return (
      !["http:", "https:"].includes(url.protocol) ||
      attachmentLikePath.test(url.pathname)
    );
  });

  if (linksAreUnsafe) {
    return true;
  }

  return [
    input.problem,
    input.desiredOutcome,
    input.priorAttempts,
    ...input.sanitizedLinks,
  ].some((value) => credentialLikeText.test(value));
};

const attachmentLikePath =
  /\.(?:7z|csv|doc|docx|gif|heic|jpe?g|mov|mp4|pdf|png|rar|rtf|txt|xls|xlsx|zip)$/i;

const credentialLikeText =
  /\b(?:api[_ -]?key|bearer\s+[a-z0-9._-]+|pass(?:word|wd)?|private[_ -]?key|secret|token)\b/i;

const positiveInteger = (value: string | undefined): number | null => {
  if (!value || !/^\d+$/.test(value.trim())) {
    return null;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};
