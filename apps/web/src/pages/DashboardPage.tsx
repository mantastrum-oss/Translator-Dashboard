import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { BlockedUsersPanel } from '../components/BlockedUsersPanel';
import { BotStatus } from '../components/BotStatus';
import { FreeLimitCard } from '../components/FreeLimitCard';
import { KpiCard, type KpiChange } from '../components/KpiCard';
import { RateLimitedTable, TopRequestersTable } from '../components/ModerationTables';
import { MonthPicker } from '../components/MonthPicker';
import { LogoutIcon, RefreshIcon } from '../components/icons';
import { Toast, type ToastMessage } from '../components/Toast';
import { TrendChart } from '../components/TrendChart';
import { ServersTable, UsersTable } from '../components/UsageTables';
import { useDashboardData } from '../hooks/useMetrics';
import { DiscordUsersContext, useDiscordUsers, type DiscordUser } from '../hooks/useDiscordUsers';
import { capitalize } from '../lib/languages';
import { DEFAULT_USERS_VIEW, usersTable, type UsersView } from '../lib/userTable';
import { apiDelete, apiGet, apiPost, logout } from '../api/client';
import type { BlockedUserRow, BlockedUsersResponse } from '../types/metrics';
import { countOf, currentMonthUTC, formatLocalDateTime, formatMoney, formatNumber, formatPercent, monthGenitive, relativeChange, shortId, timeAgo } from '../lib/format';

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

  // "atnaujinta prieš 3 min.", kept current without reloading.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const loadedAt = data.month?.loadedAt;
  useEffect(() => setNow(Date.now()), [loadedAt]);

  // KPI changes against the same days of the month before (or the whole month before).
  const previous = data.month?.previous ?? null;
  const comparedWith = previous
    ? `${monthGenitive(previous.start)} ${previous.partial ? `1–${Number(previous.end.slice(8, 10))} d.` : 'mėnesiu'}`
    : null;
  const comparedTitle = previous
    ? capitalize(`${monthGenitive(previous.start)} ${previous.partial ? `1–${Number(previous.end.slice(8, 10))} d.` : 'mėn.'}`)
    : '';
  const change = (current: number, before: number, format: (value: number) => string): KpiChange | null => {
    const value = relativeChange(current, before);
    return value === null || !comparedWith ? null : { value, title: `${comparedTitle}: ${format(before)}` };
  };
  const prev = previous?.summary;

  return (
    <DiscordUsersContext.Provider value={discordUsers}>
      <div className="min-h-screen bg-page font-body text-fg">
        <header className="bg-hero shadow-[inset_0_-1px_0_rgb(238_235_255/10%)]">
          <div className="wrap flex h-[72px] items-center justify-between gap-4">
            <BotStatus />
            <button type="button" onClick={logout} className="btn btn-square" aria-label="Atsijungti">
              <LogoutIcon />
              <span className="txt lg-only" style={{ minWidth: 68 }}>
                Atsijungti
              </span>
            </button>
          </div>
        </header>

        <main className="wrap flex flex-col gap-8 pb-16 pt-8">
          <div className="mb-2 flex flex-wrap items-end justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-2">
              <h1 className="h1">Apžvalga</h1>
              <p className="m-0 text-base leading-6 text-lead">
                {capitalize(monthGenitive(month))} mėnesio vertimai, naudotojai ir pajamos
                {comparedWith && <> · lyginama su {comparedWith}</>}
                {loadedAt && (
                  <>
                    {' · '}
                    <time dateTime={loadedAt} title={formatLocalDateTime(loadedAt)}>
                      atnaujinta {timeAgo(loadedAt, now, { seconds: false })}
                    </time>
                  </>
                )}
              </p>
            </div>
            <div className="controls flex gap-2">
              <MonthPicker month={month} onChange={changeMonth} />
              <button
                type="button"
                onClick={() => void Promise.all([data.refresh(), loadBlocked()])}
                disabled={refreshing}
                aria-busy={refreshing}
                className="btn btn-primary"
              >
                <RefreshIcon spinning={refreshing} />
                <span className="txt" style={{ minWidth: 68 }}>
                  {refreshing ? 'Atnaujinama' : 'Atnaujinti'}
                </span>
              </button>
            </div>
          </div>

          {data.error && (
            <div role="alert" className="card !flex-row flex-wrap items-center justify-between !gap-3 !bg-danger/10 text-sm text-danger-fg !shadow-[inset_0_0_0_1px_rgb(255_107_129/40%)]">
              <span>Nepavyko įkelti duomenų. {data.error}</span>
              <button type="button" onClick={() => void data.refresh()} className="btn btn-sm btn-danger">
                Bandyti dar kartą
              </button>
            </div>
          )}

          <section className="kpis" aria-label="Pagrindiniai rodikliai">
            <KpiCard
              label="Simboliai"
              value={summary && formatNumber(summary.total_characters)}
              change={summary && prev && change(summary.total_characters, prev.total_characters, formatNumber)}
            />
            <KpiCard
              label="Vertimai"
              value={summary && formatNumber(summary.total_translations)}
              change={summary && prev && change(summary.total_translations, prev.total_translations, formatNumber)}
            />
            <KpiCard
              label="Sėkmingi"
              value={summary && (summary.total_translations ? formatPercent(summary.success_rate) : '—')}
              change={
                summary && prev && comparedWith && summary.total_translations && prev.total_translations
                  ? { value: summary.success_rate - prev.success_rate, points: true, title: `${comparedTitle}: ${formatPercent(prev.success_rate)}` }
                  : null
              }
              detail={summary && <span className={summary.failed_translations ? 'badge badge-danger' : ''}>{`${formatNumber(summary.failed_translations)} nepavyko`}</span>}
            />
            <KpiCard
              label="Aktyvūs naudotojai"
              value={summary && formatNumber(summary.unique_users)}
              change={summary && prev && change(summary.unique_users, prev.unique_users, formatNumber)}
              detail={summary && countOf(summary.unique_guilds, SERVERS)}
            />
            <KpiCard
              label="Pajamos"
              value={billing?.available ? formatMoney(billing.revenue_cents, billing.currency) : data.month ? '—' : null}
              quiet={billing?.available === true && billing.revenue_cents === 0}
              detail={billing?.available ? (billing.packs_sold ? countOf(billing.packs_sold, PACKS) : 'Šį mėnesį paketų dar niekas nepirko') : null}
            />
          </section>

          <section className="row-chart">
            <TrendChart rows={data.month?.timeseries.rows ?? null} />
            {/* As tall as the chart: on wide screens the card fills the row without
                making it taller, and its user list scrolls inside. */}
            <div className="free-wrap">
              <FreeLimitCard billing={billing} />
            </div>
          </section>

          <section className="row-2">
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

          <section className="row-2">
            <RateLimitedTable rows={data.month?.rateLimited.rows ?? []} blockedIds={blockedIds} onToggleBlock={toggleBlock} />
            <TopRequestersTable rows={data.month?.topRequesters.rows ?? []} blockedIds={blockedIds} onToggleBlock={toggleBlock} />
          </section>

          <BlockedUsersPanel
            rows={blocked}
            total={blockedTotal}
            loading={blockedLoading}
            error={blockedError}
            onBlock={(userId) => setBlock(userId, true)}
            onUnblock={(userId) => toggleBlock(userId, false)}
          />
        </main>
        <Toast toast={toast} onClose={closeToast} />
      </div>
    </DiscordUsersContext.Provider>
  );
}

