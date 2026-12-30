import { addDays, addMonths, isDay, type Day } from './days';

/** How long the packets that arrive will keep: what one reads on them, roughly or exactly. */
export type Until = 'none' | 'week' | 'month' | 'quarter' | 'year' | 'other';

export const untilDay = (until: Until, today: Day, other = ''): Day | null =>
  ({
    none: null,
    week: addDays(today, 7),
    month: addMonths(today, 1),
    quarter: addMonths(today, 3),
    year: addMonths(today, 12),
    other: isDay(other) && other >= today ? other : null,
  })[until];
