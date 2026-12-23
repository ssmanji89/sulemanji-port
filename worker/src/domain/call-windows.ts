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
