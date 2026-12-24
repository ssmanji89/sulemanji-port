import { describe, expect, it } from "vitest";
import { CALL_TIME_ZONE, isWithinCallWindow } from "../src/domain/call-windows";

describe("isWithinCallWindow", () => {
  it("accepts a Saturday at 9 AM in Central time and rejects 7 AM", () => {
    // 2026-12-26 15:00 UTC is Saturday 09:00 in Central time.
    expect(isWithinCallWindow(new Date("2026-12-26T15:00:00Z"))).toBe(true);
    // 2026-12-26 13:00 UTC is Saturday 07:00 in Central time.
    expect(isWithinCallWindow(new Date("2026-12-26T13:00:00Z"))).toBe(false);
  });

  it("accepts a Sunday evening in Central time", () => {
    // 2026-12-28 02:00 UTC is Sunday 20:00 in Central time.
    expect(isWithinCallWindow(new Date("2026-12-28T02:00:00Z"))).toBe(true);
  });

  it("accepts a weekday at 8 PM and rejects 7 PM in Central time", () => {
    // 2026-12-24 02:00 UTC is Wednesday 20:00 in Central time.
    expect(isWithinCallWindow(new Date("2026-12-24T02:00:00Z"))).toBe(true);
    expect(isWithinCallWindow(new Date("2026-12-24T01:00:00Z"))).toBe(false);
  });

  it("rejects a weekday at 10 PM in Central time", () => {
    // 2026-12-24 04:00 UTC is Wednesday 22:00 in Central time.
    expect(isWithinCallWindow(new Date("2026-12-24T04:00:00Z"))).toBe(false);
  });

  it("rejects a weekday afternoon in Central time", () => {
    // 2026-12-23 20:00 UTC is Wednesday 14:00 in Central time.
    expect(isWithinCallWindow(new Date("2026-12-23T20:00:00Z"))).toBe(false);
  });

  it("uses Central time in summer too", () => {
    // 2026-07-08 01:00 UTC is Tuesday 20:00 in Central time (UTC-5).
    expect(isWithinCallWindow(new Date("2026-07-08T01:00:00Z"))).toBe(true);
    expect(CALL_TIME_ZONE).toBe("America/Chicago");
  });

  it("rejects weekend starts before 09:00 and at 22:00 or later", () => {
    // 2026-12-26T14:59:00Z is Saturday 08:59 in Central time.
    expect(isWithinCallWindow(new Date("2026-12-26T14:59:00Z"))).toBe(false);
    // 2026-12-27T04:00:00Z is Saturday 22:00 in Central time.
    expect(isWithinCallWindow(new Date("2026-12-27T04:00:00Z"))).toBe(false);
  });
});
