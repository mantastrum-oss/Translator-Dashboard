import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BlockedUsersPanel } from '../components/BlockedUsersPanel';
import { BotStatus } from '../components/BotStatus';
import { FreeLimitCard } from '../components/FreeLimitCard';
import { KpiCard } from '../components/KpiCard';
import { RateLimitedTable, TopRequestersTable } from '../components/ModerationTables';
import { MonthPicker } from '../components/MonthPicker';
import { RefreshIcon } from '../components/icons';
import { ThemeToggle } from '../components/ThemeToggle';
import { Toast, type ToastMessage } from '../components/Toast';
import { TrendChart } from '../components/TrendChart';
import { ServersTable, UsersTable } from '../components/UsageTables';
import { useDashboardData } from '../hooks/useMetrics';
import { DiscordUsersContext, useDiscordUsers, type DiscordUser } from '../hooks/useDiscordUsers';
import { DEFAULT_USERS_VIEW, usersTable, type UsersView } from '../lib/userTable';
import { apiDelete, apiGet, apiPost, logout } from '../api/client';
import type { BlockedUserRow, BlockedUsersResponse } from '../types/metrics';
import { countOf, currentMonthUTC, formatMoney, formatNumber, formatPercent, formatUtcTime, shortId } from '../lib/format';

const USERS_PAGE_SIZE = 10;
const SERVERS = { one: 'serveris', few: 'serveriai', other: 'serverių' };
const PACKS = { one: 'paketas', few: 'paketai', other: 'paketų' };

