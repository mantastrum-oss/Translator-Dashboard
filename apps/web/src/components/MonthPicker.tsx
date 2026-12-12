import { useRef } from 'react';

import { CalendarIcon, ChevronDownIcon } from './icons';

const MONTHS = ['sausis', 'vasaris', 'kovas', 'balandis', 'gegužė', 'birželis', 'liepa', 'rugpjūtis', 'rugsėjis', 'spalis', 'lapkritis', 'gruodis'];

/** "2026 m. gruodis". */
export function monthTitle(month: string): string {
  const [year, number] = month.split('-');
  return `${year} m. ${MONTHS[Number(number) - 1] ?? ''}`;
}

/**
 * A button reading "2026 m. gruodis" ("2026-12" on phones) over the browser's
 * own month input, which it opens; the input stays for keyboards and tests.
 */
export function MonthPicker({ month, onChange }: { month: string; onChange: (value: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  function open() {
    const input = inputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  }

  return (
    <span className="relative inline-flex">
      <button type="button" className="btn w-full" onClick={open} aria-label={`Mėnuo: ${monthTitle(month)}`}>
        <CalendarIcon />
        <span className="txt lg-only" style={{ minWidth: 112 }}>
          {monthTitle(month)}
        </span>
        <span className="txt sm-only" style={{ minWidth: 60 }}>
          {month}
        </span>
        <ChevronDownIcon />
      </button>
      <label htmlFor="month-picker" className="sr-only">
        Mėnuo
      </label>
      <input
        ref={inputRef}
        id="month-picker"
        type="month"
        value={month}
        onChange={(event) => event.target.value && onChange(event.target.value)}
        tabIndex={-1}
        className="month-input"
      />
    </span>
  );
}
