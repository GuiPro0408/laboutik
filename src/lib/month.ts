import { addDays, daysBetween, sayDay, sayFullDay, weekdayOf, type Day, type Locale } from './days';

/** `2027-01` */
export type Month = string;
export const monthOf = (day: Day): Month => day.slice(0, 7);

export function moveMonth(month: Month, by: number): Month {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5)) - 1 + by;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}
/** Its days, and the empty squares before the first one in a week that starts on Monday. */
export function monthDays(month: Month): { blanks: number; days: Day[] } {
  const first = `${month}-01`;
  const length = daysBetween(first, `${moveMonth(month, 1)}-01`);
  return { blanks: (weekdayOf(first) + 6) % 7, days: Array.from({ length }, (_, i) => addDays(first, i)) };
}
/** "January 2027" */
export const sayMonth = (month: Month, locale: Locale) => `${sayDay(`${month}-02`, locale).split(' ')[1]} ${month.slice(0, 4)}`;
/** 1 February 2027 is a Monday. */
export const weekLetters = (locale: Locale) =>
  Array.from({ length: 7 }, (_, i) => {
    const name = sayFullDay(addDays('2027-02-01', i), locale).split(' ')[0]!;
    return { letter: name[0]!.toUpperCase(), name };
  });
