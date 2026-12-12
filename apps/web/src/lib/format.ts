// lt-LT everywhere: "1 846", "97,9 %", "11-14 20:10" (UTC, like the month filter).
const LOCALE = 'lt-LT';
const numberFormat = new Intl.NumberFormat(LOCALE);
const percentFormat = new Intl.NumberFormat(LOCALE, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pluralRules = new Intl.PluralRules(LOCALE);

export function formatNumber(value: number): string {
  return numberFormat.format(value);
}

export function formatPercent(value: number): string {
  return percentFormat.format(value);
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2
  }).format(cents / 100);
}

/** "11-14 20:10" in UTC. */
export function formatUtcShort(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date(iso));
}

/** "12-04" in UTC. */
export function formatUtcDay(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short', day: 'numeric' }).format(new Date(iso));
}

/** "14:32" in UTC. */
export function formatUtcTime(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).format(new Date(iso));
}

/** Lithuanian noun forms: 1, 21 → one; 2–9, 22–29 → few; 0, 10–20, 30 → other. */
export interface PluralForms {
  one: string;
  few: string;
  other: string;
}

/** "1 paketas", "5 paketai", "10 paketų". */
export function countOf(count: number, forms: PluralForms): string {
  const rule = pluralRules.select(count);
  return `${formatNumber(count)} ${rule === 'one' ? forms.one : rule === 'few' ? forms.few : forms.other}`;
}

/** "…3048": enough of a Discord ID to recognise it in a notice. */
export function shortId(id: string): string {
  return `…${id.slice(-4)}`;
}

export function currentMonthUTC(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

const MONTHS_GENITIVE = ['sausio', 'vasario', 'kovo', 'balandžio', 'gegužės', 'birželio', 'liepos', 'rugpjūčio', 'rugsėjo', 'spalio', 'lapkričio', 'gruodžio'];

/** "gruodžio" for "2026-12" (or "2026-12-05"): "gruodžio mėnesio", "gruodžio 1–12 d.". */
export function monthGenitive(date: string): string {
  return MONTHS_GENITIVE[Number(date.slice(5, 7)) - 1] ?? '';
}

/** "14:32" in the viewer's own time zone. */
export function formatLocalTime(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
}

/** "2026-12-12 14:32" in the viewer's own time zone, for tooltips. */
export function formatLocalDateTime(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, { dateStyle: 'short', timeStyle: 'short', hourCycle: 'h23' }).format(new Date(iso));
}

/** "ką tik", "prieš 42 s", "prieš 5 min.", "prieš 2 val.". */
export function timeAgo(iso: string, now: number, { seconds = true } = {}): string {
  const elapsed = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (elapsed < 60) return seconds ? `prieš ${elapsed} s` : 'ką tik';
  if (elapsed < 3600) return `prieš ${Math.floor(elapsed / 60)} min.`;
  return `prieš ${Math.floor(elapsed / 3600)} val.`;
}

/**
 * The period to compare a month with: the same days of the month before while
 * the month is still running (1–12 December against 1–12 November), else the
 * whole month before. `today` is a UTC date, "2026-12-12".
 */
export function previousPeriod(month: string, today: string): { start: string; end: string; partial: boolean } {
  const [year, number] = month.split('-').map(Number);
  const prevYear = number === 1 ? year - 1 : year;
  const prevNumber = number === 1 ? 12 : number - 1;
  const prevMonth = `${prevYear}-${String(prevNumber).padStart(2, '0')}`;
  const prevLastDay = new Date(Date.UTC(prevYear, prevNumber, 0)).getUTCDate();
  const running = today.slice(0, 7) === month;
  const lastDay = running ? Math.min(Number(today.slice(8, 10)), prevLastDay) : prevLastDay;
  return { start: `${prevMonth}-01`, end: `${prevMonth}-${String(lastDay).padStart(2, '0')}`, partial: running };
}

/** Relative change, 0.12 for +12 %; null when there is nothing to compare with. */
export function relativeChange(current: number, previous: number): number | null {
  if (!previous) return null;
  return (current - previous) / previous;
}
