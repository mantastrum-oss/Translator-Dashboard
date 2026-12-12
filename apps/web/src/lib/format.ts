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
