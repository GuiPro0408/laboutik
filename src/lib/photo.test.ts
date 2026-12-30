import { describe, expect, it } from 'vitest';
import { middleSquare, squareInView } from './photo';

describe('the square that becomes the photo', () => {
  it('is the middle of what the screen shows, not of what the camera films', () => {
    // 1280 × 720 shown in 400 × 320: the sides are cut, the height is whole.
    expect(squareInView({ videoWidth: 1280, videoHeight: 720, clientWidth: 400, clientHeight: 320 })).toEqual({ x: 280, y: 0, side: 720 });
    // A camera held upright, in a wide view: only a band is shown.
    expect(squareInView({ videoWidth: 720, videoHeight: 1280, clientWidth: 400, clientHeight: 300 })).toEqual({ x: 90, y: 370, side: 540 });
  });
  it('is the middle of a photo taken with the phone', () => {
    expect(middleSquare(3000, 4000)).toEqual({ x: 0, y: 500, side: 3000 });
    expect(middleSquare(800, 600)).toEqual({ x: 100, y: 0, side: 600 });
  });
});
