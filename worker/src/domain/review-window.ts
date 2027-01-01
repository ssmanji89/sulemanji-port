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
  // This projects a single cohort. It does not reserve slots across cohorts.
  // Treat Monday as a civil date so DST cannot shift it back to Sunday.
  const weekOffset = Math.floor((Math.max(1, countThisWeek) - 1) / cap);
  const monday = new Date(isoDateCentral(weekStart) + "T00:00:00Z");
  monday.setUTCDate(monday.getUTCDate() + 7 * weekOffset);
  return {
    reviewPosition: countThisWeek,
    reviewWeekOf: monday.toISOString().slice(0, 10),
    waitlisted: weekOffset > 0,
  };
};
