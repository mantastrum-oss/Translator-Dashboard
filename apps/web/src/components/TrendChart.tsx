import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { TimeseriesRow } from '../types/metrics';
import { capitalize } from '../lib/languages';
import { formatNumber, monthGenitive } from '../lib/format';

const AXIS = { fill: '#7C82AE', fontSize: 12, fontFamily: 'Geist, sans-serif' };

function dayLabel(date: string) {
  return String(Number(date.slice(8, 10)));
}

/** "Gruodžio 1–12 d. · UTC". */
function rangeLabel(rows: TimeseriesRow[]): string {
  const first = rows[0].date;
  const last = rows[rows.length - 1].date;
  const days = first === last ? dayLabel(first) : `${dayLabel(first)}–${dayLabel(last)}`;
  return `${capitalize(monthGenitive(first))} ${days} d. · UTC`;
}

function Legend() {
  return (
    <span className="flex gap-4 text-xs leading-4 text-lead">
      <span className="flex items-center gap-2">
        <span className="h-1 w-3 rounded bg-primary" aria-hidden="true" />
        Visi
      </span>
      <span className="flex items-center gap-2">
        <span className="h-1 w-3 rounded bg-danger" aria-hidden="true" />
        Nepavykę
      </span>
    </span>
  );
}

/** Translations per UTC day; failed ones as a second, pink series. */
export function TrendChart({ rows }: { rows: TimeseriesRow[] | null }) {
  return (
    <section className="card h-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="h2">Vertimai per dieną</h2>
          {rows && rows.length > 0 && <span className="label">{rangeLabel(rows)}</span>}
        </div>
        <Legend />
      </div>
      {rows === null ? (
        <p className="m-0 py-16 text-center text-sm text-muted">—</p>
      ) : rows.length === 0 ? (
        <p className="m-0 py-16 text-center text-sm text-muted">Šį mėnesį vertimų nebuvo.</p>
      ) : (
        <div className="h-[272px]" role="img" aria-label={`Vertimai per dieną, ${rows.length} d.`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#7570FF" stopOpacity={0.35} />
                  <stop offset="1" stopColor="#7570FF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="rgb(238 235 255 / 8%)" strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={dayLabel} tick={AXIS} axisLine={false} tickLine={false} minTickGap={8} dy={8} height={32} />
              <YAxis
                allowDecimals={false}
                tick={AXIS}
                axisLine={false}
                tickLine={false}
                width={48}
                tickFormatter={(value: number) => formatNumber(value)}
              />
              <Tooltip
                formatter={(value: number, name: string) => [formatNumber(value), name === 'total' ? 'Visi' : 'Nepavykę']}
                labelFormatter={(label: string) => label}
                cursor={{ stroke: 'rgb(238 235 255 / 18%)' }}
                contentStyle={{
                  background: '#0B0C2A',
                  border: 0,
                  borderRadius: 10,
                  boxShadow: 'inset 0 0 0 1px rgb(238 235 255 / 18%)',
                  fontSize: 12,
                  color: '#EEEBFF'
                }}
                labelStyle={{ color: '#9AA0C3' }}
              />
              <Area type="monotone" dataKey="total" stroke="#7570FF" fill="url(#trend-fill)" strokeWidth={2} isAnimationActive={false} />
              <Area type="monotone" dataKey="failed" stroke="#FF6B81" fill="none" strokeWidth={2} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
