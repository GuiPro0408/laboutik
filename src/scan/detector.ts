import { isCode, tidyCode } from '../lib/codes';

type Found = { rawValue: string; boundingBox: DOMRectReadOnly };
type Detector = { detect: (image: HTMLVideoElement) => Promise<Found[]> };
type DetectorClass = { new (options: { formats: string[] }): Detector; getSupportedFormats: () => Promise<string[]> };

const FORMATS = ['ean_13', 'ean_8', 'upc_a'];
let loading: Promise<Detector> | null = null;

async function createDetector(): Promise<Detector> {
  const Native = (globalThis as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
  const supported = (await Native?.getSupportedFormats().catch(() => [])) ?? [];
  if (Native && supported.includes('ean_13')) return new Native({ formats: FORMATS.filter((format) => supported.includes(format)) });

  const [{ BarcodeDetector, prepareZXingModule }, { default: wasm }] = await Promise.all([
    import('barcode-detector/ponyfill'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ]);
  // Waiting for it here says at once when it cannot come, instead of never reading anything.
  await prepareZXingModule({ overrides: { locateFile: () => wasm }, fireImmediately: true });
  return new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'] }) as unknown as Detector;
}

/**
 * Android and Mac read barcodes by themselves. The others get a reader of 1 MB, fetched when the
 * scanner opens for the first time, and kept for the days without a connection.
 */
export function loadDetector(): Promise<Detector> {
  loading ??= createDetector().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

type Film = Pick<HTMLVideoElement, 'videoWidth' | 'videoHeight' | 'clientWidth' | 'clientHeight'>;

/** The codes that can be seen on the screen, the one in the middle first. The camera films more than what is shown. */
export function codesInView(found: Found[], film: Film): string[] {
  const scale = Math.max(film.clientWidth / film.videoWidth, film.clientHeight / film.videoHeight) || 1;
  const middle = found.map(({ rawValue, boundingBox: box }) => ({
    code: rawValue,
    x: Math.abs(box.x + box.width / 2 - film.videoWidth / 2),
    y: Math.abs(box.y + box.height / 2 - film.videoHeight / 2),
  }));
  return middle
    .filter(({ code, x, y }) => isCode(code) && x <= film.clientWidth / scale / 2 && y <= film.clientHeight / scale / 2)
    .sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))
    .map(({ code }) => tidyCode(code));
}
