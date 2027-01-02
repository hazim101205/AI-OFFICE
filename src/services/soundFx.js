/**
 * Enjin bunyi prosedur ringan (Web Audio API) untuk AI-OFFICE.
 * Tiada fail audio luaran diperlukan; boleh dimatikan bila-bila masa melalui butang bunyi.
 */

class OfficeSoundFx {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
  }

  isEnabled() {
    return this.enabled;
  }

  _ensureContext() {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone({ freq = 520, endFreq = null, duration = 0.09, volume = 0.045, type = 'sine', delay = 0 }) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this._tone({ freq: 620, endFreq: 740, duration: 0.055, volume: 0.028, type: 'triangle' });
  }

  playSend() {
    this._tone({ freq: 440, endFreq: 660, duration: 0.08, volume: 0.035, type: 'sine' });
  }

  playOrb() {
    this._tone({ freq: 784, endFreq: 1046, duration: 0.11, volume: 0.03, type: 'sine' });
  }

  playDone() {
    this._tone({ freq: 523.25, duration: 0.11, volume: 0.04, type: 'sine', delay: 0 });
    this._tone({ freq: 659.25, duration: 0.12, volume: 0.042, type: 'sine', delay: 0.09 });
    this._tone({ freq: 783.99, duration: 0.18, volume: 0.045, type: 'sine', delay: 0.18 });
  }

  playError() {
    this._tone({ freq: 260, endFreq: 210, duration: 0.14, volume: 0.04, type: 'sawtooth', delay: 0 });
    this._tone({ freq: 210, endFreq: 175, duration: 0.16, volume: 0.035, type: 'sawtooth', delay: 0.13 });
  }
}

export const soundFx = new OfficeSoundFx();
