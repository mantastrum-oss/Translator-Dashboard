import { DEFAULT_USERS_VIEW, usersTable, type UsersView } from './userTable';
import type { DiscordUser } from '../hooks/useDiscordUsers';
import type { DashboardUserRow } from '../types/metrics';

const ANNA = '100000000000000001';
const BEN = '100000000000000002';
const CARL = '100000000000000003';
const DORA = '100000000000000004';

const row = (user_id: string, chars: number, failed: number, language: string | null): DashboardUserRow => ({
  user_id, translated_characters: chars, successful_events: 1, failed_events: failed, language
});
const ROWS = [row(ANNA, 300, 0, 'lt'), row(BEN, 900, 4, 'en'), row(CARL, 100, 1, null), row(DORA, 500, 2, 'en')];
const profile = (id: string, display_name: string, username: string): DiscordUser => ({ id, display_name, username, avatar_url: '' });
// Carl's name isn't known.
const PROFILES = new Map([[ANNA, profile(ANNA, 'Anna', 'anna.k')], [BEN, profile(BEN, 'Ben', 'benny')], [DORA, profile(DORA, 'Dora', 'dora_x')]]);

const view = (change: Partial<UsersView> = {}) => ({ ...DEFAULT_USERS_VIEW, ...change });
const ids = (change: Partial<UsersView> = {}, pageSize = 10) => usersTable(ROWS, view(change), PROFILES, pageSize).rows.map((r) => r.user_id);

describe('usersTable', () => {
  it('starts with most characters first', () => {
    expect(ids()).toEqual([BEN, DORA, ANNA, CARL]);
  });

  it('searches ID, display name and username, any case', () => {
    expect(ids({ query: '0003' })).toEqual([CARL]);
    expect(ids({ query: 'aNNa' })).toEqual([ANNA]);
    expect(ids({ query: '@benn' })).toEqual([BEN]);
    expect(ids({ query: '%' })).toEqual([]);
  });

  it('filters by language and counts users per language before that filter', () => {
    const table = usersTable(ROWS, view({ langs: ['en', 'none'] }), PROFILES, 10);
    expect(table.rows.map((r) => r.user_id)).toEqual([BEN, DORA, CARL]);
    expect(table.total).toBe(3);
    expect(table.languages).toEqual([{ code: 'en', count: 2 }, { code: 'lt', count: 1 }, { code: null, count: 1 }]);
    expect(usersTable(ROWS, view({ query: 'dora' }), PROFILES, 10).languages).toEqual([{ code: 'en', count: 1 }]);
  });

  it('sorts by each column, unknown names and languages last', () => {
    expect(ids({ sort: 'chars', dir: 'asc' })).toEqual([CARL, ANNA, DORA, BEN]);
    expect(ids({ sort: 'failed', dir: 'desc' })).toEqual([BEN, DORA, CARL, ANNA]);
    expect(ids({ sort: 'user', dir: 'asc' })).toEqual([ANNA, BEN, DORA, CARL]);
    expect(ids({ sort: 'user', dir: 'desc' })).toEqual([DORA, BEN, ANNA, CARL]);
    // Ties (Ben and Dora both "en") keep most characters first.
    expect(ids({ sort: 'lang', dir: 'asc' })).toEqual([BEN, DORA, ANNA, CARL]);
    expect(ids({ sort: 'lang', dir: 'desc' })).toEqual([ANNA, BEN, DORA, CARL]);
  });

  it('pages, keeping the page within the pages there are', () => {
    expect(ids({ page: 2 }, 3)).toEqual([CARL]);
    const table = usersTable(ROWS, view({ page: 5, query: 'en' }), PROFILES, 3);
    expect(table.page).toBe(1);
    expect(table.rows.map((r) => r.user_id)).toEqual([BEN]);
  });
});
