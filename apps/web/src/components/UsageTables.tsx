import type { UsersView } from '../lib/userTable';
import type { LanguageCount, ServerRow, UserRow, UserSort } from '../types/metrics';
import { formatNumber } from '../lib/format';
import { languageName } from '../lib/languages';
import { IdCell, UserCell } from './IdCell';
import { LanguageChips, LanguageFilter } from './LanguageFilter';
import { Pager, Panel, SortedHead, SortHeader, Table } from './Panel';
import { RowMenu } from './RowMenu';
import { SearchInput } from './SearchInput';

/** A language code; clicking it filters the table to that language. */
function LanguageBadge({ code, onFilter }: { code?: string | null; onFilter: () => void }) {
  if (!code) return <span className="text-dim" title="Kalba nepasirinkta">—</span>;
  return (
    <button
      type="button"
      onClick={onFilter}
      title={`Rodyti tik naudotojus, kurių kalba – ${languageName(code)}`}
      aria-label={`Rodyti tik naudotojus, kurių kalba – ${languageName(code)}`}
      className="badge cursor-pointer border-0 bg-transparent font-mono uppercase transition hover:bg-accent/15 hover:text-fg focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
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
    <Panel title="Naudotojai" count={totalRows} total={overallTotal} totalLabel={(count, total) =>
        `${formatNumber(count)} – šio mėnesio naudotojai${filtered ? ', atitinkantys paiešką ir filtrus' : ''}; ${formatNumber(total)} – visi, kada nors naudoję vertėją`
      }
    >
      <div className="flex flex-wrap items-stretch gap-2">
        <SearchInput
          label="Ieškoti pagal vardą, @naudotoją arba ID"
          placeholder="Vardas, @naudotojas arba ID"
          value={view.query}
          onSearch={(query) => onViewChange({ query })}
          delay={150}
          className="min-w-0 flex-[1_1_240px]"
        />
        <LanguageFilter languages={languages} selected={view.langs} onChange={setLangs} />
      </div>
      <LanguageChips selected={view.langs} onChange={setLangs} />
      <Table
        className="t-52"
        empty={
          rows.length === 0
            ? filtered
              ? `Pagal šiuos filtrus naudotojų nerasta.${view.query ? ' Vardai žinomi tik tų naudotojų, kurie vertė per pastaruosius 2 mėnesius.' : ''}`
              : 'Šį mėnesį naudotojų nebuvo.'
            : undefined
        }
        head={
          <>
            <SortHeader label="Naudotojas" column="user" sort={view.sort} dir={view.dir} onSort={sortBy} minWidth={80} />
            <SortHeader label="Kalba" column="lang" sort={view.sort} dir={view.dir} onSort={sortBy} className="opt cw-lang" minWidth={40} />
            <SortHeader label="Simb." column="chars" sort={view.sort} dir={view.dir} onSort={sortBy} className="r cw-chars" />
            <SortHeader label="Nepavykę" column="failed" sort={view.sort} dir={view.dir} onSort={sortBy} className="r opt cw-fail" />
            <th className="cw-act">
              <span className="sr-only">Veiksmai</span>
            </th>
          </>
        }
      >
        {rows.map((row) => (
          <tr key={row.user_id}>
            <td>
              <UserCell
                id={row.user_id}
                blocked={blockedIds.has(row.user_id)}
                extra={`${row.language ? row.language.toUpperCase() : 'Be kalbos'} · ${formatNumber(row.failed_events)} nepavyko`}
              />
            </td>
            <td className="opt">
              <LanguageBadge
                code={row.language}
                onFilter={() => row.language && !view.langs.includes(row.language) && setLangs([...view.langs, row.language])}
              />
            </td>
            <td className="r">{formatNumber(row.translated_characters)}</td>
            <td className="r opt">{formatNumber(row.failed_events)}</td>
            <td className="r">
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
    <Panel title="Serveriai" count={totalRows} total={overallTotal} totalLabel={(count, total) =>
        `${formatNumber(count)} – serveriai, kuriuose vertėju naudotasi šį mėnesį${query ? ' ir atitinkantys paiešką' : ''}; ${formatNumber(total)} – visi serveriai, kuriuose yra botas`
      }
    >
      <SearchInput label="Ieškoti tarp visų serverių ID" placeholder="Serverio ID" value={query} onSearch={onSearch} numeric />
      <Table
        className="t-52"
        empty={rows.length === 0 ? (query ? `Nė viename serverio ID nėra „${query}“.` : 'Šį mėnesį serverių nebuvo.') : undefined}
        head={
          <>
            <th scope="col">Serverio ID</th>
            <SortedHead label="Simb." className="cw-chars" />
            <th scope="col" className="r opt cw-srv-fail">
              Nepavykę
            </th>
          </>
        }
      >
        {rows.map((row) => (
          <tr key={row.guild_id}>
            <td>
              <IdCell id={row.guild_id} extra={`${formatNumber(row.failed_events)} nepavyko`} />
            </td>
            <td className="r">{formatNumber(row.translated_characters)}</td>
            <td className="r opt">{formatNumber(row.failed_events)}</td>
          </tr>
        ))}
      </Table>
      <Pager page={page} pageSize={pageSize} totalRows={totalRows} onPageChange={onPageChange} />
    </Panel>
  );
}
