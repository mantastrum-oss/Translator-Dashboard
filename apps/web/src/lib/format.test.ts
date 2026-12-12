import { previousPeriod, relativeChange, timeAgo } from './format';

describe('previousPeriod', () => {
  it('compares a running month with the same days of the month before', () => {
    expect(previousPeriod('2026-12', '2026-12-12')).toEqual({ start: '2026-11-01', end: '2026-11-12', partial: true });
  });

  it('stops at the end of a shorter month before', () => {
    expect(previousPeriod('2026-03', '2026-03-31')).toEqual({ start: '2026-02-01', end: '2026-02-28', partial: true });
  });

  it('compares a finished month with the whole month before, across a year', () => {
    expect(previousPeriod('2026-01', '2026-12-12')).toEqual({ start: '2025-12-01', end: '2025-12-31', partial: false });
  });
});

describe('relativeChange', () => {
  it('gives the change as a share, or null without a base', () => {
    expect(relativeChange(112, 100)).toBeCloseTo(0.12);
    expect(relativeChange(5, 0)).toBeNull();
  });
});

describe('timeAgo', () => {
  const now = Date.parse('2026-12-12T12:00:00Z');
  it('says seconds, minutes or hours', () => {
    expect(timeAgo('2026-12-12T11:59:18Z', now)).toBe('prieš 42 s');
    expect(timeAgo('2026-12-12T11:59:18Z', now, { seconds: false })).toBe('ką tik');
    expect(timeAgo('2026-12-12T11:55:00Z', now)).toBe('prieš 5 min.');
    expect(timeAgo('2026-12-12T09:30:00Z', now)).toBe('prieš 2 val.');
  });
});
