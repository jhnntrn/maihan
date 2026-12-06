// Event shapes:
//   Moment: { id, name, description, time, pictures }
//   Period: same, plus kind: "period", endTime, and optional isBreak.
// Dates are stored as local midnight ISO strings ("2026-09-01T00:00:00").

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function isPeriod(event) {
  return event?.kind === "period" && Boolean(event.endTime);
}

export function isBreak(event) {
  return isPeriod(event) && (Boolean(event.isBreak) || event.mood === "break");
}

// Break styling also applies to a one-day event given the Break mood.
export function looksLikeBreak(event) {
  return isBreak(event) || event?.mood === "break";
}

// A period covers its whole start day through the end of its end day.
export function periodRange(event) {
  const start = new Date(event.time);
  const end = new Date(isPeriod(event) ? event.endTime : event.time);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

export function periodDays(event) {
  const { start, end } = periodRange(event);
  return Math.max(1, Math.round((end - start) / MS_PER_DAY));
}

// Total milliseconds that breaks cover inside [from, to], overlaps merged.
export function breakMsBetween(events, from, to) {
  const ranges = (events || [])
    .filter(isBreak)
    .map(periodRange)
    .map(({ start, end }) => [
      Math.max(start.getTime(), from.getTime()),
      Math.min(end.getTime(), to.getTime()),
    ])
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0]);

  let total = 0;
  let current = null;
  for (const range of ranges) {
    if (current && range[0] <= current[1]) {
      current[1] = Math.max(current[1], range[1]);
    } else {
      if (current) total += current[1] - current[0];
      current = [...range];
    }
  }
  if (current) total += current[1] - current[0];
  return total;
}

const DATE_OPTIONS = { year: "numeric", month: "long", day: "numeric" };

export function formatEventDate(event, locale = "en-US") {
  const start = new Date(event.time);
  if (Number.isNaN(start.getTime())) return "";
  const formatter = new Intl.DateTimeFormat(locale, DATE_OPTIONS);
  if (!isPeriod(event)) return formatter.format(start);

  const end = new Date(event.endTime);
  if (Number.isNaN(end.getTime()) || end <= start) {
    return formatter.format(start);
  }
  return formatter.formatRange
    ? formatter.formatRange(start, end)
    : `${formatter.format(start)} – ${formatter.format(end)}`;
}

export function formatPeriodLength(event) {
  const days = periodDays(event);
  return `${days} day${days === 1 ? "" : "s"}`;
}
