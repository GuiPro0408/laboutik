import { describe, expect, it } from 'vitest';
import { monthDays, moveMonth, sayMonth, weekLetters } from './month';

describe('a month on the calendar', () => {
  it('starts on a Monday, with empty squares before the first', () => {
    const january = monthDays('2027-01');
    expect(january.blanks).toBe(4);
    expect([january.days[0], january.days.at(-1), january.days.length]).toEqual(['2027-01-01', '2027-01-31', 31]);
    expect(monthDays('2027-02').blanks).toBe(0);
    expect(monthDays('2028-02').days).toHaveLength(29);
  });
  it('goes over the end of the year', () => {
    expect(moveMonth('2026-12', 1)).toBe('2027-01');
    expect(moveMonth('2027-01', -1)).toBe('2026-12');
  });
  it('says its name, and the letters of the week', () => {
    expect(sayMonth('2027-01', 'fr')).toBe('janvier 2027');
    expect(sayMonth('2027-01', 'en')).toBe('January 2027');
    expect(
      weekLetters('fr')
        .map(({ letter }) => letter)
        .join(''),
    ).toBe('LMMJVSD');
    expect(weekLetters('en')[0]).toEqual({ letter: 'M', name: 'Monday' });
  });
});
