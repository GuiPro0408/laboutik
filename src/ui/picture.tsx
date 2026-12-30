import type { Locale } from '../lib/days';
import type { SampleId } from '../lib/samples';

type Subject = { sample?: SampleId | null; photo?: string | null };

/** The photo of the product when it has one, the studio photo of the demo, or bars when there is none. */
export function Picture({ of: { sample, photo }, locale, isLarge = false }: { of: Subject; locale: Locale; isLarge?: boolean }) {
  if (photo) {
    return (
      <span className="picture framed">
        <img src={photo} alt="" />
      </span>
    );
  }
  if (sample) {
    const address = (size: number) => `/products/${locale}/${sample}-${size}.webp`;
    return (
      <img
        className="picture"
        src={address(isLarge ? 640 : 256)}
        srcSet={`${address(256)} 256w, ${address(640)} 640w`}
        sizes={isLarge ? '(min-width: 62.5rem) 36rem, 90vw' : '4.5rem'}
        width={640}
        height={640}
        alt=""
        decoding="async"
      />
    );
  }
  return (
    <span className="picture blank">
      <svg viewBox="0 0 22 22" fill="currentColor" aria-hidden="true">
        <path d="M3 5h2v12H3zM7 5h1v12H7zM10 5h3v12h-3zM15 5h1v12h-1zM18 5h1v12h-1z" />
      </svg>
    </span>
  );
}
