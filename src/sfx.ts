// Shared sound effects for every Gift Heist screen except the solo duel,
// which keeps its own set. All sounds are synthesized with the Web Audio API,
// so there are no audio files to download.

type Wave = OscillatorType;
type Cue = (play: Voices) => void;
interface Voices {
  tone(
    wave: Wave,
    from: number,
    to: number,
    at: number,
    length: number,
    volume?: number,
  ): void;
  noise(
    at: number,
    length: number,
    filter: number,
    volume?: number,
    sweepTo?: number,
  ): void;
}

const cues = {
  // Interface
  hover: (v) => v.tone("sine", 900, 900, 0, 0.03, 0.025),
  click: (v) => v.tone("triangle", 520, 720, 0, 0.06, 0.09),
  primary: (v) => {
    v.tone("triangle", 392, 392, 0, 0.07, 0.09);
    v.tone("triangle", 587, 587, 0.06, 0.1, 0.09);
  },
  back: (v) => v.tone("triangle", 600, 380, 0, 0.08, 0.08),
  select: (v) => v.tone("sine", 700, 940, 0, 0.07, 0.09),
  open: (v) => {
    v.noise(0, 0.12, 700, 0.05, 2400);
    v.tone("sine", 420, 640, 0, 0.12, 0.07);
  },
  close: (v) => {
    v.noise(0, 0.1, 2000, 0.04, 600);
    v.tone("sine", 600, 380, 0, 0.1, 0.06);
  },
  copy: (v) => {
    v.tone("sine", 880, 880, 0, 0.05, 0.08);
    v.tone("sine", 1320, 1320, 0.05, 0.09, 0.08);
  },
  error: (v) => {
    v.tone("square", 220, 180, 0, 0.1, 0.05);
    v.tone("square", 165, 130, 0.11, 0.16, 0.05);
  },
  type: (v) => v.tone("square", 1500, 1200, 0, 0.018, 0.02),

  // Game events
  join: (v) => {
    v.tone("sine", 523, 523, 0, 0.08, 0.09);
    v.tone("sine", 784, 784, 0.07, 0.14, 0.09);
  },
  ready: (v) => {
    v.tone("triangle", 660, 660, 0, 0.06, 0.08);
    v.tone("triangle", 880, 880, 0.05, 0.1, 0.08);
  },
  submit: (v) => {
    v.noise(0, 0.08, 1800, 0.05, 500);
    v.tone("triangle", 300, 480, 0, 0.09, 0.09);
    v.tone("triangle", 600, 600, 0.09, 0.12, 0.08);
  },
  vote: (v) => {
    v.tone("sine", 180, 90, 0, 0.12, 0.2);
    v.noise(0, 0.05, 1200, 0.05);
  },
  message: (v) => {
    v.tone("sine", 740, 740, 0, 0.05, 0.06);
    v.tone("sine", 988, 988, 0.05, 0.08, 0.06);
  },
  start: (v) => {
    v.tone("triangle", 294, 294, 0, 0.1, 0.1);
    v.tone("triangle", 440, 440, 0.09, 0.1, 0.1);
    v.tone("triangle", 587, 587, 0.18, 0.2, 0.1);
  },
  phase: (v) => {
    v.noise(0, 0.18, 500, 0.04, 2500);
    v.tone("sine", 392, 523, 0, 0.18, 0.07);
  },
  tick: (v) => v.tone("square", 1000, 1000, 0, 0.035, 0.04),
  urgent: (v) => {
    v.tone("square", 1250, 1250, 0, 0.06, 0.06);
    v.tone("square", 1250, 1250, 0.09, 0.06, 0.06);
  },
  reveal: (v) => {
    v.noise(0, 0.5, 400, 0.07, 3500);
    v.tone("sawtooth", 130, 260, 0, 0.45, 0.05);
    v.tone("triangle", 523, 523, 0.45, 0.12, 0.1);
    v.tone("triangle", 784, 784, 0.55, 0.3, 0.1);
  },
  win: (v) => {
    [523, 659, 784, 1047].forEach((f, i) =>
      v.tone("triangle", f, f, i * 0.11, 0.18, 0.1),
    );
    v.tone("sine", 1319, 1319, 0.5, 0.5, 0.09);
    v.tone("sine", 1047, 1047, 0.5, 0.5, 0.07);
  },
  lose: (v) => {
    [440, 392, 349, 262].forEach((f, i) =>
      v.tone("triangle", f, f * 0.97, i * 0.16, 0.24, 0.09),
    );
  },
  draw: (v) => {
    v.tone("sine", 392, 392, 0, 0.14, 0.09);
    v.tone("sine", 440, 440, 0.14, 0.25, 0.09);
  },
} satisfies Record<string, Cue>;

export type SfxName = keyof typeof cues;

const storageKey = "gift-heist:sound";
const read = () => {
  try {
    return localStorage.getItem(storageKey) !== "off";
  } catch {
    return true;
  }
};

class Sfx {
  enabled = read();
  private context?: AudioContext;
  private master?: GainNode;
  private noiseBuffer?: AudioBuffer;
  private last = new Map<SfxName, number>();

