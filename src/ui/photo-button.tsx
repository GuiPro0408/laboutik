import { useRef, useState } from 'react';
import { readPhoto } from '../lib/photo';
import type { Texts } from '../lib/texts';

/**
 * Asks for the photo of a product. With the scanner on, its own camera takes it. Otherwise the phone
 * opens its camera, and a computer opens its files.
 */
export function PhotoButton({
  hasPhoto,
  texts,
  pose,
  onPhoto,
}: {
  hasPhoto: boolean;
  texts: Texts;
  pose?: (() => Promise<string | null>) | null;
  onPhoto: (photo: string) => void;
}) {
  const words = texts.photo;
  const file = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [isUnreadable, setIsUnreadable] = useState(false);

  return (
    <span className="photo-button">
      <button
        ref={button}
        type="button"
        className="quiet"
        onClick={async () => {
          setIsUnreadable(false);
          if (!pose) return file.current?.click();
          const taken = await pose();
          if (taken) onPhoto(taken);
          button.current?.focus({ preventScroll: true });
        }}
      >
        {hasPhoto ? words.change : words.add}
      </button>
      <input
        ref={file}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        aria-label={words.add}
        onChange={async (event) => {
          const chosen = event.target.files?.[0];
          // The same file can be chosen again after a change of mind.
          event.target.value = '';
          if (!chosen) return;
          const read = await readPhoto(chosen);
          setIsUnreadable(!read);
          if (read) onPhoto(read);
        }}
      />
      {isUnreadable && (
        <small className="urgent" role="alert">
          {words.unreadable}
        </small>
      )}
    </span>
  );
}
