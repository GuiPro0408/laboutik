import { describe, expect, it } from 'vitest';
import { createGate } from './gate';

describe('one packet, one sale', () => {
  it('waits to see the same code twice before believing it', () => {
    const { see } = createGate();
    expect(see(['A'], 0)).toBeNull();
    expect(see(['A'], 120)).toBe('A');
  });
  it('does not count again a packet that stays in front of the camera', () => {
    const { see } = createGate();
    see(['A'], 0);
    see(['A'], 120);
    for (let t = 240; t < 6000; t += 120) expect(see(['A'], t)).toBeNull();
  });
  it('counts a second packet once the first has left', () => {
    const { see } = createGate();
    see(['A'], 0);
    see(['A'], 120);
    see([], 240);
    // A blurred image is not a packet that left.
    expect(see(['A'], 400)).toBeNull();
    expect(see(['A'], 520)).toBeNull();
    see([], 640);
    see([], 2200);
    see(['A'], 2320);
    expect(see(['A'], 2440)).toBe('A');
  });
  it('does not mistake a slow phone for a packet that left', () => {
    const { see, wait } = createGate();
    see(['A'], 0);
    expect(see(['A'], 900)).toBe('A');
    for (let t = 1800; t < 20_000; t += 900) expect(see(['A'], t)).toBeNull();
    // A blurred image, then a long wait: nobody saw the packet leave.
    see([], 20_100);
    expect([see(['A'], 22_000), see(['A'], 22_900)]).toEqual([null, null]);
    wait([], 23_000);
    expect([see(['A'], 25_000), see(['A'], 25_900)]).toEqual([null, null]);
  });
  it('sells two packets held together once each, however the hand moves', () => {
    const { see } = createGate();
    const sold: (string | null)[] = [];
    for (let t = 0; t < 20_000; t += 120) sold.push(see(Math.floor(t / 2000) % 2 ? ['B', 'A'] : ['A', 'B'], t));
    expect(sold.filter(Boolean)).toEqual(['A', 'B']);
  });
  it('does not sell the same packet to the next customer, nor when the till is closed and opened again', () => {
    const { see } = createGate();
    see(['A'], 0);
    expect(see(['A'], 120)).toBe('A');
    expect([see(['A'], 3_000), see(['A'], 3_120)]).toEqual([null, null]);
    // An hour later, it is another one.
    see(['A'], 3_600_000);
    expect(see(['A'], 3_600_120)).toBe('A');
  });
  it('knows that a finger over the bars does not make a second packet', () => {
    const { see } = createGate();
    see(['A'], 0);
    see(['A'], 120);
    for (let t = 240; t < 1_100; t += 120) see([], t);
    expect([see(['A'], 1_140), see(['A'], 1_260)]).toEqual([null, null]);
    // The second of two bottles, shown a moment later.
    for (let t = 1_380; t < 2_500; t += 120) see([], t);
    see(['A'], 2_520);
    expect(see(['A'], 2_640)).toBe('A');
  });
  it('while it waits, remembers what was counted, and discovers nothing', () => {
    const { see, wait } = createGate();
    see(['A'], 0);
    see(['A'], 120);
    for (let t = 240; t < 5000; t += 120) wait(['A', 'B'], t);
    expect(see(['A', 'B'], 5000)).toBeNull();
    see(['B', 'A'], 5120);
    expect(see(['B', 'A'], 5240)).toBe('B');
    expect(see(['A', 'B'], 5360)).toBeNull();
  });
});
