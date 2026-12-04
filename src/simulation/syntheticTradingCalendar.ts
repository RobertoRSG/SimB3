const FALLBACK_DATE = "1970-01-01";
const SAO_PAULO_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Relates a simulation day to a stable synthetic calendar date. The calendar
 * skips weekends after day zero, but deliberately does not claim to reproduce
 * B3 holidays.
 */
export function buildSyntheticTradingDate(createdAt: string, day: number): string {
  const baseDate = parseCreatedAtDate(createdAt);
  let remainingDays = Number.isFinite(day) ? Math.max(0, Math.trunc(day)) : 0;

  while (remainingDays > 0) {
    baseDate.setUTCDate(baseDate.getUTCDate() + 1);
    const weekDay = baseDate.getUTCDay();
    if (weekDay !== 0 && weekDay !== 6) remainingDays -= 1;
  }

  return baseDate.toISOString().slice(0, 10);
}

export function formatSyntheticTradingDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "-";
}

function parseCreatedAtDate(createdAt: string): Date {
  const parsed = new Date(createdAt);
  if (!Number.isFinite(parsed.getTime())) return new Date(`${FALLBACK_DATE}T00:00:00.000Z`);
  const parts = Object.fromEntries(
    SAO_PAULO_DATE_FORMATTER.formatToParts(parsed).map((part) => [part.type, part.value]),
  );
  return new Date(
    Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)),
  );
}
