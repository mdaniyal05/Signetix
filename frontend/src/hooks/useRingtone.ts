import { useEffect } from "react";

const RING_FREQUENCIES = [440, 480];
const RING_BURST_SECONDS = 1.5;
const RING_CYCLE_MS = 4000;
const RING_VOLUME = 0.15;

export function useRingtone(active: boolean) {
  useEffect(() => {
    if (!active) return;

    const AudioContextClass =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    void context.resume().catch(() => undefined);

    const playBurst = () => {
      const start = context.currentTime;
      const end = start + RING_BURST_SECONDS;

      const gain = context.createGain();
      gain.connect(context.destination);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(RING_VOLUME, start + 0.05);
      gain.gain.setValueAtTime(RING_VOLUME, end - 0.05);
      gain.gain.linearRampToValueAtTime(0, end);

      for (const frequency of RING_FREQUENCIES) {
        const oscillator = context.createOscillator();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        oscillator.connect(gain);
        oscillator.start(start);
        oscillator.stop(end);
      }
    };

    playBurst();
    const interval = window.setInterval(playBurst, RING_CYCLE_MS);

    return () => {
      window.clearInterval(interval);
      void context.close().catch(() => undefined);
    };
  }, [active]);
}
