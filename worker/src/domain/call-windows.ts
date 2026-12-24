export const CALL_TIME_ZONE = "America/Chicago";
export const WEEKDAY_EARLIEST_HOUR = 20;
export const WEEKEND_EARLIEST_HOUR = 9;
/** No call starts at 22:00 or later. */
export const LATEST_START_HOUR = 22;

const formatter = new Intl.DateTimeFormat("en-US", {
  timeZone: CALL_TIME_ZONE,
  hourCycle: "h23",
  weekday: "short",
  hour: "2-digit",
});

/** True when a call may start: weekday evenings from 8 PM, or weekends from 9 AM; never at 10 PM or later. */
export const isWithinCallWindow = (startsAt: Date): boolean => {
  const parts = formatter.formatToParts(startsAt);
  const weekday = parts.find((part) => part.type === "weekday")?.value;
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const weekend = weekday === "Sat" || weekday === "Sun";
  const earliest = weekend ? WEEKEND_EARLIEST_HOUR : WEEKDAY_EARLIEST_HOUR;
  return hour >= earliest && hour < LATEST_START_HOUR;
};
