import { useCallback, useEffect, useRef, useState } from 'react';
import { createGate } from '../lib/gate';
import { codesInView, loadDetector } from './detector';

export type CameraState = 'off' | 'asking' | 'on' | 'refused' | 'missing' | 'busy' | 'ended' | 'unreadable';
/** What to say to someone who is filming: the reader is on its way, show it, or show it better. */
export type CameraHint = 'preparing' | 'ready' | 'closer';
const PAUSE = 110;
/** How long someone may look for the right distance before being helped, in milliseconds. */
const LOST = 4000;

/** What has been counted is remembered from one opening to the next: the packet may still be in the hand. */
const gates = { sell: createGate(), receive: createGate() };

const faults: Record<string, CameraState> = {
  NotAllowedError: 'refused',
  SecurityError: 'refused',
  NotReadableError: 'busy',
  AbortError: 'busy',
};

/** The camera, and the codes it reads, for as long as the scanner is open. */
export function useCamera(use: keyof typeof gates, onCode: (code: string) => void, isWaiting: boolean) {
  const gate = gates[use];
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const isClosed = useRef(false);
  const report = useRef(onCode);
  const pause = useRef(isWaiting);
  const [state, setState] = useState<CameraState>('off');
  const [hint, setHint] = useState<CameraHint>('preparing');
  useEffect(() => {
    report.current = onCode;
    pause.current = isWaiting;
  });

  const stop = useCallback((why: CameraState) => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    setState(why);
  }, []);
  const start = useCallback(async () => {
    if (stream.current) return;
    if (!navigator.mediaDevices?.getUserMedia) return setState('missing');
    setState('asking');
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      // The dialog may have been closed while the browser was asking.
      if (isClosed.current || !video.current) return opened.getTracks().forEach((track) => track.stop());
      stream.current = opened;
      // Another app takes it, or the telephone rings.
      opened.getTracks().forEach((track) => track.addEventListener('ended', () => stream.current === opened && stop('ended')));
      video.current.srcObject = opened;
      await video.current.play();
      setState('on');
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      if (!isClosed.current) stop(faults[name] ?? 'missing');
    }
  }, [stop]);

  // Whoever said yes once does not have to press the button again.
  useEffect(() => {
    isClosed.current = false;
    // The reader comes while one looks for the packet, and stays for the days without a connection.
    void loadDetector().catch(() => {});
    void navigator.permissions
      ?.query({ name: 'camera' as PermissionName })
      .then((permission) => {
        if (permission.state === 'granted' && !isClosed.current) void start();
      })
      .catch(() => {});
    return () => {
      isClosed.current = true;
      stream.current?.getTracks().forEach((track) => track.stop());
      stream.current = null;
    };
  }, [start]);

  useEffect(() => {
    if (state !== 'on') return;
    let timer = 0;
    let isDone = false;
    void loadDetector()
      .then((detector) => {
        let lastSeen = performance.now();
        if (!isDone) setHint('ready');
        const look = async () => {
          const image = video.current;
          if (isDone || !image) return;
          if (image.readyState >= 2 && !document.hidden) {
            const codes = codesInView(await detector.detect(image).catch(() => []), image);
            const now = performance.now();
            if (codes.length) lastSeen = now;
            if (!isDone) setHint(now - lastSeen > LOST ? 'closer' : 'ready');
            if (pause.current) gate.wait(codes, now);
            else {
              const code = gate.see(codes, now);
              if (code && !isDone) report.current(code);
            }
          }
          if (!isDone) timer = window.setTimeout(look, PAUSE);
        };
        return look();
      })
      .catch(() => {
        if (!isDone) stop('unreadable');
      });
    // iPhones stop the image when one leaves the page for another.
    const wakeUp = () => void (!document.hidden && video.current?.play().catch(() => {}));
    document.addEventListener('visibilitychange', wakeUp);
    return () => {
      isDone = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wakeUp);
    };
  }, [state, gate, stop]);

  return { video, state, hint, start };
}
