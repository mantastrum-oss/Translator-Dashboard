import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import type { TimeseriesRow } from '../types/metrics';
import { capitalize } from '../lib/languages';
import { formatNumber, formatPercent, monthGenitive } from '../lib/format';

const AXIS = { fill: '#7C82AE', fontSize: 12, fontFamily: 'Geist, sans-serif' };
const GRID = 'rgb(238 235 255 / 14%)';

/** "12-05 · Visi 2 310 · Nepavykę 23 (1,0 %)", shared by both parts of the chart. */
function DayTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: TimeseriesRow }> }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="menu-pop flex flex-col gap-1 px-3 py-2 text-xs leading-4">
      <span className="text-muted">{row.date}</span>
      <span className="flex items-center gap-2 text-fg">
        <span className="h-1 w-3 rounded bg-primary" aria-hidden="true" />
        Visi: {formatNumber(row.total)}
      </span>
      <span className="flex items-center gap-2 text-fg">
        <span className="h-1 w-3 rounded bg-danger" aria-hidden="true" />
        Nepavykę: {formatNumber(row.failed)}
        {row.total > 0 && <span className="text-muted">({formatPercent(row.failed / row.total)})</span>}
      </span>
    </div>
  );
}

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
        <div className="flex flex-col gap-2" role="img" aria-label={`Vertimai per dieną, ${rows.length} d.; nepavykę – atskiroje juostoje apačioje`}>
          {/* All translations, on their own scale. */}
          <div className="h-[184px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={rows} syncId="trend" margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#7570FF" stopOpacity={0.35} />
                    <stop offset="1" stopColor="#7570FF" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
                <XAxis dataKey="date" hide />
                <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} width={48} tickFormatter={(value: number) => formatNumber(value)} />
                <Tooltip content={<DayTooltip />} cursor={{ stroke: 'rgb(238 235 255 / 18%)' }} />
                <Area type="monotone" dataKey="total" stroke="#7570FF" fill="url(#trend-fill)" strokeWidth={2} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          {/* Failed ones in a strip of their own, so a few dozen don't vanish under thousands. */}
          <span className="label pl-12 !text-danger-fg">Nepavykę</span>
          <div className="-mt-1 h-[60px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} syncId="trend" margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke={GRID} strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={dayLabel} tick={AXIS} axisLine={false} tickLine={false} minTickGap={8} dy={4} height={24} />
                <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} width={48} tickCount={2} tickFormatter={(value: number) => formatNumber(value)} />
                <Tooltip content={<DayTooltip />} cursor={{ fill: 'rgb(238 235 255 / 6%)' }} />
                <Bar dataKey="failed" fill="#FF6B81" radius={[2, 2, 0, 0]} maxBarSize={16} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}
