import { useState } from 'react';

import { useDiscordUser } from '../hooks/useDiscordUsers';
import type { BillingResponse, FreeLimitUser } from '../types/metrics';
import { formatNumber, formatUtcDay } from '../lib/format';

type Filter = 'all' | 'reached' | 'bought' | 'converted';

const FILTERS: Record<Filter, { title: string; match: (user: FreeLimitUser) => boolean }> = {
  all: { title: 'Reached the limit or bought', match: () => true },
  reached: { title: 'Reached the limit', match: (user) => user.reached },
  bought: { title: 'Bought a pack', match: (user) => user.first_pack_at !== null },
  converted: { title: 'Reached the limit, then bought', match: (user) => user.reached && user.first_pack_at !== null }
};

function users(count: number) {
  return `${formatNumber(count)} ${count === 1 ? 'user' : 'users'}`;
}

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
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-w-0 flex-col gap-0.5 rounded-lg bg-ink/5 px-2.5 py-2 text-left transition hover:bg-ink/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${active ? 'ring-2 ring-inset ring-accent' : ''}`}
    >
      <span className="truncate text-xs text-ink/70">{label}</span>
      <span className="font-heading text-xl tabular-nums">
        {formatNumber(value)}
        {of !== undefined && <span className="font-body text-sm text-ink/70"> / {formatNumber(of)}</span>}
      </span>
      {share !== null && (
        <span className="mt-0.5 flex h-1 overflow-hidden rounded-full bg-amber/40" aria-hidden="true">
          <span className="bg-accent" style={{ width: `${share}%` }} />
        </span>
      )}
    </button>
  );
}

function Row({ user }: { user: FreeLimitUser }) {
  const profile = useDiscordUser(user.user_id);
  return (
    <li className="flex h-9 items-center justify-between gap-2 border-t border-ink/10">
      <span className="flex min-w-0 items-center gap-2" title={`${formatNumber(user.used_chars)} chars this month · ${user.user_id}`}>
        {profile ? (
          <>
            <img src={profile.avatar_url} alt="" width={24} height={24} loading="lazy" referrerPolicy="no-referrer" className="h-6 w-6 shrink-0 rounded-full bg-ink/10" />
            <span className="truncate text-sm">
              <span className="font-semibold">{profile.display_name}</span>
              {profile.username !== profile.display_name && <span className="text-ink/60"> @{profile.username}</span>}
            </span>
          </>
        ) : (
          <span className="truncate font-mono text-xs">{user.user_id}</span>
        )}
      </span>
      <span className="flex shrink-0 gap-1 text-xs font-semibold">
        {user.reached && <span className="rounded-full bg-amber/20 px-2 py-0.5">Limit</span>}
        {user.first_pack_at && <span className="rounded-full bg-accent/25 px-2 py-0.5">Pack {formatUtcDay(user.first_pack_at)}</span>}
      </span>
    </li>
  );
}

/**
 * Who used up the free monthly characters, who bought a pack, and how many of
 * those who reached the limit then bought. The tiles filter the list; the list
 * scrolls inside the card, which is as tall as the chart beside it.
 */
export function FreeLimitCard({ billing }: { billing: BillingResponse | null }) {
  const [filter, setFilter] = useState<Filter>('all');
  const ready = billing?.available ?? false;
  const people = billing?.free_limit_users ?? [];
  const shown = people.filter(FILTERS[filter].match);
  const reached = billing?.users_reached_free_limit ?? 0;
  const pick = (next: Filter) => setFilter((current) => (current === next ? 'all' : next));
  const limit = billing ? `${formatNumber(billing.free_monthly_chars / 1000)}k chars` : '';

  return (
    <section className="flex h-full min-h-0 flex-col rounded-2xl bg-white p-4 shadow-panel">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="font-heading text-lg text-ink">
          Free limit <span className="font-body text-sm text-ink/70">{limit}</span>
        </h2>
        <a href="#users-card" className="text-sm font-semibold text-ink/70 transition hover:text-ink hover:underline">
          Users card →
        </a>
      </div>

      {!billing ? (
        <p className="py-8 text-center text-sm text-ink/70">—</p>
      ) : !ready ? (
        <p className="py-8 text-center text-sm text-ink/70">Needs the Supabase connection.</p>
      ) : (
        <>
          <div className="grid shrink-0 grid-cols-3 gap-1.5">
            <Tile label="Reached limit" value={reached} active={filter === 'reached'} onClick={() => pick('reached')} />
            <Tile label="Bought a pack" value={billing.buyers} active={filter === 'bought'} onClick={() => pick('bought')} />
            <Tile
              label="Then bought"
              value={billing.users_reached_and_bought}
              of={reached}
              active={filter === 'converted'}
              onClick={() => pick('converted')}
            />
          </div>

          <div className="mb-0.5 mt-2.5 flex shrink-0 justify-between text-xs text-ink/70">
            <span>{FILTERS[filter].title}</span>
            <span>{users(shown.length)}</span>
          </div>
          {shown.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink/70">No one yet this month.</p>
          ) : (
            <ul className="min-h-0 flex-1 overflow-y-auto pr-1" aria-label={FILTERS[filter].title}>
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
