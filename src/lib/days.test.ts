import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, nextWeekday, sayDay, sayFullDay, sayPeriod, sayWeekday, todayInMauritius } from './days';

describe('days', () => {
  it('knows the day in Mauritius, wherever the clock is', () => {
    expect(todayInMauritius(new Date('2027-01-01T20:30:00Z'))).toBe('2027-01-02');
  });
  it('counts days and months, and does not fall off the end of February', () => {
    expect(addDays('2026-12-30', 5)).toBe('2027-01-04');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2026-12-30', 12)).toBe('2027-12-30');
    expect(daysBetween('2026-12-30', '2027-01-04')).toBe(5);
  });
  it('finds when the supplier comes: never today, the order would be too late', () => {
    expect(nextWeekday('2026-12-30', 4)).toBe('2026-12-31');
    expect(nextWeekday('2026-12-31', 4)).toBe('2027-01-07');
    expect(nextWeekday('2026-12-30', 6)).toBe('2027-01-02');
  });
  it('says a period, without saying the month twice', () => {
    expect(sayPeriod('2027-01-02', '2027-01-08', 'fr')).toBe('du 2 au 8 janvier');
    expect(sayPeriod('2026-12-10', '2027-01-08', 'en')).toBe('from 10 December to 8 January');
    expect(sayPeriod('2027-01-08', '2027-01-08', 'fr')).toBe('vendredi 8 janvier');
  });
  it('says days as people do', () => {
    expect(sayDay('2027-01-01', 'fr')).toBe('1er janvier');
    expect(sayDay('2027-01-04', 'en')).toBe('4 January');
    expect(sayDay('2027-03-30', 'fr', true)).toBe('30 mars 2027');
    expect(sayWeekday('2026-12-31', '2026-12-30', 'fr')).toBe('demain');
    expect(sayWeekday('2027-01-02', '2026-12-30', 'en')).toBe('on Saturday');
    expect(sayWeekday('2027-01-02', '2026-12-30', 'fr')).toBe('samedi');
    // On a Thursday, "Thursday" would mean today.
    expect(sayWeekday('2027-01-07', '2026-12-31', 'en')).toBe('next Thursday');
    expect(sayWeekday('2027-01-07', '2026-12-31', 'fr')).toBe('jeudi prochain');
    expect(sayFullDay('2027-01-07', 'fr')).toBe('jeudi 7 janvier');
    expect(sayFullDay('2027-01-07', 'en')).toBe('Thursday 7 January');
  });
});
