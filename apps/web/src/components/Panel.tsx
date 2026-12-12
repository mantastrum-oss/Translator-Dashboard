import type { ReactNode } from 'react';

import { formatNumber } from '../lib/format';
import { ArrowDownIcon, ArrowUpIcon, ChevronLeftIcon, ChevronRightIcon, SortIcon } from './icons';

/**
 * A card with a title row; `aside` sits on the title row's right.
 * With `total`, the badge reads "count iš total" (e.g. 37 iš 100).
 */
export function Panel({
  title,
  count,
  total,
  totalLabel,
  aside,
  children
}: {
  title: string;
  count?: number;
  total?: number | null;
  /** The badge's tooltip when it shows a total: what the two numbers are. */
  totalLabel?: (count: number, total: number) => string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const hasTotal = count !== undefined && total !== undefined && total !== null;
  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="h2 flex items-center gap-2">
          {title}
          {count !== undefined && (
            <span className="badge font-body tabular-nums" title={hasTotal ? totalLabel?.(count, total) : undefined}>
              {formatNumber(count)}
              {hasTotal && <span className="text-muted">iš {formatNumber(total)}</span>}
            </span>
          )}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** A column header with a label (and optional icon) whose width sits on the 4px grid. */
export function HeadLabel({ children, icon, minWidth }: { children: ReactNode; icon?: ReactNode; minWidth?: number }) {
  return (
    <span className="th-i">
      <span className="txt" style={minWidth ? { minWidth } : undefined}>
        {children}
      </span>
      {icon}
    </span>
  );
}

/** A header for the column the table is sorted by (it can't be changed). */
export function SortedHead({ label, className, minWidth }: { label: string; className?: string; minWidth?: number }) {
  return (
    <th scope="col" className={`r ${className ?? ''}`} aria-sort="descending">
      <HeadLabel icon={<ArrowDownIcon />} minWidth={minWidth}>
        {label}
      </HeadLabel>
    </th>
  );
}

export function Table({ head, children, empty, className = '' }: { head: ReactNode; children: ReactNode; empty?: string; className?: string }) {
  return (
    <div>
      <table className={`t ${className}`}>
        <thead>
          <tr>{head}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <p className="m-0 py-6 text-center text-sm text-muted">{empty}</p>}
    </div>
  );
}

export function Pager({ page, pageSize, totalRows, onPageChange }: { page: number; pageSize: number; totalRows: number; onPageChange: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(totalRows / pageSize));
  return (
    <div className="mt-auto flex items-center justify-between gap-3">
      <span className="label">
        Puslapis {page} iš {pages}
      </span>
      <div className="flex gap-2">
        <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} className="btn btn-sm btn-pg" aria-label="Ankstesnis puslapis">
          <ChevronLeftIcon />
          <span className="txt lg-only" style={{ minWidth: 64 }}>
            Ankstesnis
          </span>
        </button>
        <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= pages} className="btn btn-sm btn-pg" aria-label="Kitas puslapis">
          <span className="txt lg-only" style={{ minWidth: 32 }}>
            Kitas
          </span>
          <ChevronRightIcon />
        </button>
      </div>
    </div>
  );
}

export function ShowAllButton({ expanded, total, onToggle }: { expanded: boolean; total: number; onToggle: () => void }) {
  return (
    <div className="mt-auto flex justify-end">
      <button type="button" onClick={onToggle} className="btn btn-sm btn-ghost">
        <span className="txt w-100">{expanded ? 'Rodyti pirmus 10' : `Rodyti visus (${total})`}</span>
        <ChevronRightIcon className={expanded ? '-rotate-90' : 'rotate-90'} />
      </button>
    </div>
  );
}

/**
 * A column header that sorts the table when clicked: the first click on a
 * column uses its usual direction, the next one flips it.
 */
export function SortHeader<Key extends string>({
  label,
  column,
  sort,
  dir,
  onSort,
  className = '',
  minWidth
}: {
  label: string;
  column: Key;
  sort: Key;
  dir: 'asc' | 'desc';
  onSort: (column: Key) => void;
  className?: string;
  minWidth?: number;
}) {
  const active = sort === column;
  const icon = active ? dir === 'asc' ? <ArrowUpIcon /> : <ArrowDownIcon /> : <SortIcon className="sort-idle" />;
  return (
    <th scope="col" className={className} aria-sort={active ? (dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(column)} className="sort-btn" data-active={active}>
        <HeadLabel icon={icon} minWidth={minWidth}>
          {label}
        </HeadLabel>
      </button>
    </th>
  );
}
