const SIDE = 384;
type Square = { x: number; y: number; side: number };
type Film = Pick<HTMLVideoElement, 'videoWidth' | 'videoHeight' | 'clientWidth' | 'clientHeight'>;

export function middleSquare(width: number, height: number): Square {
  const side = Math.min(width, height);
  return { x: Math.round((width - side) / 2), y: Math.round((height - side) / 2), side };
}
/** The camera films more than what the screen shows. The photo is the square one saw. */
export function squareInView({ videoWidth, videoHeight, clientWidth, clientHeight }: Film): Square {
  const scale = Math.max(clientWidth / videoWidth, clientHeight / videoHeight) || 1;
  const side = Math.round(Math.min(clientWidth, clientHeight) / scale);
  return { x: Math.round((videoWidth - side) / 2), y: Math.round((videoHeight - side) / 2), side };
}

/** A copy small enough to be kept in the browser by the hundred, and shown without a connection. */
function draw(image: CanvasImageSource, from: { x: number; y: number; width: number; height: number }): string {
  const scale = Math.min(1, SIDE / Math.max(from.width, from.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(from.width * scale);
  canvas.height = Math.round(from.height * scale);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, from.x, from.y, from.width, from.height, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}
const drawSquare = (image: CanvasImageSource, { x, y, side }: Square) => draw(image, { x, y, width: side, height: side });

/** The photo of Open Food Facts, whole. */
export async function keepPhoto(address: string): Promise<string | null> {
  try {
    const answer = await fetch(address, { signal: AbortSignal.timeout(25_000) });
    if (!answer.ok) return null;
    const image = await createImageBitmap(await answer.blob());
    return draw(image, { x: 0, y: 0, width: image.width, height: image.height });
  } catch {
    return null;
  }
}

/** What is in front of the scanner now. */
export const takePhoto = (video: HTMLVideoElement): string => drawSquare(video, squareInView(video));

/** A photo from the phone. Null when the browser cannot open it. */
export async function readPhoto(file: File): Promise<string | null> {
  try {
    const image = await createImageBitmap(file);
    return drawSquare(image, middleSquare(image.width, image.height));
  } catch {
    return null;
  }
}
