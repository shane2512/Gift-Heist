type Tone = [frequency: number, duration: number, endFrequency?: number];
type Cue = { wave: OscillatorType; tones: Tone[]; volume?: number };

const cues = {
  select: { wave: "triangle", tones: [[620, 0.055, 800]] },
  step: { wave: "triangle", tones: [[145, 0.065, 83]], volume: 0.045 },
  encounter: {
    wave: "sine",
    tones: [
      [659, 0.1],
      [880, 0.13],
    ],
  },
  start: {
    wave: "triangle",
    tones: [
      [294, 0.09],
      [440, 0.09],
      [587, 0.16],
    ],
  },
  hit: { wave: "triangle", tones: [[225, 0.12, 80]] },
  Flame: { wave: "sawtooth", tones: [[275, 0.15, 92]], volume: 0.045 },
  Frost: {
    wave: "sine",
    tones: [
      [1047, 0.07, 785],
      [1568, 0.12, 1175],
    ],
  },
  Grove: {
    wave: "triangle",
    tones: [
      [175, 0.085, 245],
      [330, 0.11, 160],
    ],
  },
  guard: {
    wave: "sine",
    tones: [
      [440, 0.07],
      [660, 0.14],
    ],
  },
  swap: { wave: "triangle", tones: [[300, 0.14, 600]] },
  seal: {
    wave: "square",
    tones: [
      [460, 0.045, 143],
      [220, 0.095, 82],
    ],
    volume: 0.035,
  },
  claim: {
    wave: "sine",
    tones: [
      [523, 0.065],
      [659, 0.065],
      [880, 0.17],
    ],
  },
  drop: { wave: "triangle", tones: [[375, 0.09, 160]] },
  extract: {
    wave: "triangle",
    tones: [
      [440, 0.065],
      [587, 0.065],
      [880, 0.18],
    ],
  },
  faint: { wave: "sine", tones: [[260, 0.14, 105]] },
  win: {
    wave: "triangle",
    tones: [
      [523, 0.1],
      [659, 0.1],
      [784, 0.1],
      [1047, 0.24],
    ],
  },
  loss: {
    wave: "triangle",
    tones: [
      [440, 0.13],
      [349, 0.13],
      [262, 0.22],
    ],
  },
  draw: {
    wave: "sine",
    tones: [
      [392, 0.12],
      [440, 0.19],
    ],
  },
} satisfies Record<string, Cue>;

const soundKey = "gift-heist:duel-sound";

function savedSound() {
  try {
    return localStorage.getItem(soundKey) !== "off";
  } catch {
    return true;
  }
}

export class DuelAudio {
  enabled = savedSound();
  private context?: AudioContext;
  private voices = new Set<OscillatorNode>();

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) this.stop();
    try {
      localStorage.setItem(soundKey, this.enabled ? "on" : "off");
    } catch {
      // The setting still works for the current page.
    }
  }

  unlock() {
    if (!this.enabled || !window.AudioContext) return;
    try {
      this.context ??= new AudioContext();
      if (this.context.state !== "running")
        void this.context.resume().catch(() => {});
    } catch {
      // The browser can decline audio without interrupting the game.
    }
  }

  stop() {
    for (const voice of this.voices) voice.stop();
    this.voices.clear();
  }

  play(name: keyof typeof cues, signature = false) {
    const ctx = this.context;
    if (!this.enabled || !ctx || document.hidden) return;
    const { wave, tones, volume = 0.085 }: Cue = cues[name];
    let start = ctx.currentTime;
    for (const [frequency, duration, endFrequency] of tones) {
      const voice = ctx.createOscillator();
      const envelope = ctx.createGain();
      const end = start + duration;
      voice.type = wave;
      voice.frequency.setValueAtTime(frequency, start);
      if (endFrequency)
        voice.frequency.exponentialRampToValueAtTime(endFrequency, end);
      envelope.gain.setValueAtTime(0.001, start);
      envelope.gain.exponentialRampToValueAtTime(
        signature ? volume * 1.35 : volume,
        start + 0.01,
      );
      envelope.gain.exponentialRampToValueAtTime(0.001, end);
      voice.connect(envelope).connect(ctx.destination);
      this.voices.add(voice);
      voice.onended = () => {
        this.voices.delete(voice);
        voice.disconnect();
        envelope.disconnect();
      };
      voice.start(start);
      voice.stop(end);
      start += duration * 0.8;
    }
  }
}
