import { state } from "../state.js";

/**
 * Lightweight Web Audio + Howler-aware SFX synthesizer.
 * Respects user settings (sfx_enabled, music_enabled, master_volume) and unlocks cleanly on gesture.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.musicTimer = null;
    this.unlocked = false;
  }

  _prefs() {
    const s = state.user?.settings;
    return {
      sfx: s ? Boolean(s.sfx_enabled) : true,
      music: s ? Boolean(s.music_enabled) : false,
      vol: s ? Number(s.master_volume ?? 0.6) : 0.6,
    };
  }

  unlock() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  tone(freq, dur = 0.08, type = "sine", gainScale = 0.14) {
    const { sfx, vol } = this._prefs();
    if (!sfx || vol <= 0) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(Math.max(0.001, vol * gainScale), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  step() {
    this.tone(360, 0.05, "triangle", 0.08);
  }

  collect() {
    this.tone(660, 0.07, "sine", 0.14);
    setTimeout(() => this.tone(880, 0.09, "sine", 0.14), 60);
  }

  error() {
    this.tone(180, 0.16, "sawtooth", 0.12);
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.14, "triangle", 0.16), i * 85);
    });
  }

  purchase() {
    this.tone(587.33, 0.08, "sine", 0.14);
    setTimeout(() => this.tone(880, 0.12, "sine", 0.15), 75);
  }

  syncMusic() {
    const { music, vol } = this._prefs();
    if (!music || vol <= 0) {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      return;
    }
    if (!this.musicTimer) {
      const notes = [261.63, 329.63, 392.0, 329.63];
      let idx = 0;
      this.musicTimer = setInterval(() => {
        if (!this.unlocked) return;
        const p = this._prefs();
        if (!p.music || !this.ctx) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(notes[idx % notes.length], now);
        g.gain.setValueAtTime(0.02 * p.vol, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.62);
        idx += 1;
      }, 1400);
    }
  }
}

export const sound = new SoundEngine();

window.addEventListener("pointerdown", () => {
  sound.unlock();
  sound.syncMusic();
}, { once: true });