  /** Browsers only allow audio after a user gesture, so call this from one. */
  unlock() {
    if (!this.enabled || typeof AudioContext === "undefined") return;
    try {
      if (!this.context) {
        const context = new AudioContext();
        const limiter = context.createDynamicsCompressor();
        this.master = context.createGain();
        this.master.gain.value = 0.8;
        this.master.connect(limiter).connect(context.destination);
        this.context = context;
      }
      if (this.context.state !== "running")
        void this.context.resume().catch(() => {});
    } catch {
      // The game keeps working if the browser refuses audio.
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    try {
      localStorage.setItem(storageKey, this.enabled ? "on" : "off");
    } catch {
      // The choice still applies to this page.
    }
    if (this.enabled) {
      this.unlock();
      this.play("select");
    }
    return this.enabled;
  }

  suspend() {
    if (this.context?.state === "running") void this.context.suspend();
  }

  play(name: SfxName) {
    const ctx = this.context;
    const master = this.master;
    if (!this.enabled || !ctx || !master || document.hidden) return;
    if (ctx.state !== "running") {
      void ctx.resume().catch(() => {});
      return;
    }
    const now = performance.now();
    const gap = name === "hover" || name === "type" ? 45 : 25;
    if (now - (this.last.get(name) ?? -1e9) < gap) return;
    this.last.set(name, now);
    const base = ctx.currentTime + 0.005;
    const output = master;
    const buffer = () => {
      if (!this.noiseBuffer) {
        const length = ctx.sampleRate;
        const data = ctx.createBuffer(1, length, ctx.sampleRate);
        const samples = data.getChannelData(0);
        for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
        this.noiseBuffer = data;
      }
      return this.noiseBuffer;
    };
    cues[name]({
      tone(wave, from, to, at, length, volume = 0.08) {
        const start = base + at;
        const end = start + length;
        const voice = ctx.createOscillator();
        const gain = ctx.createGain();
        voice.type = wave;
        voice.frequency.setValueAtTime(from, start);
        if (to !== from) voice.frequency.exponentialRampToValueAtTime(to, end);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(
          volume,
          start + Math.min(0.01, length / 3),
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        voice.connect(gain).connect(output);
        voice.onended = () => {
          voice.disconnect();
          gain.disconnect();
        };
        voice.start(start);
        voice.stop(end + 0.02);
      },
      noise(at, length, filter, volume = 0.05, sweepTo) {
        const start = base + at;
        const end = start + length;
        const source = ctx.createBufferSource();
        const band = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        source.buffer = buffer();
        band.type = "bandpass";
        band.Q.value = 1.2;
        band.frequency.setValueAtTime(filter, start);
        if (sweepTo) band.frequency.exponentialRampToValueAtTime(sweepTo, end);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + length * 0.3);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        source.connect(band).connect(gain).connect(output);
        source.onended = () => {
          source.disconnect();
          band.disconnect();
          gain.disconnect();
        };
        source.start(start);
        source.stop(end + 0.02);
      },
    });
  }
}

export const sfx = new Sfx();

const interactive =
  "button, a[href], summary, input[type=radio], input[type=checkbox], select, label:has(input[type=radio]), label:has(input[type=checkbox])";
const backwards = (el: Element) =>
  el.matches(
    ".game-back, [value=close], [id*=close], [id=brand], [id=home], [data-sfx=back]",
  );
const forwards = (el: Element) =>
  el.matches(
    ".agent-primary, .game-menu-primary, [type=submit], [data-create], [id*=start], [id=open-create], [id=open-join], [data-sfx=primary]",
  );

let installed = false;

/** Adds click, hover, typing and dialog sounds to every page element, and a mute button. */
export function installSfx() {
  if (installed) return;
  installed = true;

  const unlock = () => sfx.unlock();
  addEventListener("pointerdown", unlock, { capture: true });
  addEventListener("keydown", unlock, { capture: true });
  addEventListener("touchend", unlock, { capture: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) sfx.suspend();
    else sfx.unlock();
  });

  document.addEventListener(
    "click",
    (event) => {
      const target = (event.target as Element | null)?.closest?.(interactive);
      if (!target || target.closest("[data-sfx-toggle]")) return;
      if ((target as HTMLButtonElement).disabled) return;
      if (
        target.matches("input[type=radio], input[type=checkbox], select, label")
      )
        return sfx.play("select");
      if (target.matches("summary")) return sfx.play("open");
      if (target.matches("[data-menu]")) return sfx.play("open");
      if (backwards(target)) return sfx.play("back");
      sfx.play(forwards(target) ? "primary" : "click");
    },
    true,
  );
  document.addEventListener(
    "pointerover",
    (event) => {
      if ((event as PointerEvent).pointerType !== "mouse") return;
      const target = (event.target as Element | null)?.closest?.(
        "button, a[href]",
      );
      if (!target || target.contains(event.relatedTarget as Node | null))
        return;
      if ((target as HTMLButtonElement).disabled) return;
      sfx.play("hover");
    },
    true,
  );
  document.addEventListener("keydown", (event) => {
    const target = event.target as HTMLElement;
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey) return;
    if (
      target.matches?.("input:not([type=radio]):not([type=checkbox]), textarea")
    )
      sfx.play("type");
  });
  document.addEventListener("invalid", () => sfx.play("error"), true);
  document.addEventListener(
    "close",
    (event) => {
      if ((event.target as Element).tagName === "DIALOG") sfx.play("close");
    },
    true,
  );

  const style = document.createElement("style");
  style.textContent = `.sfx-toggle{position:fixed;right:12px;bottom:12px;z-index:2147483000;display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border:2px solid #241d32;border-radius:999px;background:#f9e8ca;color:#241d32;font:700 14px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 3px 0 #241d32}.sfx-toggle[aria-pressed=false]{background:#d7d0c4;color:#5b5368}.sfx-toggle:focus-visible{outline:3px solid #ffb800;outline-offset:2px}`;
  document.head.append(style);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "sfx-toggle";
  button.dataset.sfxToggle = "";
  const label = () => {
    button.setAttribute("aria-pressed", String(sfx.enabled));
    button.textContent = sfx.enabled ? "🔊 Sound on" : "🔇 Sound off";
  };
  button.addEventListener("click", () => {
    sfx.toggle();
    label();
  });
  label();
  document.body.append(button);
}
