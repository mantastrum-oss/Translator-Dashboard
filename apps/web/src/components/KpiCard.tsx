import type { ReactNode } from 'react';

/** One headline number. `value` null = not loaded (shown as "—", never 0). */
export function KpiCard({ label, value, detail }: { label: string; value: string | null; detail?: ReactNode }) {
  return (
    <article className="card !gap-1">
      <p className="label m-0">{label}</p>
      <p className="num m-0 mt-2 tabular-nums">{value ?? '—'}</p>
      <div className="flex min-h-5 items-center text-xs leading-4 text-muted">{value === null ? null : detail}</div>
    </article>
  );
}
