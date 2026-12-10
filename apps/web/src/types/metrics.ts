import type { DiscordUser } from '../hooks/useDiscordUsers';

export interface OverviewResponse {
  month: string;
  timezone: string;
  generated_at: string;
  totals: {
    total_events: number;
    successful_events: number;
    failed_events: number;
    success_rate: number;
    total_characters: number;
    unique_users: number;
    unique_servers: number;
  };
}

export interface UserRow {
  user_id: string;
  translated_characters: number;
  successful_events: number;
  failed_events: number;
  /** Language the user picked in the bot; null/absent if never picked. */
  language?: string | null;
}

export interface ServerRow {
  guild_id: string;
  translated_characters: number;
  successful_events: number;
  failed_events: number;
}

export interface ErrorRow {
  error_code: string;
  count: number;
}

export interface LanguageRow {
  target_lang: string;
  successful_characters: number;
}

export interface LanguageCount {
  /** null: users who never picked a language. */
  code: string | null;
  count: number;
}

export type UserSort = 'user' | 'lang' | 'chars' | 'failed';
export type SortDir = 'asc' | 'desc';

/** The language filter's value for users who never picked a language. */
export const NO_LANGUAGE = 'none';

export interface PaginatedUsersResponse {
  month: string;
  timezone: string;
  page: number;
  page_size: number;
  total_rows: number;
  rows: UserRow[];
  /** Every user who has ever used the bot (ignores month and search). */
  overall_total?: number | null;
}

export interface DashboardUserRow extends UserRow {
  /** Discord name and avatar if the API had them in memory; null until looked up. */
  profile?: DiscordUser | null;
}

/** Every user active in the month, most characters first (no paging). */
export interface DashboardUsersResponse {
  start: string;
  end: string;
  rows: DashboardUserRow[];
  /** Every user who has ever used the bot (ignores the month). */
  overall_total: number;
}

export interface PaginatedServersResponse {
  month: string;
  timezone: string;
  page: number;
  page_size: number;
  total_rows: number;
  rows: ServerRow[];
}

export interface ErrorsResponse {
  month: string;
  timezone: string;
  generated_at: string;
  rows: ErrorRow[];
}

export interface LanguagesResponse {
  month: string;
  timezone: string;
  generated_at: string;
  rows: LanguageRow[];
}

export interface TimeseriesRow {
  date: string;
  total: number;
  successful: number;
  failed: number;
  characters: number;
}

export interface TimeseriesResponse {
  start: string;
  end: string;
  rows: TimeseriesRow[];
}

export interface SourceRow {
  source: string;
  count: number;
}

export interface SourcesResponse {
  start: string;
  end: string;
  rows: SourceRow[];
}

export interface DashboardSummaryResponse {
  start: string;
  end: string;
  guild_id?: string | null;
  generated_at: string;
  total_translations: number;
  successful_translations: number;
  failed_translations: number;
  total_characters: number;
  success_rate: number;
  unique_users: number;
  unique_guilds: number;
}

export interface GuildsResponse {
  start: string;
  end: string;
  page: number;
  page_size: number;
  total_rows: number;
  rows: Array<{ guild_id: string; translations: number; successful: number; characters: number }>;
  /** Servers the bot is in (or every server ever seen if the bot hasn't reported). */
  overall_total?: number | null;
}

export interface RateLimitAbuserRow {
  rank: number;
  user_id: string;
  blocked_attempts: number;
  attempted_characters: number;
  guild_count: number;
  first_blocked_at: string;
  last_blocked_at: string;
}

export interface RateLimitAbusersResponse {
  start: string;
  end: string;
  rows: RateLimitAbuserRow[];
}

export interface TopAbuserRow {
  rank: number;
  user_id: string;
  request_count: number;
  successful_count: number;
  failed_count: number;
  success_rate: number;
}

export interface TopAbusersResponse {
  start: string;
  end: string;
  rows: TopAbuserRow[];
}

export interface BlockedUserRow {
  user_id: string;
  blocked_at: string;
}

export interface BlockedUsersResponse {
  rows: BlockedUserRow[];
  page: number;
  page_size: number;
  total_rows: number;
}

/** Reached the free monthly limit, bought a pack, or both. */
export interface FreeLimitUser {
  user_id: string;
  used_chars: number;
  reached: boolean;
  /** First pack bought this month, ISO time; null if none. */
  first_pack_at: string | null;
}

export interface BillingResponse {
  month: string;
  available: boolean;
  free_monthly_chars: number;
  packs_sold: number;
  revenue_cents: number;
  currency: string;
  users_reached_free_limit: number;
  users_reached_and_bought: number;
  buyers: number;
  /** Reached and bought first, then reached only, then bought only. */
  free_limit_users: FreeLimitUser[];
}
