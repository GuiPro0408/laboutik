let sound: AudioContext | null = null;

/** Browsers let a page make a sound only once someone has pressed something in it. */
export function wakeSound() {
  try {
    sound ??= new AudioContext();
    void sound.resume();
  } catch {
    // No sound here: the picture says it too.
  }
}

/** The short sound of every till in the world: it has been read. */
export function beep() {
  if (sound?.state !== 'running') return;
  const tone = sound.createOscillator();
  const volume = sound.createGain();
  const now = sound.currentTime;
  tone.frequency.value = 1760;
  volume.gain.setValueAtTime(0.12, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  tone.connect(volume).connect(sound.destination);
  tone.start(now);
  tone.stop(now + 0.1);
}
