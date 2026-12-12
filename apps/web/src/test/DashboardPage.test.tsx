import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import App from '../App';

const USER = '123456789012345678';

function rateLimitedRows(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    rank: index + 1,
    user_id: `5000000000000000${String(index).padStart(2, '0')}`,
    blocked_attempts: 20 - index,
    attempted_characters: 1846,
    guild_count: 1,
    first_blocked_at: '2026-08-02T10:00:00Z',
    last_blocked_at: '2026-08-14T20:10:00Z'
  }));
}

const BOB = '200000000000000001';
const ANN = '200000000000000002';
const NOBODY = '200000000000000003';
const profile = (id: string, name: string) => ({ id, username: name.toLowerCase(), display_name: name, avatar_url: 'https://cdn.discordapp.com/embed/avatars/1.png' });
// USER has no profile yet, so the page looks it up; Bob and Ann come with theirs.
const USERS = [
  { user_id: USER, translated_characters: 37256, successful_events: 8, failed_events: 7, language: 'lt', profile: null },
  { user_id: BOB, translated_characters: 1200, successful_events: 3, failed_events: 2, language: 'en', profile: profile(BOB, 'Bob') },
  { user_id: ANN, translated_characters: 500, successful_events: 2, failed_events: 9, language: 'en', profile: profile(ANN, 'Ann') },
  { user_id: NOBODY, translated_characters: 50, successful_events: 1, failed_events: 0, language: null, profile: null }
];

let blockedRows: { user_id: string; blocked_at: string }[] = [];
let discordAvailable = false;

function mockResponse(url: string, init?: RequestInit) {
  if (url.includes('/api/blocks/users')) {
    if (init?.method === 'POST') {
      const { user_id } = JSON.parse(String(init.body)) as { user_id: string };
      blockedRows = [{ user_id, blocked_at: '2026-08-14T20:10:00Z' }];
      return { status: 'blocked' };
    }
    if (init?.method === 'DELETE') {
      blockedRows = [];
      return { status: 'unblocked' };
    }
    return { page: 1, page_size: 200, total_rows: blockedRows.length, rows: blockedRows };
  }
  if (url.includes('/summary')) {
    return {
      start: '2026-08-01', end: '2026-08-31', generated_at: new Date().toISOString(),
      total_translations: 5785, successful_translations: 5663, failed_translations: 122,
      total_characters: 622679, success_rate: 0.9789, unique_users: 400, unique_guilds: 132
    };
  }
  if (url.includes('/billing')) {
    return {
      month: '2026-08', available: true, free_monthly_chars: 15000, packs_sold: 5, revenue_cents: 2300,
      currency: 'eur', users_reached_free_limit: 12, users_reached_and_bought: 4, buyers: 5,
      free_limit_users: [
        { user_id: USER, used_chars: 23000, reached: true, first_pack_at: '2026-08-04T10:00:00+00:00' },
        { user_id: '400000000000000077', used_chars: 15000, reached: true, first_pack_at: null },
        { user_id: '400000000000000088', used_chars: 4000, reached: false, first_pack_at: '2026-08-02T08:00:00+00:00' }
      ]
    };
  }
  if (url.includes('/dashboard/users')) {
    return { start: '2026-08-01', end: '2026-08-31', overall_total: 1438, rows: USERS };
  }
  if (url.includes('/guilds')) {
    return { start: '2026-08-01', end: '2026-08-31', page: 1, page_size: 10, total_rows: 1, rows: [{ guild_id: '900000000000000001', translations: 8, successful: 8, characters: 216289 }] };
  }
  if (url.includes('/timeseries')) return { start: '2026-08-01', end: '2026-08-31', rows: [] };
  if (url.includes('/rate-limit-abusers')) return { start: '2026-08-01', end: '2026-08-31', rows: rateLimitedRows(20) };
  if (url.includes('/top-abusers')) return { start: '2026-08-01', end: '2026-08-31', rows: [] };
  if (url.includes('/api/discord/users')) {
    if (!discordAvailable) return { available: false, users: {} };
    const asked = new URL(url).searchParams.get('ids')?.split(',') ?? [];
    return {
      available: true,
      users: asked.includes(USER) ? { [USER]: { id: USER, username: 'alice', display_name: 'Alice', avatar_url: 'https://cdn.discordapp.com/embed/avatars/1.png' } } : {}
    };
  }
  if (url.includes('/bot/status')) return { status: 'ok', online: true, guild_count: 1, last_heartbeat_utc: null };
  return {};
}

