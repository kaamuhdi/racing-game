// Senja Rush — synthesised sound, no audio files: a WebAudio engine hum that
// rises with speed, a nitro whoosh, a bump thud, countdown beeps and a little
// finish fanfare. Everything is guarded, so a browser without audio (or a
// headless screenshot run) simply stays silent.
export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let noiseBuffer = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      noiseBuffer = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      context = null;
    }
    return context;
  }

  function beep(frequency, seconds, type, volume, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(volume || 0.12, ctx.currentTime + when);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + seconds + 0.02);
    } catch {
      // Silence is fine.
    }
  }

  function whoosh() {
    const ctx = ensure();
    if (!ctx || !noiseBuffer) return;
    try {
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(400, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + 0.5);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      source.start();
      source.stop(ctx.currentTime + 0.6);
    } catch {
      // Silence is fine.
    }
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    setEngine(speed, racing) {
      const ctx = ensure();
      if (!ctx || !engineOsc || !engineGain) return;
      try {
        const target = racing ? 0.045 + Math.min(0.075, Math.abs(speed) / 640 * 0.075) : 0;
        engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
        engineOsc.frequency.setTargetAtTime(55 + Math.abs(speed) * 0.28, ctx.currentTime, 0.08);
      } catch {
        // Silence is fine.
      }
    },
    countdown(final) {
      beep(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.1);
    },
    nitro() {
      whoosh();
    },
    bump() {
      beep(110, 0.12, 'triangle', 0.2);
    },
    lap() {
      beep(660, 0.12, 'sine', 0.12);
      beep(880, 0.18, 'sine', 0.12, 0.12);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((freq, i) => beep(freq, 0.28, 'triangle', 0.14, i * 0.16));
    },
    stopEngine() {
      if (engineGain && context) {
        try {
          engineGain.gain.setTargetAtTime(0, context.currentTime, 0.05);
        } catch {
          // Silence is fine.
        }
      }
    },
  };
}
