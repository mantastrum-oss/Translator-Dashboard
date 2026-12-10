import type { DiscordUser } from '../hooks/useDiscordUsers';
import { NO_LANGUAGE, type DashboardUserRow, type LanguageCount, type SortDir, type UserSort } from '../types/metrics';

/** What the Users card shows: search text, picked languages, sort and page. */
export interface UsersView {
  page: number;
  query: string;
  langs: string[];
  sort: UserSort;
  dir: SortDir;
}

export const DEFAULT_USERS_VIEW: UsersView = { page: 1, query: '', langs: [], sort: 'chars', dir: 'desc' };

export interface UsersTableView {
  /** Rows on the current page. */
  rows: DashboardUserRow[];
  /** Rows matching the search and language filter, on every page. */
  total: number;
  /** The page shown (the asked-for one, kept within the pages there are). */
  page: number;
  /** Users per language among those matching the search, most first; null code = none picked. */
  languages: LanguageCount[];
}

type Profiles = ReadonlyMap<string, DiscordUser | null>;

function matches(row: DashboardUserRow, needle: string, profile: DiscordUser | null | undefined): boolean {
  if (!needle || row.user_id.includes(needle)) return true;
  return !!profile && (profile.display_name.toLowerCase().includes(needle) || profile.username.toLowerCase().includes(needle));
}

function byText(a: string, b: string): number {
  return a.localeCompare(b, 'en', { sensitivity: 'base' });
}

function sorted(rows: DashboardUserRow[], profiles: Profiles, sort: UserSort, dir: SortDir): DashboardUserRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  // Most characters first breaks every tie, so rows never jump around.
  const base = [...rows].sort((a, b) => b.translated_characters - a.translated_characters || a.user_id.localeCompare(b.user_id));
  if (sort === 'chars') return base.sort((a, b) => sign * (a.translated_characters - b.translated_characters));
  if (sort === 'failed') return base.sort((a, b) => sign * (a.failed_events - b.failed_events));
  if (sort === 'user') {
    const name = (row: DashboardUserRow) => profiles.get(row.user_id)?.display_name;
    // Users without a known name keep the default order, after the named ones.
    const named = base.filter((row) => name(row)).sort((a, b) => sign * byText(name(a)!, name(b)!));
    return [...named, ...base.filter((row) => !name(row))];
  }
  const withLanguage = base.filter((row) => row.language).sort((a, b) => sign * byText(a.language!, b.language!));
  return [...withLanguage, ...base.filter((row) => !row.language)];
}

/**
 * Search (part of the ID, display name or username, any case; a leading @ is
 * ignored), language filter, sort and page, over the month's users.
 */
export function usersTable(rows: DashboardUserRow[], view: UsersView, profiles: Profiles, pageSize: number): UsersTableView {
  const needle = view.query.trim().toLowerCase().replace(/^@/, '');
  const matching = rows.filter((row) => matches(row, needle, profiles.get(row.user_id)));

  const counts = new Map<string | null, number>();
  matching.forEach((row) => counts.set(row.language ?? null, (counts.get(row.language ?? null) ?? 0) + 1));
  const languages = [...counts].map(([code, count]) => ({ code, count }));
  languages.sort((a, b) => Number(a.code === null) - Number(b.code === null) || b.count - a.count || (a.code ?? '').localeCompare(b.code ?? ''));

  const filtered = view.langs.length ? matching.filter((row) => view.langs.includes(row.language ?? NO_LANGUAGE)) : matching;
  const ordered = sorted(filtered, profiles, view.sort, view.dir);
  const pages = Math.max(1, Math.ceil(ordered.length / pageSize));
  const page = Math.min(view.page, pages);
  return { rows: ordered.slice((page - 1) * pageSize, page * pageSize), total: ordered.length, page, languages };
}
