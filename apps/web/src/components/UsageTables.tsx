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
  if (!code) return <span className="text-ink/40" title="No language picked">—</span>;
  return (
    <button
      type="button"
      onClick={onFilter}
      title={`Show only ${languageName(code)} users`}
      aria-label={`Show only ${languageName(code)} users`}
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
    <Panel title="Users" count={totalRows} total={overallTotal} totalLabel="users ever">
      <div className="mb-3 flex flex-wrap items-stretch gap-2">
        <SearchInput
          label="Search by name, @username or ID"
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
              ? `No user matches these filters.${view.query ? ' Names are known for users who translated in the last 2 months.' : ''}`
              : 'No users this month.'
            : undefined
        }
        head={
          <>
            <SortHeader label="User" column="user" sort={view.sort} dir={view.dir} onSort={sortBy} />
            <SortHeader label="Lang" column="lang" sort={view.sort} dir={view.dir} onSort={sortBy} className="py-2 pl-4 font-medium" />
            <SortHeader label="Chars" column="chars" sort={view.sort} dir={view.dir} onSort={sortBy} className={thNum} />
            <SortHeader label="Failed" column="failed" sort={view.sort} dir={view.dir} onSort={sortBy} className={thNum} />
            <th className="w-10" aria-label="Actions" />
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
    <Panel title="Servers" count={totalRows} total={overallTotal} totalLabel="servers">
      <SearchInput label="Search all server IDs" value={query} onSearch={onSearch} numeric />
      <Table
        empty={rows.length === 0 ? (query ? `No server ID contains “${query}”.` : 'No servers this month.') : undefined}
        head={
          <>
            <th className={th}>Server ID</th>
            <th className={thNum} aria-sort="descending">
              Chars ↓
            </th>
            <th className={thNum}>Failed</th>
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
