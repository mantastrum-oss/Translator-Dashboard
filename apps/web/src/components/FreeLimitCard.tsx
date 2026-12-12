import { useState } from 'react';

import { useDiscordUser } from '../hooks/useDiscordUsers';
import type { BillingResponse, FreeLimitUser } from '../types/metrics';
import { formatNumber, formatUtcDay } from '../lib/format';

type Filter = 'all' | 'reached' | 'bought' | 'converted';

const FILTERS: Record<Filter, { title: string; match: (user: FreeLimitUser) => boolean }> = {
  all: { title: 'Pasiekė limitą arba pirko', match: () => true },
  reached: { title: 'Pasiekė limitą', match: (user) => user.reached },
  bought: { title: 'Pirko paketą', match: (user) => user.first_pack_at !== null },
  converted: { title: 'Pasiekė limitą, tada pirko', match: (user) => user.reached && user.first_pack_at !== null }
};

function Tile({
  label,
  value,
  of,
  active,
  onClick
}: {
  label: string;
  value: number;
  of?: number;
  active: boolean;
  onClick: () => void;
}) {
  const share = of && of > 0 ? Math.round((100 * value) / of) : null;
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="tile">
      <span className="truncate text-xs leading-4 tile-label">{label}</span>
      <span className="whitespace-nowrap font-heading text-2xl font-bold leading-7 tabular-nums">
        {formatNumber(value)}
        {of !== undefined && <span className="font-body text-sm font-normal text-muted"> / {formatNumber(of)}</span>}
      </span>
      {share !== null && (
        <span className="flex h-1 w-full overflow-hidden rounded-full bg-fg/10" aria-hidden="true">
          <span className="bg-gradient-to-r from-[#3A47FB] to-[#7B3EF9]" style={{ width: `${share}%` }} />
        </span>
      )}
    </button>
  );
}

function Row({ user }: { user: FreeLimitUser }) {
  const profile = useDiscordUser(user.user_id);
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-3 shadow-[inset_0_1px_0_rgb(238_235_255/10%)]">
      <span className="flex min-w-0 items-center gap-2" title={`Šį mėnesį ${formatNumber(user.used_chars)} simb. · ${user.user_id}`}>
        {profile ? (
          <>
            <img src={profile.avatar_url} alt="" width={28} height={28} loading="lazy" referrerPolicy="no-referrer" className="avatar" />
            <span className="truncate">
              <span className="font-medium text-fg">{profile.display_name}</span>
              {profile.username !== profile.display_name && <span className="text-muted"> @{profile.username}</span>}
            </span>
          </>
        ) : (
          <>
            <span className="avatar" aria-hidden="true" />
            <span className="mono truncate">{user.user_id}</span>
          </>
        )}
      </span>
      <span className="ml-auto flex shrink-0 gap-1">
        {user.reached && <span className="badge">Limitas</span>}
        {user.first_pack_at && <span className="badge badge-accent">Paketas {formatUtcDay(user.first_pack_at)}</span>}
      </span>
    </li>
  );
}

/**
 * Who used up the free monthly characters, who bought a pack, and how many of
 * those who reached the limit then bought. The tiles filter the list (their
 * titles name it, so the list has no heading of its own); the list
 * scrolls inside the card, which is as tall as the chart beside it.
 */
export function FreeLimitCard({ billing }: { billing: BillingResponse | null }) {
  const [filter, setFilter] = useState<Filter>('all');
  const ready = billing?.available ?? false;
  const people = billing?.free_limit_users ?? [];
  const shown = people.filter(FILTERS[filter].match);
  const reached = billing?.users_reached_free_limit ?? 0;
  const pick = (next: Filter) => setFilter((current) => (current === next ? 'all' : next));
  const limit = billing ? `${formatNumber(billing.free_monthly_chars / 1000)} tūkst. simb.` : '';

  return (
    <section className="card h-full min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2">Nemokamas limitas</h2>
        {limit && <span className="badge">{limit}</span>}
      </div>

      {!billing ? (
        <p className="m-0 py-8 text-center text-sm text-muted">—</p>
      ) : !ready ? (
        <p className="m-0 py-8 text-center text-sm text-muted">Reikia Supabase ryšio.</p>
      ) : (
        <>
          <div className="grid shrink-0 grid-cols-3 gap-0 overflow-hidden rounded-xl bg-[rgb(5_6_26/45%)] shadow-[inset_0_0_0_1px_rgb(238_235_255/8%)]">
            <Tile label="Pasiekė limitą" value={reached} active={filter === 'reached'} onClick={() => pick('reached')} />
            <Tile
              label="Tada pirko"
              value={billing.users_reached_and_bought}
              of={reached}
              active={filter === 'converted'}
              onClick={() => pick('converted')}
            />
            <Tile label="Pirko paketą" value={billing.buyers} active={filter === 'bought'} onClick={() => pick('bought')} />
          </div>

          {shown.length === 0 ? (
            <p className="m-0 py-6 text-center text-sm text-muted">Šį mėnesį dar nė vieno.</p>
          ) : (
            <ul className="free-list m-0 mt-1 min-h-0 flex-1 list-none overflow-y-auto p-0 pr-1" aria-label={FILTERS[filter].title}>
              {shown.map((user) => (
                <Row key={user.user_id} user={user} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
