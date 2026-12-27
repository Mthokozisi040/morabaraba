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

function playTone({
  freq,
  endFreq,
  duration = 0.12,
  type = "triangle",
  gain = 0.08,
  delay = 0,
}) {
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
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.03);
}

/**
 * Play crisp percussive/musical Web Audio effects for Morabaraba gameplay.
 */
export function playSound(kind, enabled = true) {
  if (!enabled) return;
  try {
    switch (kind) {
      case "select":
        playTone({ freq: 520, endFreq: 660, duration: 0.045, type: "sine", gain: 0.045 });
        break;
      case "place":
        // Warm carved-stone tap on wood
        playTone({ freq: 240, endFreq: 92, duration: 0.085, type: "triangle", gain: 0.13 });
        playTone({ freq: 620, endFreq: 280, duration: 0.04, type: "sine", gain: 0.045 });
        break;
      case "move":
        // Subtle stone slide
        playTone({ freq: 260, endFreq: 390, duration: 0.065, type: "sine", gain: 0.065 });
        playTone({ freq: 310, endFreq: 165, duration: 0.075, type: "triangle", gain: 0.07, delay: 0.05 });
        break;
      case "fly":
        // Bright airy swoop for 3-piece flying jumps
        playTone({ freq: 320, endFreq: 740, duration: 0.14, type: "sine", gain: 0.07 });
        playTone({ freq: 580, endFreq: 880, duration: 0.11, type: "triangle", gain: 0.04, delay: 0.08 });
        break;
      case "mill":
        // Bright celebratory three-note triad
        playTone({ freq: 440, duration: 0.15, type: "triangle", gain: 0.09, delay: 0 });
        playTone({ freq: 554.37, duration: 0.17, type: "triangle", gain: 0.095, delay: 0.07 });
        playTone({ freq: 659.25, duration: 0.24, type: "sine", gain: 0.1, delay: 0.14 });
        playTone({ freq: 880, duration: 0.34, type: "sine", gain: 0.065, delay: 0.21 });
        break;
      case "capture":
        // Punchy snap + descending drop
        playTone({ freq: 180, endFreq: 68, duration: 0.14, type: "sawtooth", gain: 0.065 });
        playTone({ freq: 520, endFreq: 180, duration: 0.11, type: "triangle", gain: 0.08, delay: 0.02 });
        break;
      case "win":
        // Joyful victory fanfare
        playTone({ freq: 392.0, duration: 0.15, type: "triangle", gain: 0.1, delay: 0 });
        playTone({ freq: 493.88, duration: 0.15, type: "triangle", gain: 0.1, delay: 0.09 });
        playTone({ freq: 587.33, duration: 0.18, type: "triangle", gain: 0.105, delay: 0.18 });
        playTone({ freq: 783.99, duration: 0.52, type: "triangle", gain: 0.12, delay: 0.27 });
        playTone({ freq: 587.33, duration: 0.45, type: "sine", gain: 0.06, delay: 0.27 });
        playTone({ freq: 987.77, duration: 0.48, type: "sine", gain: 0.055, delay: 0.36 });
        break;
      case "lose":
        // Warm, gentle consolation cadence
        playTone({ freq: 329.63, endFreq: 261.63, duration: 0.24, type: "triangle", gain: 0.075, delay: 0 });
        playTone({ freq: 261.63, endFreq: 196.0, duration: 0.3, type: "triangle", gain: 0.075, delay: 0.19 });
        playTone({ freq: 196.0, endFreq: 146.83, duration: 0.42, type: "sine", gain: 0.07, delay: 0.38 });
        break;
      case "draw":
        // Balanced neutral resolution chord
        playTone({ freq: 392.0, duration: 0.26, type: "sine", gain: 0.075, delay: 0 });
        playTone({ freq: 493.88, duration: 0.28, type: "sine", gain: 0.065, delay: 0.09 });
        playTone({ freq: 587.33, duration: 0.32, type: "triangle", gain: 0.06, delay: 0.18 });
        break;
      case "start":
        // Crisp match-start chime
        playTone({ freq: 440, duration: 0.12, type: "sine", gain: 0.07, delay: 0 });
        playTone({ freq: 587.33, duration: 0.2, type: "triangle", gain: 0.08, delay: 0.08 });
        break;
      case "undo":
        playTone({ freq: 360, endFreq: 220, duration: 0.08, type: "sine", gain: 0.06 });
        break;
      case "tick":
        // Soft urgency tick for low time (< 10s)
        playTone({ freq: 880, duration: 0.045, type: "sine", gain: 0.04 });
        break;
      case "error":
        playTone({ freq: 165, endFreq: 125, duration: 0.11, type: "square", gain: 0.038 });
        break;
      default:
        break;
    }
  } catch {
    // Audio playback may be blocked prior to gesture
  }
}
