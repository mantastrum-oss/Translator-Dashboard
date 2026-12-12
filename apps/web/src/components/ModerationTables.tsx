import { useState } from 'react';

import type { RateLimitAbuserRow, TopAbuserRow } from '../types/metrics';
import { formatNumber, formatPercent, formatUtcShort } from '../lib/format';
import { UserCell } from './IdCell';
import { Panel, ShowAllButton, SortedHead, Table } from './Panel';
import { RowMenu } from './RowMenu';

const TOP = 10;

interface ModerationProps<Row> {
  rows: Row[];
  blockedIds: Set<string>;
  onToggleBlock: (userId: string, block: boolean) => void;
}

/** Users who hit the bot's rate limit (also retries while the bot was down). */
export function RateLimitedTable({ rows, blockedIds, onToggleBlock }: ModerationProps<RateLimitAbuserRow>) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? rows : rows.slice(0, TOP);
  return (
    <Panel title="Pasiekę užklausų ribą">
      <Table
        className="t-52"
        empty={rows.length === 0 ? 'Šį mėnesį niekas nepasiekė užklausų ribos.' : undefined}
        head={
          <>
            <th scope="col">Naudotojas</th>
            <SortedHead label="Bandymai" className="cw-hits" />
            <th scope="col" className="r opt cw-hit-chars">
              Simb.
            </th>
            <th scope="col" className="r opt cw-last">
              Paskutinis (UTC)
            </th>
            <th className="cw-act">
              <span className="sr-only">Veiksmai</span>
            </th>
          </>
        }
      >
        {shown.map((row) => (
          <tr key={row.user_id}>
            <td>
              <UserCell id={row.user_id} blocked={blockedIds.has(row.user_id)} extra={`${formatUtcShort(row.last_blocked_at)} UTC`} />
            </td>
            <td className="r">{formatNumber(row.blocked_attempts)}</td>
            <td className="r opt">{formatNumber(row.attempted_characters)}</td>
            <td className="r opt">{formatUtcShort(row.last_blocked_at)}</td>
            <td className="r">
              <RowMenu userId={row.user_id} blocked={blockedIds.has(row.user_id)} onToggleBlock={onToggleBlock} />
            </td>
          </tr>
        ))}
      </Table>
      {rows.length > TOP && <ShowAllButton expanded={expanded} total={rows.length} onToggle={() => setExpanded((value) => !value)} />}
    </Panel>
  );
}

export function TopRequestersTable({ rows, blockedIds, onToggleBlock }: ModerationProps<TopAbuserRow>) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? rows : rows.slice(0, TOP);
  return (
    <Panel title="Daugiausia užklausų">
      <Table
        className="t-52"
        empty={rows.length === 0 ? 'Šį mėnesį užklausų nebuvo.' : undefined}
        head={
          <>
            <th scope="col">Naudotojas</th>
            <SortedHead label="Užklausos" className="cw-req" />
            <th scope="col" className="r opt cw-ok">
              Sėkmingos
            </th>
            <th className="cw-act">
              <span className="sr-only">Veiksmai</span>
            </th>
          </>
        }
      >
        {shown.map((row) => (
          <tr key={row.user_id}>
            <td>
              <UserCell id={row.user_id} blocked={blockedIds.has(row.user_id)} extra={`${formatPercent(row.success_rate)} sėkmingų`} />
            </td>
            <td className="r">{formatNumber(row.request_count)}</td>
            <td className="r opt">{formatPercent(row.success_rate)}</td>
            <td className="r">
              <RowMenu userId={row.user_id} blocked={blockedIds.has(row.user_id)} onToggleBlock={onToggleBlock} />
            </td>
          </tr>
        ))}
      </Table>
      {rows.length > TOP && <ShowAllButton expanded={expanded} total={rows.length} onToggle={() => setExpanded((value) => !value)} />}
    </Panel>
  );
}
