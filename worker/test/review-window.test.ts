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

  it("names the Monday after a week in which the clocks fall back", () => {
    // The week of 2026-10-26 ends with the clock change on 2026-11-01.
    expect(reviewPlacement(11, 10, new Date("2026-10-29T15:00:00Z")).reviewWeekOf).toBe(
      "2026-11-02",
    );
  });

  it("defaults the cap to ten", () => {
    expect(FREE_REVIEW_WEEKLY_CAP_DEFAULT).toBe(10);
    expect(addDays(new Date("2026-12-21T06:00:00Z"), 7).toISOString()).toBe(
      "2026-12-28T06:00:00.000Z",
    );
  });
});

describe("multi-week review placement for one arrival cohort", () => {
  it("preserves the original ordinal across year boundaries", () => {
    const friday = new Date("2027-01-01T20:39:38Z");
    for (const [position, monday] of [
      [10, "2026-12-28"], [11, "2027-01-04"], [20, "2027-01-04"],
      [21, "2027-01-11"], [31, "2027-01-18"],
    ] as const) {
      expect(reviewPlacement(position, 10, friday)).toEqual({
        reviewPosition: position,
        reviewWeekOf: monday,
        waitlisted: position > 10,
      });
    }
  });

  it("advances civil weeks across both Chicago clock changes with a custom cap", () => {
    expect(reviewPlacement(5, 2, new Date("2026-02-26T14:00:00Z")).reviewWeekOf).toBe("2026-03-09");
    expect(reviewPlacement(5, 2, new Date("2026-10-22T14:00:00Z")).reviewWeekOf).toBe("2026-11-02");
  });
});
