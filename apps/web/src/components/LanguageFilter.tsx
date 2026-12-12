import { useEffect, useId, useRef, useState } from 'react';

import { formatNumber } from '../lib/format';
import { capitalize, languageCode, languageName } from '../lib/languages';
import { NO_LANGUAGE, type LanguageCount } from '../types/metrics';
import { ChevronDownIcon, CloseIcon } from './icons';

interface Option {
  code: string;
  name: string;
  count: number;
}

function options(languages: LanguageCount[], selected: string[]): Option[] {
  const list = languages.map(({ code, count }) => ({ code: code ?? NO_LANGUAGE, name: languageName(code ?? NO_LANGUAGE), count }));
  // A picked language stays in the list even when the search leaves nobody with it.
  selected.forEach((code) => {
    if (!list.some((option) => option.code === code)) list.push({ code, name: languageName(code), count: 0 });
  });
  return list;
}

/**
 * "Language" button beside the Users search: a list of the languages users
 * picked, with how many users each, to filter the table by one or more.
 */
export function LanguageFilter({
  languages,
  selected,
  onChange
}: {
  languages: LanguageCount[];
  selected: string[];
  onChange: (langs: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState('');
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const findRef = useRef<HTMLInputElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    findRef.current?.focus();
    function onPointer(event: MouseEvent) {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function toggle(code: string) {
    onChange(selected.includes(code) ? selected.filter((item) => item !== code) : [...selected, code]);
  }

  const needle = find.trim().toLowerCase();
  const shown = options(languages, selected).filter(
    (option) => !needle || option.code.toLowerCase().includes(needle) || option.name.toLowerCase().includes(needle)
  );

  return (
    <div ref={boxRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          setFind('');
          setOpen(!open);
        }}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        className="inline-flex h-full min-h-[38px] items-center gap-2 rounded-lg border border-ink/20 px-3 text-sm text-ink transition hover:border-ink/40 focus:outline-none focus-visible:border-accent"
      >
        Kalbos
        {selected.length > 0 && (
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1 text-xs font-bold text-white" aria-label={`Pasirinkta: ${selected.length}`}>
            {selected.length}
          </span>
        )}
        <ChevronDownIcon />
      </button>
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Filtruoti pagal kalbą"
          className="absolute right-0 top-full z-20 mt-2 w-72 rounded-xl border border-ink/10 bg-white p-2 shadow-panel"
        >
          <input
            ref={findRef}
            type="search"
            value={find}
            onChange={(event) => setFind(event.target.value)}
            placeholder="Ieškoti kalbos"
            aria-label="Ieškoti kalbos"
            className="w-full rounded-lg border border-ink/20 bg-transparent px-3 py-2 text-sm placeholder:text-ink/60 focus:border-accent focus:outline-none"
          />
          <ul className="mt-1 max-h-72 overflow-y-auto">
            {shown.map((option) => (
              <li key={option.code}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-ink/5">
                  <input
                    type="checkbox"
                    checked={selected.includes(option.code)}
                    onChange={() => toggle(option.code)}
                    className="h-4 w-4 accent-accent"
                  />
                  <span className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-xs text-ink/80">{languageCode(option.code)}</span>
                  <span className="min-w-0 flex-1 truncate">{capitalize(option.name)}</span>
                  <span className="tabular-nums text-ink/70">{formatNumber(option.count)}</span>
                </label>
              </li>
            ))}
            {shown.length === 0 && <li className="px-2 py-3 text-sm text-ink/70">Nė viena kalba neatitinka „{find.trim()}“.</li>}
          </ul>
          <div className="mt-1 flex items-center justify-between border-t border-ink/10 pt-2">
            <button type="button" onClick={() => onChange([])} disabled={selected.length === 0} className="rounded-md px-3 py-1.5 text-sm text-ink/70 transition hover:text-ink disabled:text-ink/40">
              Išvalyti
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-md border border-ink/20 px-3 py-1.5 text-sm text-ink transition hover:border-ink/40">
              Baigti
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The picked languages under the search, each removable. */
export function LanguageChips({ selected, onChange }: { selected: string[]; onChange: (langs: string[]) => void }) {
  if (selected.length === 0) return null;
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1.5">
      {selected.map((code) => (
        <span key={code} className="inline-flex items-center gap-1 rounded-full bg-accent py-1 pl-3 pr-1 text-xs font-semibold text-white">
          {capitalize(languageName(code))}
          <button
            type="button"
            onClick={() => onChange(selected.filter((item) => item !== code))}
            aria-label={`Pašalinti kalbos filtrą: ${languageName(code)}`}
            className="inline-flex h-5 w-5 items-center justify-center rounded-full transition hover:bg-white/20"
          >
            <CloseIcon />
          </button>
        </span>
      ))}
      <button type="button" onClick={() => onChange([])} className="px-2 py-1 text-xs font-medium text-ink/70 transition hover:text-ink">
        Išvalyti kalbas
      </button>
    </div>
  );
}
