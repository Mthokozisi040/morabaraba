let audioCtx = null;

function getContext() {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({ freq, endFreq, duration = 0.12, type = "triangle", gain = 0.08, delay = 0 }) {
  const ctx = getContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
  }
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playSound(kind, enabled = true) {
  if (!enabled) return;
  try {
    switch (kind) {
      case "place":
        playTone({ freq: 210, endFreq: 95, duration: 0.09, type: "triangle", gain: 0.12 });
        break;
      case "move":
        playTone({ freq: 280, endFreq: 140, duration: 0.08, type: "sine", gain: 0.08 });
        break;
      case "mill":
        playTone({ freq: 440, duration: 0.16, type: "sine", gain: 0.09, delay: 0 });
        playTone({ freq: 554.37, duration: 0.18, type: "sine", gain: 0.09, delay: 0.07 });
        playTone({ freq: 659.25, duration: 0.28, type: "sine", gain: 0.09, delay: 0.14 });
        break;
      case "capture":
        playTone({ freq: 340, endFreq: 85, duration: 0.14, type: "sawtooth", gain: 0.06 });
        break;
      case "win":
        playTone({ freq: 392, duration: 0.16, type: "triangle", gain: 0.09, delay: 0 });
        playTone({ freq: 493.88, duration: 0.16, type: "triangle", gain: 0.09, delay: 0.1 });
        playTone({ freq: 587.33, duration: 0.2, type: "triangle", gain: 0.09, delay: 0.2 });
        playTone({ freq: 783.99, duration: 0.42, type: "triangle", gain: 0.1, delay: 0.3 });
        break;
      case "lose":
        playTone({ freq: 310, endFreq: 190, duration: 0.28, type: "triangle", gain: 0.07, delay: 0 });
        playTone({ freq: 220, endFreq: 140, duration: 0.38, type: "triangle", gain: 0.07, delay: 0.18 });
        break;
      case "error":
        playTone({ freq: 165, endFreq: 130, duration: 0.1, type: "square", gain: 0.04 });
        break;
      default:
        break;
    }
  } catch {
    // Audio playback may be blocked prior to gesture
  }
}