function mockApi() {
  return vi.spyOn(globalThis, 'fetch').mockImplementation((input: RequestInfo | URL, init?: RequestInit) =>
    Promise.resolve(new Response(JSON.stringify(mockResponse(String(input), init)), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  );
}

describe('DashboardPage', () => {
  beforeEach(() => {
    blockedRows = [];
    discordAvailable = false;
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows the key numbers, formatted', async () => {
    mockApi();
    render(<App />);
    const kpis = within(screen.getByRole('region', { name: 'Pagrindiniai rodikliai' }));
    expect(await kpis.findByText('622 679')).toBeInTheDocument();
    expect(kpis.getByText('97,9 %')).toBeInTheDocument();
    expect(kpis.getByText('122 nepavyko')).toBeInTheDocument();
    expect(kpis.getByText('132 serveriai')).toBeInTheDocument();
    expect(kpis.getByText('23 €')).toBeInTheDocument();
    expect(kpis.getByText('5 paketai')).toBeInTheDocument();
    expect(await screen.findByText('37 256')).toBeInTheDocument();
  });

  it('lists who reached the free limit and who bought, and the tiles filter the list', async () => {
    mockApi();
    render(<App />);
    const reachedTile = await screen.findByRole('button', { name: /Pasiekė limitą/ });
    expect(reachedTile).toHaveTextContent('12');
    expect(screen.getByRole('button', { name: /Pirko paketą/ })).toHaveTextContent('5');
    const thenBought = screen.getByRole('button', { name: /Tada pirko/ });
    expect(thenBought).toHaveTextContent('33 %');
    expect(thenBought).toHaveTextContent('4 iš 12');

    const list = () => within(screen.getByRole('list', { name: /Pasiekė limitą|Pirko paketą/ }));
    expect(list().getAllByRole('listitem')).toHaveLength(3);
    expect(list().getByText('Paketas 08-04')).toBeInTheDocument();
    expect(list().getAllByText('Limitas')).toHaveLength(2);

    fireEvent.click(thenBought);
    expect(thenBought).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('list', { name: 'Pasiekė limitą, tada pirko' })).toBeInTheDocument();
    expect(list().getAllByRole('listitem')).toHaveLength(1);
    expect(list().getByText(USER)).toBeInTheDocument();

    fireEvent.click(thenBought);
    expect(list().getAllByRole('listitem')).toHaveLength(3);
  });

  it('shows dashes and Retry instead of zeros when loading fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}', { status: 500 }));
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Bandyti dar kartą' }, { timeout: 4000 })).toBeInTheDocument();
    const kpis = within(screen.getByRole('region', { name: 'Pagrindiniai rodikliai' }));
    expect(kpis.getAllByText('—').length).toBeGreaterThanOrEqual(4);
    expect(kpis.queryByText('0')).not.toBeInTheDocument();
  });

  it('blocks from the row menu and can undo it', async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi();
    render(<App />);
    await screen.findByText('37 256');

    await user.click(screen.getAllByRole('button', { name: `Veiksmai: ${USER}` })[0]);
    await user.click(screen.getByRole('menuitem', { name: 'Blokuoti naudotoją' }));

    expect(await screen.findByText('Užblokuota: Naudotojas …5678.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith('/api/blocks/users') && init?.method === 'POST')).toBe(true);
    expect(await screen.findAllByText('Užblokuotas')).not.toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Atšaukti' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([url, init]) => String(url).endsWith(`/api/blocks/users/${USER}`) && init?.method === 'DELETE')).toBe(true)
    );
  });

  it('searches users by name or ID in the browser, without asking the API again', async () => {
    const fetchMock = mockApi();
    render(<App />);
    await screen.findByText('37 256');
    const usersCalls = () => fetchMock.mock.calls.filter(([url]) => String(url).includes('/api/dashboard/users')).length;
    const calls = usersCalls();

    fireEvent.change(screen.getByLabelText('Ieškoti pagal vardą, @naudotoją arba ID'), { target: { value: '@BO' } });
    await waitFor(() => expect(screen.queryByText('37 256')).not.toBeInTheDocument());
    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.queryByText('Ann')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Ieškoti pagal vardą, @naudotoją arba ID'), { target: { value: '0003' } });
    await waitFor(() => expect(screen.getByText(NOBODY)).toBeInTheDocument());
    expect(screen.queryByText('Bob')).not.toBeInTheDocument();
    expect(usersCalls()).toBe(calls);
  });

  it('sorts users by a column, then flips the order', async () => {
    const user = userEvent.setup();
    mockApi();
    render(<App />);
    await screen.findByText('37 256');
    const usersCard = within(screen.getByRole('heading', { name: /^Naudotojai/ }).closest('section')!);
    const order = () => usersCard.getAllByRole('row').slice(1).map((row) => row.querySelector('.font-mono')?.textContent);

    expect(order()).toEqual([USER, BOB, ANN, NOBODY]);
    await user.click(usersCard.getByRole('button', { name: /^Naudotojas/ }));
    // Named users A→Z, then those without a known name.
    expect(order()).toEqual([ANN, BOB, USER, NOBODY]);
    expect(usersCard.getByRole('columnheader', { name: /^Naudotojas/ })).toHaveAttribute('aria-sort', 'ascending');
    await user.click(usersCard.getByRole('button', { name: /^Naudotojas/ }));
    expect(order()).toEqual([BOB, ANN, USER, NOBODY]);

    await user.click(usersCard.getByRole('button', { name: /^Nepavykę/ }));
    expect(order()).toEqual([ANN, USER, BOB, NOBODY]);
  });

  it('filters users by language from the list, the chips and the table', async () => {
    const user = userEvent.setup();
    mockApi();
    render(<App />);
    await screen.findByText('37 256');
    const usersCard = within(screen.getByRole('heading', { name: /^Naudotojai/ }).closest('section')!);

    await user.click(usersCard.getByRole('button', { name: 'Kalbos' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Filtruoti pagal kalbą' }));
    expect(dialog.getByText('Be kalbos')).toBeInTheDocument();
    await user.type(dialog.getByLabelText('Ieškoti kalbos'), 'angl');
    expect(dialog.queryByText('Lietuvių')).not.toBeInTheDocument();
    await user.click(dialog.getByRole('checkbox'));
    await user.click(dialog.getByRole('button', { name: 'Baigti' }));
    expect(usersCard.queryByText('37 256')).not.toBeInTheDocument();
    expect(usersCard.getByText('Bob')).toBeInTheDocument();
    expect(usersCard.getByText('Ann')).toBeInTheDocument();

    await user.click(usersCard.getByRole('button', { name: 'Pašalinti kalbos filtrą: anglų' }));
    await user.click(usersCard.getByRole('button', { name: 'Rodyti tik naudotojus, kurių kalba – lietuvių' }));
    expect(usersCard.getByText('37 256')).toBeInTheDocument();
    expect(usersCard.queryByText('Bob')).not.toBeInTheDocument();
  });

  it('shows the top 10 rate-limited users until Show all', async () => {
    const user = userEvent.setup();
    mockApi();
    render(<App />);
    const show = await screen.findByRole('button', { name: 'Rodyti visus (20)' });
    expect(screen.queryByText('500000000000000015')).not.toBeInTheDocument();
    await user.click(show);
    expect(screen.getByText('500000000000000015')).toBeInTheDocument();
  });

  it('keeps the month in the picker', async () => {
    mockApi();
    render(<App />);
    const input = screen.getByLabelText('Mėnuo') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '2026-09' } });
    expect(input.value).toBe('2026-09');
    await screen.findByText('37 256');
  });

  it('shows usernames and avatars when the API has them', async () => {
    const user = userEvent.setup();
    discordAvailable = true;
    const fetchMock = mockApi();
    render(<App />);

    // In the Users card and in the Free limit card's list.
    expect(await screen.findAllByText('Alice')).toHaveLength(2);
    expect(screen.getByText(USER)).toBeInTheDocument();
    const lookups = fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/api/discord/users'));
    expect(lookups.some((url) => url.includes(USER))).toBe(true);

    await user.click(screen.getAllByRole('button', { name: `Veiksmai: ${USER}` })[0]);
    await user.click(screen.getByRole('menuitem', { name: 'Blokuoti naudotoją' }));
    expect(await screen.findByText('Užblokuota: Alice.')).toBeInTheDocument();
  });
  it('finds a user by a name looked up for the screen, not only by names the list came with', async () => {
    discordAvailable = true;
    mockApi();
    render(<App />);
    const usersCard = within(screen.getByRole('heading', { name: /^Naudotojai/ }).closest('section')!);
    expect(await usersCard.findByText('Alice')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Ieškoti pagal vardą, @naudotoją arba ID'), { target: { value: 'alic' } });
    await waitFor(() => expect(usersCard.queryByText('Bob')).not.toBeInTheDocument());
    expect(usersCard.getByText('Alice')).toBeInTheDocument();
  });
});