export function DashboardPage() {
  const [month, setMonth] = useState(currentMonthUTC());
  const [usersView, setUsersView] = useState<UsersView>(DEFAULT_USERS_VIEW);
  const [serversPage, setServersPage] = useState(1);
  const [serversQuery, setServersQuery] = useState('');

  const data = useDashboardData({ month, serversPage, serversQuery });
  const summary = data.month?.summary ?? null;
  const billing = data.month?.billing ?? null;

  // Blocked users: all of them, so every table can mark blocked rows.
  const [blocked, setBlocked] = useState<BlockedUserRow[]>([]);
  const [blockedTotal, setBlockedTotal] = useState(0);
  const [blockedLoading, setBlockedLoading] = useState(true);
  const [blockedError, setBlockedError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastId = useRef(0);
  // IDs with a block or unblock request in flight: ignore repeat clicks.
  const pending = useRef(new Set<string>());

  const loadBlocked = useCallback(async () => {
    setBlockedLoading(true);
    try {
      const response = await apiGet<BlockedUsersResponse>('/api/blocks/users', { page: 1, page_size: 200 });
      setBlocked(response.rows);
      setBlockedTotal(response.total_rows);
      setBlockedError(null);
    } catch (error) {
      setBlockedError((error as Error).message);
    } finally {
      setBlockedLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBlocked();
  }, [loadBlocked]);

  const blockedIds = useMemo(() => new Set(blocked.map((row) => row.user_id)), [blocked]);

  // Names and avatars the users list came with (the API keeps recent users'
  // names in memory).
  const knownProfiles = useMemo(() => {
    const profiles = new Map<string, DiscordUser | null>();
    (data.users?.rows ?? []).forEach((row) => row.profile && profiles.set(row.user_id, row.profile));
    return profiles;
  }, [data.users]);

  // Users card rows that came without a name, looked up once they're shown.
  const [usersToLookUp, setUsersToLookUp] = useState<string[]>([]);
  // Every user ID on the page without a known name, for usernames and avatars.
  const visibleUserIds = [
    ...usersToLookUp,
    ...(data.month?.rateLimited.rows ?? []).map((row) => row.user_id),
    ...(data.month?.topRequesters.rows ?? []).map((row) => row.user_id),
    ...blocked.map((row) => row.user_id),
    ...(billing?.free_limit_users ?? []).map((row) => row.user_id).filter((id) => !knownProfiles.has(id))
  ];
  const lookedUp = useDiscordUsers(visibleUserIds);
  const discordUsers = useMemo(() => new Map([...lookedUp, ...knownProfiles]), [lookedUp, knownProfiles]);

  // Search and name sort use every name known, also those looked up for the
  // screen, so a name you can see is a name you can find.
  const users = useMemo(() => usersTable(data.users?.rows ?? [], usersView, discordUsers, USERS_PAGE_SIZE), [data.users, usersView, discordUsers]);
  const unnamedOnPage = users.rows.filter((row) => !discordUsers.has(row.user_id)).map((row) => row.user_id).join(',');
  useEffect(() => {
    setUsersToLookUp(unnamedOnPage ? unnamedOnPage.split(',') : []);
  }, [unnamedOnPage]);

  const showToast = useCallback((text: string, undo?: () => void) => {
    toastId.current += 1;
    setToast({ id: toastId.current, text, undo });
  }, []);
  const closeToast = useCallback(() => setToast(null), []);

  const setBlock = useCallback(
    async (userId: string, block: boolean, withUndo = true): Promise<void> => {
      if (pending.current.has(userId)) return;
      pending.current.add(userId);
      try {
        if (block) await apiPost('/api/blocks/users', { user_id: userId });
        else await apiDelete(`/api/blocks/users/${userId}`);
        await loadBlocked();
        const name = discordUsers.get(userId)?.display_name ?? `Naudotojas ${shortId(userId)}`;
        showToast(
          `${block ? 'Užblokuota' : 'Atblokuota'}: ${name}.`,
          withUndo ? () => void setBlock(userId, !block, false) : undefined
        );
      } catch (error) {
        showToast(`Nepavyko ${block ? 'užblokuoti' : 'atblokuoti'} ${shortId(userId)}: ${(error as Error).message}`);
        throw error;
      } finally {
        pending.current.delete(userId);
      }
    },
    [loadBlocked, showToast, discordUsers]
  );

  const toggleBlock = useCallback((userId: string, block: boolean) => {
    setBlock(userId, block).catch(() => undefined);
  }, [setBlock]);

  function changeMonth(nextMonth: string) {
    setMonth(nextMonth);
    setUsersView((view) => ({ ...view, page: 1 }));
    setServersPage(1);
  }

  // Any change but a page turn goes back to page 1.
  const changeUsersView = useCallback((change: Partial<UsersView>) => {
    setUsersView((view) => ({ ...view, ...change, page: change.page ?? 1 }));
  }, []);
  const searchServers = useCallback((query: string) => {
    setServersQuery(query);
    setServersPage(1);
  }, []);

  const refreshing = data.loading;

  return (
    <DiscordUsersContext.Provider value={discordUsers}>
    <main className="min-h-screen bg-surf font-body text-ink">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-col gap-4 border-b border-ink/10 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-heading text-3xl sm:text-4xl">Vertėjo analitika</h1>
            <div className="flex items-center gap-3">
              <BotStatus />
              <ThemeToggle />
              <button type="button" onClick={logout} className="text-sm text-ink/70 transition hover:text-ink">
                Atsijungti
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <MonthPicker month={month} onChange={changeMonth} />
            <span className="text-sm text-ink/70">{data.month ? `Atnaujinta ${formatUtcTime(data.month.loadedAt)} UTC` : ''}</span>
            <button
              type="button"
              onClick={() => void Promise.all([data.refresh(), loadBlocked()])}
              disabled={refreshing}
              aria-busy={refreshing}
              aria-label={refreshing ? 'Atnaujinama' : 'Atnaujinti'}
              title="Atnaujinti"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-ink/20 text-ink/70 transition hover:border-ink/40 hover:text-ink disabled:cursor-wait"
            >
              <RefreshIcon spinning={refreshing} />
            </button>
          </div>
        </header>

        {data.error && (
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm">
            <span>Nepavyko įkelti duomenų. {data.error}</span>
            <button type="button" onClick={() => void data.refresh()} className="font-semibold text-coral hover:underline">
              Bandyti dar kartą
            </button>
          </div>
        )}

        <section className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5" aria-label="Pagrindiniai rodikliai">
          <KpiCard label="Simboliai" value={summary && formatNumber(summary.total_characters)} />
          <KpiCard label="Vertimai" value={summary && formatNumber(summary.total_translations)} />
          <KpiCard
            label="Sėkmingi"
            value={summary && (summary.total_translations ? formatPercent(summary.success_rate) : '—')}
            detail={summary && `${formatNumber(summary.failed_translations)} nepavyko`}
          />
          <KpiCard label="Naudotojai" value={summary && formatNumber(summary.unique_users)} detail={summary && countOf(summary.unique_guilds, SERVERS)} />
          <KpiCard
            label="Pajamos"
            value={billing?.available ? formatMoney(billing.revenue_cents, billing.currency) : data.month ? '—' : null}
            detail={billing?.available ? countOf(billing.packs_sold, PACKS) : null}
          />
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <TrendChart rows={data.month?.timeseries.rows ?? null} />
          </div>
          {/* As tall as the chart: on wide screens the card fills the row without
              making it taller, and its user list scrolls inside. */}
          <div className="relative h-[360px] lg:h-auto">
            <div className="absolute inset-0">
              <FreeLimitCard billing={billing} />
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <UsersTable
            rows={users.rows}
            page={users.page}
            pageSize={USERS_PAGE_SIZE}
            totalRows={users.total}
            overallTotal={data.users?.overall_total}
            languages={users.languages}
            view={usersView}
            onViewChange={changeUsersView}
            blockedIds={blockedIds}
            onToggleBlock={toggleBlock}
          />
          <ServersTable
            rows={(data.servers?.rows ?? []).map((row) => ({
              guild_id: row.guild_id,
              translated_characters: row.characters,
              successful_events: row.successful,
              failed_events: row.translations - row.successful
            }))}
            page={serversPage}
            pageSize={10}
            totalRows={data.servers?.total_rows ?? 0}
            overallTotal={data.servers?.overall_total}
            query={serversQuery}
            onPageChange={setServersPage}
            onSearch={searchServers}
          />
        </section>

        <section className="mt-6 grid gap-4 lg:grid-cols-2">
          <RateLimitedTable rows={data.month?.rateLimited.rows ?? []} blockedIds={blockedIds} onToggleBlock={toggleBlock} />
          <TopRequestersTable rows={data.month?.topRequesters.rows ?? []} blockedIds={blockedIds} onToggleBlock={toggleBlock} />
        </section>

        <section className="mt-6">
          <BlockedUsersPanel
            rows={blocked}
            total={blockedTotal}
            loading={blockedLoading}
            error={blockedError}
            onBlock={(userId) => setBlock(userId, true)}
            onUnblock={(userId) => toggleBlock(userId, false)}
          />
        </section>
      </div>
      <Toast toast={toast} onClose={closeToast} />
    </main>
    </DiscordUsersContext.Provider>
  );
}
