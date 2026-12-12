import { useEffect, useState } from 'react';

import { apiGet } from '../api/client';
import mascot from '../assets/mascot.png';
import { formatUtcTime } from '../lib/format';

interface BotStatusResponse {
  status: string;
  online: boolean;
  guild_count: number;
  last_heartbeat_utc: string | null;
}

type State = { online: boolean | null; heartbeat: string | null };

/** "prieš 42 s", "prieš 5 min.", "prieš 2 val." */
function ago(iso: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return `prieš ${seconds} s`;
  if (seconds < 3600) return `prieš ${Math.floor(seconds / 60)} min.`;
  return `prieš ${Math.floor(seconds / 3600)} val.`;
}

const RING = {
  online: { ring: '#4ADE80', glow: '0 0 18px rgb(74 222 128 / 45%)', bg: 'rgb(74 222 128 / 8%)', text: '#86EFAC' },
  offline: { ring: '#FF6B81', glow: '', bg: 'rgb(255 107 129 / 8%)', text: '#FF9AA8' },
  checking: { ring: '#FBBF24', glow: '', bg: 'rgb(251 191 36 / 8%)', text: '#FCD34D' }
};

/**
 * The header's brand block: the mascot in a status ring (green when the bot
 * answers, pink when it doesn't), the title, and a status line with the last
 * heartbeat. Checked every minute, so a bot that stops shows up without a reload.
 */
export function BotStatus() {
  const [state, setState] = useState<State>({ online: null, heartbeat: null });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    function check() {
      apiGet<BotStatusResponse>('/api/bot/status', {})
        .then((response) => {
          if (active) setState({ online: response.online, heartbeat: response.last_heartbeat_utc });
        })
        .catch(() => {
          if (active) setState((current) => ({ online: false, heartbeat: current.heartbeat }));
        });
    }
    check();
    const poll = window.setInterval(check, 60_000);
    const tick = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => {
      active = false;
      window.clearInterval(poll);
      window.clearInterval(tick);
    };
  }, []);

  const kind = state.online === null ? 'checking' : state.online ? 'online' : 'offline';
  const look = RING[kind];
  const label = kind === 'checking' ? 'Tikrinamas botas' : kind === 'online' ? 'Botas veikia' : 'Botas nepasiekiamas';
  const detail = !state.heartbeat
    ? null
    : kind === 'offline'
      ? `paskutinis signalas ${formatUtcTime(state.heartbeat)} UTC`
      : `signalas ${ago(state.heartbeat, now)}`;

  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        className="relative inline-flex size-12 flex-none items-center justify-center rounded-full"
        style={{ background: look.bg, boxShadow: [`0 0 0 2px ${look.ring}`, look.glow].filter(Boolean).join(', ') }}
        aria-hidden="true"
      >
        <img
          src={mascot}
          alt=""
          width={44}
          height={44}
          className="size-11"
          style={kind === 'offline' ? { filter: 'grayscale(1)', opacity: 0.5 } : undefined}
        />
        <span
          className="absolute bottom-0 right-0 size-3 rounded-full"
          style={{ background: look.ring, boxShadow: '0 0 0 3px #020214' }}
        />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-heading text-xl font-semibold leading-7 text-fg">Vertėjo analitika</span>
        <span className="truncate text-xs leading-4 text-muted" role="status">
          <span style={{ color: look.text }} className="font-medium">
            {label}
          </span>
          {detail && <> · {detail}</>}
        </span>
      </span>
    </div>
  );
}
