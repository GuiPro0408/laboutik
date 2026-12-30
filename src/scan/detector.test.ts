import { describe, expect, it } from 'vitest';
import { codesInView } from './detector';

const at = (rawValue: string, x: number, y: number) => ({
  rawValue,
  boundingBox: { x: x - 50, y: y - 20, width: 100, height: 40 } as DOMRectReadOnly,
});
/** The camera films 1280 × 720. The phone shows it 400 × 320, so the two sides are cut. */
const film = { videoWidth: 1280, videoHeight: 720, clientWidth: 400, clientHeight: 320 };

describe('what the camera sees', () => {
  it('starts with the packet in the middle', () => {
    expect(codesInView([at('2000196505844', 700, 600), at('2000364107795', 640, 380)], film)).toEqual(['2000364107795', '2000196505844']);
  });
  it('ignores a packet that the screen does not show', () => {
    expect(codesInView([at('2000364107795', 100, 360)], film)).toEqual([]);
    expect(codesInView([at('2000364107795', 250, 360)], film)).toEqual(['2000364107795']);
  });
  it('ignores what is not the code of a product, and gives American ones their zero', () => {
    expect(codesInView([at('2000364107799', 640, 360), at('036000291452', 600, 360)], film)).toEqual(['0036000291452']);
  });
});
