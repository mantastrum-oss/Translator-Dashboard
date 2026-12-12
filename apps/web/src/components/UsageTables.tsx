import type { UsersView } from '../lib/userTable';
import type { LanguageCount, ServerRow, UserRow, UserSort } from '../types/metrics';
import { formatNumber } from '../lib/format';
import { languageName } from '../lib/languages';
import { IdCell, UserCell } from './IdCell';
import { LanguageChips, LanguageFilter } from './LanguageFilter';
import { Pager, Panel, SortHeader, Table, td, tdNum, th, thNum } from './Panel';
import { RowMenu } from './RowMenu';
import { SearchInput } from './SearchInput';

/** A language code; clicking it filters the table to that language. */
function LanguageBadge({ code, onFilter }: { code?: string | null; onFilter: () => void }) {
  if (!code) return <span className="text-ink/40" title="Kalba nepasirinkta">—</span>;
  return (
    <button
      type="button"
      onClick={onFilter}
      title={`Rodyti tik naudotojus, kurių kalba – ${languageName(code)}`}
      aria-label={`Rodyti tik naudotojus, kurių kalba – ${languageName(code)}`}
      className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-xs uppercase text-ink/80 transition hover:bg-accent/15 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
    >
      {code}
    </button>
  );
}

interface Paged<Row> {
  rows: Row[];
  page: number;
  pageSize: number;
  totalRows: number;
  /** Shown as "totalRows/overallTotal" next to the title. */
  overallTotal?: number | null;
  query: string;
  onPageChange: (page: number) => void;
  onSearch: (query: string) => void;
}

// The first click on a column sorts names and languages A→Z, numbers biggest first.
const FIRST_DIR: Record<UserSort, 'asc' | 'desc'> = { user: 'asc', lang: 'asc', chars: 'desc', failed: 'desc' };

export function UsersTable({
  rows,
  page,
  pageSize,
  totalRows,
  overallTotal,
  languages,
  view,
  onViewChange,
  blockedIds,
  onToggleBlock
}: {
  rows: UserRow[];
  /** The page shown; can be lower than view.page when filtering leaves fewer pages. */
  page: number;
  pageSize: number;
  totalRows: number;
  overallTotal?: number | null;
  languages: LanguageCount[];
  view: UsersView;
  onViewChange: (change: Partial<UsersView>) => void;
  blockedIds: Set<string>;
  onToggleBlock: (userId: string, block: boolean) => void;
}) {
  const filtered = view.query !== '' || view.langs.length > 0;
  const sortBy = (column: UserSort) =>
    onViewChange({ sort: column, dir: view.sort === column ? (view.dir === 'asc' ? 'desc' : 'asc') : FIRST_DIR[column] });
  const setLangs = (langs: string[]) => onViewChange({ langs });

  return (
    <Panel title="Naudotojai" count={totalRows} total={overallTotal} totalLabel="naudotojų iš viso">
      <div className="mb-3 flex flex-wrap items-stretch gap-2">
        <SearchInput
          label="Ieškoti pagal vardą, @naudotoją arba ID"
          value={view.query}
          onSearch={(query) => onViewChange({ query })}
          delay={150}
          className="min-w-[220px] flex-1"
        />
        <LanguageFilter languages={languages} selected={view.langs} onChange={setLangs} />
      </div>
      <LanguageChips selected={view.langs} onChange={setLangs} />
      <Table
        empty={
          rows.length === 0
            ? filtered
              ? `Pagal šiuos filtrus naudotojų nerasta.${view.query ? ' Vardai žinomi tik tų naudotojų, kurie vertė per pastaruosius 2 mėnesius.' : ''}`
              : 'Šį mėnesį naudotojų nebuvo.'
            : undefined
        }
        head={
          <>
            <SortHeader label="Naudotojas" column="user" sort={view.sort} dir={view.dir} onSort={sortBy} />
            <SortHeader label="Kalba" column="lang" sort={view.sort} dir={view.dir} onSort={sortBy} className="py-2 pl-4 font-medium" />
            <SortHeader label="Simb." column="chars" sort={view.sort} dir={view.dir} onSort={sortBy} className={thNum} />
            <SortHeader label="Nepavykę" column="failed" sort={view.sort} dir={view.dir} onSort={sortBy} className={thNum} />
            <th className="w-10" aria-label="Veiksmai" />
          </>
        }
      >
        {rows.map((row) => (
          <tr key={row.user_id} className="border-b border-ink/5">
            <td className={td}>
              <UserCell id={row.user_id} blocked={blockedIds.has(row.user_id)} />
            </td>
            <td className="py-1.5 pl-4">
              <LanguageBadge
                code={row.language}
                onFilter={() => row.language && !view.langs.includes(row.language) && setLangs([...view.langs, row.language])}
              />
            </td>
            <td className={tdNum}>{formatNumber(row.translated_characters)}</td>
            <td className={tdNum}>{formatNumber(row.failed_events)}</td>
            <td className="py-1.5 text-right">
              <RowMenu userId={row.user_id} blocked={blockedIds.has(row.user_id)} onToggleBlock={onToggleBlock} />
            </td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pageSize={pageSize} totalRows={totalRows} onPageChange={(page) => onViewChange({ page })} />
    </Panel>
  );
}

export function ServersTable({ rows, page, pageSize, totalRows, overallTotal, query, onPageChange, onSearch }: Paged<ServerRow>) {
  return (
    <Panel title="Serveriai" count={totalRows} total={overallTotal} totalLabel="serverių iš viso">
      <SearchInput label="Ieškoti tarp visų serverių ID" value={query} onSearch={onSearch} numeric />
      <Table
        empty={rows.length === 0 ? (query ? `Nė viename serverio ID nėra „${query}“.` : 'Šį mėnesį serverių nebuvo.') : undefined}
        head={
          <>
            <th className={th}>Serverio ID</th>
            <th className={thNum} aria-sort="descending">
              Simb. ↓
            </th>
            <th className={thNum}>Nepavykę</th>
          </>
        }
      >
        {rows.map((row) => (
          <tr key={row.guild_id} className="border-b border-ink/5">
            <td className={td}>
              <IdCell id={row.guild_id} />
            </td>
            <td className={tdNum}>{formatNumber(row.translated_characters)}</td>
            <td className={tdNum}>{formatNumber(row.failed_events)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pageSize={pageSize} totalRows={totalRows} onPageChange={onPageChange} />
    </Panel>
  );
}
