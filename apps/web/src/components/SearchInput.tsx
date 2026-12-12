import { useEffect, useState } from 'react';

import { SearchIcon } from './icons';

/** Calls `onSearch` once typing stops for `delay` ms (300: a search on the server). */
export function SearchInput({
  label,
  value,
  onSearch,
  numeric = false,
  delay = 300,
  placeholder,
  className = ''
}: {
  label: string;
  /** Shorter text in the box; the label stays for screen readers. */
  placeholder?: string;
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
      <span className="pointer-events-none absolute left-3 top-1/2 -mt-2.5 flex text-muted">
        <SearchIcon />
      </span>
      <input
        type="search"
        inputMode={numeric ? 'numeric' : undefined}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder ?? label}
        className="input"
      />
    </label>
  );
}
