import type { ReactNode } from 'react';

import { ArrowDownIcon, ArrowUpIcon } from './icons';

const percent = new Intl.NumberFormat('lt-LT', { maximumFractionDigits: 0 });
const points = new Intl.NumberFormat('lt-LT', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export interface KpiChange {
  /** Relative change (0.12 = +12 %) or, with `points`, a difference of rates (0.004 = +0,4 p. p.). */
  value: number;
  points?: boolean;
  /** The value compared with, for the tooltip: "Lapkričio 1–12 d.: 3 210 000". */
  title: string;
}

/** "↑ 12 %" in green, "↓ 3 %" in pink, "0 %" muted. */
function ChangeChip({ change }: { change: KpiChange }) {
  const shown = change.value * 100;
  const rounded = change.points ? Math.round(shown * 10) : Math.round(shown);
  const direction = rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat';
  const text =
    direction === 'flat'
      ? change.points ? '0,0 p. p.' : '0 %'
      : change.points ? `${points.format(Math.abs(shown))} p. p.` : `${percent.format(Math.abs(shown))} %`;
  const tone = direction === 'up' ? 'text-live-fg' : direction === 'down' ? 'text-danger-fg' : 'text-muted';
  const said = direction === 'up' ? 'Padidėjo' : direction === 'down' ? 'Sumažėjo' : 'Nepasikeitė';
  return (
    <span className={`inline-flex items-center gap-1 font-medium ${tone}`} title={change.title}>
      {direction === 'up' && <ArrowUpIcon />}
      {direction === 'down' && <ArrowDownIcon />}
      <span className="sr-only">{said} </span>
      {text}
    </span>
  );
}

/**
 * One headline number. `value` null = not loaded (shown as "—", never 0);
 * `quiet` dims a value that is an empty state ("0 €"). `change` compares it
 * with the period before.
 */
export function KpiCard({
  label,
  value,
  detail,
  change,
  quiet = false
}: {
  label: string;
  value: string | null;
  detail?: ReactNode;
  change?: KpiChange | null;
  quiet?: boolean;
}) {
  return (
    <article className="card !gap-1">
      <p className="label m-0">{label}</p>
      <p className={`num m-0 mt-2 tabular-nums ${quiet ? '!text-dim' : ''}`}>{value ?? '—'}</p>
      <div className="flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-4 text-muted">
        {value !== null && change && <ChangeChip change={change} />}
        {value === null ? null : detail}
      </div>
    </article>
  );
}
