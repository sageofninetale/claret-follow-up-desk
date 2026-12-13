// Working days: skip weekends and England and Wales bank holidays.
export const TODAY = process.env.CLARET_TODAY || "2026-12-13";
const HOLIDAYS = new Set([
  "2025-01-01","2025-04-18","2025-04-21","2025-05-05","2025-05-26","2025-08-25","2025-12-25","2025-12-26",
  "2026-01-01","2026-04-03","2026-04-06","2026-05-04","2026-05-25","2026-08-31","2026-12-25","2026-12-28",
  "2027-01-01","2027-03-26","2027-03-29","2027-05-03","2027-05-31","2027-08-30","2027-12-27","2027-12-28",
]);
export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const parseDay = (s: string) => new Date(s.slice(0, 10) + "T12:00:00Z");
export function isWorkingDay(d: Date) { const w = d.getUTCDay(); return w !== 0 && w !== 6 && !HOLIDAYS.has(ymd(d)); }
export function addWorkingDays(from: string, n: number): string {
  const d = parseDay(from); let left = n;
  while (left > 0) { d.setUTCDate(d.getUTCDate() + 1); if (isWorkingDay(d)) left--; }
  while (!isWorkingDay(d)) d.setUTCDate(d.getUTCDate() + 1);
  return ymd(d);
}
export function addDays(from: string, n: number) { const d = parseDay(from); d.setUTCDate(d.getUTCDate() + n); return ymd(d); }
export function addMonths(from: string, n: number) { const d = parseDay(from); d.setUTCMonth(d.getUTCMonth() + n); return ymd(d); }
export function nextWorkingDayOnOrAfter(s: string) { const d = parseDay(s); while (!isWorkingDay(d)) d.setUTCDate(d.getUTCDate() + 1); return ymd(d); }
export function workingDaysBetween(a: string, b: string) { let n = 0; const d = parseDay(a); const e = parseDay(b); while (d < e) { d.setUTCDate(d.getUTCDate() + 1); if (isWorkingDay(d)) n++; } return n; }
export function daysBetween(a: string, b: string) { return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / 86400000); }
export function fmt(s?: string | null) { if (!s) return ""; return parseDay(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }); }
