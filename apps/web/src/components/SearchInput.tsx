import { useEffect, useState } from 'react';

import { SearchIcon } from './icons';

/** Calls `onSearch` once typing stops for `delay` ms (300: a search on the server). */
export function SearchInput({
  label,
  value,
  onSearch,
  numeric = false,
  delay = 300,
  className = 'mb-3'
}: {
  label: string;
  value: string;
  onSearch: (value: string) => void;
  /** Number keyboard on phones (for ID-only searches). */
  numeric?: boolean;
  delay?: number;
  className?: string;
}) {
  const [text, setText] = useState(value);

  useEffect(() => {
    if (text.trim() === value) return;
    const timer = window.setTimeout(() => onSearch(text.trim()), delay);
    return () => window.clearTimeout(timer);
  }, [text, value, onSearch, delay]);

  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{label}</span>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/60">
        <SearchIcon />
      </span>
      <input
        type="search"
        inputMode={numeric ? 'numeric' : undefined}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={label}
        className="w-full rounded-lg border border-ink/20 bg-transparent py-2 pl-9 pr-3 text-sm placeholder:text-ink/60 focus:border-accent focus:outline-none"
      />
    </label>
  );
}
