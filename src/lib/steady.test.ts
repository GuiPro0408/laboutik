import { expect, it, vi } from 'vitest';
import { isSecondTap, screenChanged } from './steady';

it('forgets the second press of a thumb when the first one has changed the screen', () => {
  const now = vi.spyOn(performance, 'now');
  const change = (at: number) => {
    now.mockReturnValue(at);
    screenChanged();
  };
  expect(isSecondTap(100, 100, 1_000)).toBe(false);
  change(1_010);
  expect(isSecondTap(104, 98, 1_200)).toBe(true);
  // A third one, still in the same movement, changes nothing more: the screen has not moved since.
  expect(isSecondTap(104, 98, 3_000)).toBe(false);
  change(3_010);
  // Elsewhere, or later, it is meant.
  expect(isSecondTap(300, 98, 3_200)).toBe(false);
  change(3_210);
  expect(isSecondTap(300, 98, 4_500)).toBe(false);
  // Three quick taps on a product are three items: nothing has opened.
  expect([4_600, 4_700, 4_800].map((at) => isSecondTap(300, 98, at))).toEqual([false, false, false]);
});
