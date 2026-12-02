import "server-only";

const YMD_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const YM_REGEX = /^\d{4}-\d{2}$/;

export function isValidYmd(value: string): boolean {
  if (!YMD_REGEX.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidYm(value: string): boolean {
  if (!YM_REGEX.test(value)) {
    return false;
  }
  const [, m] = value.split("-").map(Number);
  return m >= 1 && m <= 12;
}

export function parseYmd(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatYmd(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(ymd: string, days: number): string {
  const dt = parseYmd(ymd);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatYmd(dt);
}

export function diffDays(laterYmd: string, earlierYmd: string): number {
  const ms = parseYmd(laterYmd).getTime() - parseYmd(earlierYmd).getTime();
  return Math.floor(ms / 86_400_000);
}

export function getMonthKey(ymd: string): string {
  return ymd.slice(0, 7);
}

export function addMonthsToYm(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function lastDayOfMonth(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m, 0));
  return formatYmd(dt);
}

export function addMonthsKeepingDay(ymd: string, monthsDelta: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const targetFirst = new Date(Date.UTC(y, m - 1 + monthsDelta, 1));
  const targetYear = targetFirst.getUTCFullYear();
  const targetMonth = targetFirst.getUTCMonth();
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDay);
  return formatYmd(new Date(Date.UTC(targetYear, targetMonth, clampedDay)));
}

export function getWindowMonths(asOfDate: string): {
  recentMonths: string[];
  priorMonths: string[];
} {
  const asOfYm = getMonthKey(asOfDate);
  const recentMonths = [
    addMonthsToYm(asOfYm, -2),
    addMonthsToYm(asOfYm, -1),
    asOfYm,
  ];
  const priorMonths = [
    addMonthsToYm(asOfYm, -5),
    addMonthsToYm(asOfYm, -4),
    addMonthsToYm(asOfYm, -3),
  ];
  return { recentMonths, priorMonths };
}

export function getReplayDates(asOfDate: string, months: number): string[] {
  const asOfYm = getMonthKey(asOfDate);
  const dates: string[] = [];
  for (let i = months - 1; i >= 1; i -= 1) {
    const ym = addMonthsToYm(asOfYm, -i);
    dates.push(lastDayOfMonth(ym));
  }
  dates.push(asOfDate);
  return dates;
}

export function listMonthsBetweenExclusiveStart(
  startYm: string,
  endYm: string
): string[] {
  const result: string[] = [];
  let current = addMonthsToYm(startYm, 1);
  while (current <= endYm) {
    result.push(current);
    current = addMonthsToYm(current, 1);
  }
  return result;
}
