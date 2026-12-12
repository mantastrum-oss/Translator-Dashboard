import { useEffect, useId, useRef, useState } from 'react';

import { formatNumber } from '../lib/format';
import { capitalize, languageCode, languageName } from '../lib/languages';
import { NO_LANGUAGE, type LanguageCount } from '../types/metrics';
import { CloseIcon, FilterIcon } from './icons';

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
        className="btn w-full"
      >
        <FilterIcon />
        <span className="txt" style={{ minWidth: 48 }}>
          Kalbos
        </span>
        {selected.length > 0 && (
          <span className="pill" aria-label={`Pasirinkta: ${selected.length}`}>
            {selected.length}
          </span>
        )}
      </button>
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Filtruoti pagal kalbą"
          className="menu-pop absolute right-0 top-full z-20 mt-2 w-72 max-w-[calc(100vw-32px)] p-2"
        >
          <input
            ref={findRef}
            type="search"
            value={find}
            onChange={(event) => setFind(event.target.value)}
            placeholder="Ieškoti kalbos"
            aria-label="Ieškoti kalbos"
            className="input input-plain"
          />
          <ul className="mt-1 max-h-72 overflow-y-auto">
            {shown.map((option) => (
              <li key={option.code}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 text-sm text-strong hover:bg-fg/5 sm:min-h-9">
                  <input
                    type="checkbox"
                    checked={selected.includes(option.code)}
                    onChange={() => toggle(option.code)}
                    className="size-4 accent-primary"
                  />
                  <span className="badge font-mono">{languageCode(option.code)}</span>
                  <span className="min-w-0 flex-1 truncate">{capitalize(option.name)}</span>
                  <span className="tabular-nums text-muted">{formatNumber(option.count)}</span>
                </label>
              </li>
            ))}
            {shown.length === 0 && <li className="px-2 py-3 text-sm text-muted">Nė viena kalba neatitinka „{find.trim()}“.</li>}
          </ul>
          <div className="mt-1 flex items-center justify-between pt-2 shadow-[inset_0_1px_0_rgb(238_235_255/10%)]">
            <button type="button" onClick={() => onChange([])} disabled={selected.length === 0} className="btn btn-sm btn-ghost">
              Išvalyti
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn btn-sm">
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
    <div className="flex flex-wrap items-center gap-2">
      {selected.map((code) => (
        <span key={code} className="badge badge-accent !py-0 !pr-0">
          {capitalize(languageName(code))}
          <button
            type="button"
            onClick={() => onChange(selected.filter((item) => item !== code))}
            aria-label={`Pašalinti kalbos filtrą: ${languageName(code)}`}
            className="inline-flex size-6 items-center justify-center rounded-full border-0 bg-transparent p-0 text-inherit transition hover:bg-white/10"
          >
            <CloseIcon size={16} />
          </button>
        </span>
      ))}
      <button type="button" onClick={() => onChange([])} className="btn btn-sm btn-ghost">
        Išvalyti kalbas
      </button>
    </div>
  );
}
