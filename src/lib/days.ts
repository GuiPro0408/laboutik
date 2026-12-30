export type Locale = 'en' | 'fr';
/** A calendar day, `2027-01-14`. Compared as text, never as a moment: a day has no time zone. */
export type Day = string;

const DAY = 86_400_000;
const utc = (day: Day) => Date.parse(`${day}T00:00:00Z`);
const tags: Record<Locale, string> = { en: 'en-GB', fr: 'fr-FR' };

const part = (day: Day, locale: Locale, name: 'weekday' | 'month') =>
  new Intl.DateTimeFormat(tags[locale], { [name]: 'long', timeZone: 'UTC' }).format(utc(day));

export function todayInMauritius(now = new Date()): Day {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Indian/Mauritius', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** "14:05": when a sale was made. */
export const timeInMauritius = (now = new Date()): string =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Indian/Mauritius', hour: '2-digit', minute: '2-digit' }).format(now);

export const addDays = (day: Day, count: number): Day => new Date(utc(day) + count * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: Day, to: Day) => Math.round((utc(to) - utc(from)) / DAY);
export const isDay = (value: unknown): value is Day =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** One month after 31 January is the last day of February. */
export function addMonths(day: Day, count: number): Day {
  const months = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + count;
  const last = new Date(Date.UTC(Math.floor(months / 12), (months % 12) + 1, 0)).getUTCDate();
  const month = `${Math.floor(months / 12)}-${String((months % 12) + 1).padStart(2, '0')}`;
  return `${month}-${String(Math.min(Number(day.slice(8)), last)).padStart(2, '0')}`;
}

/** The next time a supplier comes, 0 being Sunday. Never today: the order would be too late. */
export const nextWeekday = (today: Day, weekday: number): Day => addDays(today, (weekday - new Date(utc(today)).getUTCDay() + 7) % 7 || 7);

const spokenDate = (day: Day, locale: Locale) => (locale === 'fr' && day.endsWith('-01') ? '1er' : String(Number(day.slice(8))));
/** "4 January", "1er janvier". */
export function sayDay(day: Day, locale: Locale, withYear = false): string {
  const said = `${spokenDate(day, locale)} ${part(day, locale, 'month')}`;
  return withYear ? `${said} ${day.slice(0, 4)}` : said;
}
/** "Thursday 7 January": for a message, which may be read tomorrow. */
export const sayFullDay = (day: Day, locale: Locale) => `${part(day, locale, 'weekday')} ${sayDay(day, locale)}`;
/** "from 2 to 8 January", and the day itself when there is only one. */
export function sayPeriod(from: Day, to: Day, locale: Locale): string {
  if (from === to) return sayFullDay(from, locale);
  const start = from.slice(0, 7) === to.slice(0, 7) ? spokenDate(from, locale) : sayDay(from, locale);
  return locale === 'fr' ? `du ${start} au ${sayDay(to, locale)}` : `from ${start} to ${sayDay(to, locale)}`;
}
/** "today", "tomorrow", "on Saturday", "next Thursday" when today is a Thursday. */
export function sayWeekday(day: Day, today: Day, locale: Locale): string {
  const away = daysBetween(today, day);
  const weekday = part(day, locale, 'weekday');
  if (locale === 'fr') return away === 0 ? 'aujourd’hui' : away === 1 ? 'demain' : away === 7 ? `${weekday} prochain` : weekday;
  return away === 0 ? 'today' : away === 1 ? 'tomorrow' : away === 7 ? `next ${weekday}` : `on ${weekday}`;
}

/** "Fri", "ven.": under a bar, where there is little room. */
export const shortWeekday = (day: Day, locale: Locale) =>
  new Intl.DateTimeFormat(tags[locale], { weekday: 'short', timeZone: 'UTC' }).format(utc(day));
export const shortDay = (day: Day, locale: Locale) => {
  const said = new Intl.DateTimeFormat(tags[locale], { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(utc(day));
  return locale === 'fr' ? said.replace(/^1 /, '1er ') : said;
};
export const weekdayOf = (day: Day) => new Date(utc(day)).getUTCDay();
