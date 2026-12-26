// Synthesizes a short stadium victory fanfare via Web Audio API (no external audio assets needed)
export function playVictoryFanfare(): () => void {
  if (typeof window === 'undefined') return () => {};
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return () => {};

  let closed = false;
  let ctx: AudioContext | null = null;

  try {
    ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }

    // Uplifting major arpeggio + triumph chord (C5 - E5 - G5 - C6, repeat phrase)
    const notes = [
      { freq: 523.25, start: 0.0, dur: 0.18 },
      { freq: 659.25, start: 0.18, dur: 0.18 },
      { freq: 783.99, start: 0.36, dur: 0.18 },
      { freq: 1046.5, start: 0.56, dur: 0.48 },
      { freq: 783.99, start: 1.12, dur: 0.16 },
      { freq: 1046.5, start: 1.3, dur: 0.7 },
      // Harmony chord sustain
      { freq: 523.25, start: 1.3, dur: 0.7 },
      { freq: 659.25, start: 1.3, dur: 0.7 },
    ];

    const now = ctx.currentTime + 0.05;
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + n.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // Autoplay or audio context may be blocked until user interaction
  }

  return () => {
    if (!closed && ctx) {
      closed = true;
      ctx.close().catch(() => undefined);
    }
  };
}
