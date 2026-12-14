/**
 * Procedural sound — Web Audio only, no samples.
 * Everything is synthesised from oscillators and filtered noise so the
 * palette stays dry and mechanical: clicks, thocks, ticks, a low drone.
 */

type Ctx = AudioContext;

class SoundEngine {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private drone: { oscs: OscillatorNode[]; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private pulseTimer: number | null = null;
  private tension = 0;
  muted = false;

  /** Must be called from a user gesture at least once (autoplay policy). */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 1.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
  }

  private get ok() {
    return !!this.ctx && !!this.master && !this.muted;
  }

  private noiseBurst(t: number, dur: number, freq: number, q: number, gain: number, type: BiquadFilterType = 'bandpass') {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random() * 1.2, dur + 0.05);
  }

  private tone(t: number, type: OscillatorType, f0: number, f1: number, dur: number, gain: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** Soft mechanical key click — the moment of commitment. */
  click() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.noiseBurst(t, 0.03, 3800, 2.5, 0.35);
    this.tone(t, 'square', 2400, 1800, 0.018, 0.04);
  }

  /** Domino placement: a felt-dampened "thock" with a little bone in it. */
  place(tier = 0) {
    if (!this.ok) return;
    const t = this.ctx!.currentTime + 0.035;
    const pitch = 150 - tier * 6;
    this.tone(t, 'sine', pitch * 1.6, pitch * 0.55, 0.16, 0.55);
    this.tone(t, 'triangle', 820 - tier * 40, 380, 0.05, 0.12);
    this.noiseBurst(t, 0.06, 1400, 1.2, 0.28);
    // Second, lighter contact as the tile settles.
    this.noiseBurst(t + 0.055, 0.03, 2200, 2, 0.08);
  }

  /** Domino on domino: a hard, bright clack, with a smaller rattle as it settles. */
  clack(strength = 1) {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    const s = Math.max(0.2, Math.min(1.4, strength));
    this.noiseBurst(t, 0.018, 3200, 4, 0.34 * s);
    this.tone(t, 'triangle', 1850, 1500, 0.035, 0.16 * s);
    this.tone(t, 'sine', 420, 300, 0.05, 0.12 * s);
    this.noiseBurst(t + 0.045, 0.012, 3600, 5, 0.1 * s);
  }

  /** Clock tick — sharper and louder as time runs out. */
  tick(urgency: number) {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.noiseBurst(t, 0.022, 5200 + urgency * 2000, 6, 0.18 + urgency * 0.25, 'highpass');
    this.tone(t, 'square', 1100 + urgency * 500, 900, 0.025, 0.03 + urgency * 0.04);
  }

  /** Rejection (unverified / duplicate): a dull double knock, not a buzzer. */
  reject() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(t, 'sine', 210, 160, 0.07, 0.3);
    this.tone(t + 0.08, 'sine', 180, 130, 0.08, 0.25);
  }

  /** A life gone: a low thud with a falling note. */
  hurt() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.noiseBurst(t, 0.05, 900, 2, 0.3);
    this.tone(t, 'triangle', 330, 110, 0.28, 0.26);
    this.tone(t + 0.12, 'sine', 140, 80, 0.22, 0.2);
  }

  /** A perk taken: three quick notes up. */
  perk() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    [660, 880, 1320].forEach((pitch, i) => this.tone(t + i * 0.07, 'triangle', pitch, pitch, 0.12, 0.12));
  }

  /** A small, quiet tick as points land: softer and higher than the clock's. */
  pip(step = 0) {
    if (!this.ok) return;
    const t = this.ctx!.currentTime + 0.12;
    // Each quick answer in a row lifts it a semitone, up to an octave.
    const pitch = 1760 * 2 ** (Math.min(step, 12) / 12);
    this.tone(t, 'sine', pitch, pitch - 20, 0.045, 0.05);
    if (step >= 2) this.tone(t + 0.05, 'sine', pitch * 1.5, pitch * 1.5, 0.06, 0.04);
  }

  /** A double strike and high overtone when a tile turns gold. */
  gold() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime + .07;
    this.tone(t, 'sine', 784, 784, .16, .1);
    this.tone(t + .095, 'triangle', 1175, 1175, .25, .08);
    this.tone(t + .105, 'sine', 2349, 2349, .32, .04);
  }

  /** The rarity meter climbing: higher and longer the rarer the answer. */
  charge(rating: number) {
    if (!this.ok) return;
    const t = this.ctx!.currentTime + 0.08;
    const top = 260 + rating * 11;
    this.tone(t, 'sawtooth', 160, top, 0.65, 0.05);
    this.tone(t + 0.68, 'triangle', top, top, 0.22, 0.12);
    if (rating >= 90) this.tone(t + 0.78, 'triangle', top * 1.5, top * 1.5, 0.3, 0.1);
  }

  /** Ricochet: a rubbery bounce, three hops climbing. */
  boing() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.noiseBurst(t, 0.02, 3000, 3, 0.25);
    this.tone(t, 'sine', 180, 720, 0.14, 0.28);
    this.tone(t + 0.13, 'sine', 320, 960, 0.1, 0.18);
    this.tone(t + 0.22, 'triangle', 600, 1500, 0.08, 0.1);
  }

  /** The bigger moments, each with its own shape. */
  fanfare(kind: 'best' | 'risky' | 'milestone' | 'rare') {
    if (!this.ok) return;
    const t = this.ctx!.currentTime + 0.1;
    const notes = (pitches: number[], gap: number, type: OscillatorType, dur: number, gain: number) =>
      pitches.forEach((pitch, i) => this.tone(t + i * gap, type, pitch, pitch, dur, gain));
    // A short chord every fifth answer.
    if (kind === 'milestone') notes([523.25, 659.25, 783.99], 0.047, 'sine', 0.23, 0.075);
    // Two bright bells.
    else if (kind === 'rare') notes([1318.5, 1975.5], 0.09, 'sine', 0.34, 0.085);
    // A low fifth with a hard clack: the stake paid.
    else if (kind === 'risky') {
      this.noiseBurst(t, 0.03, 3000, 3, 0.3);
      notes([392, 587.33, 784], 0.07, 'triangle', 0.24, 0.1);
    } else notes([523.25, 659.25, 783.99, 1046.5], 0.085, 'triangle', 0.3, 0.1);
  }

  /** One impact, then uneven clacks as the scattered tiles land. */
  shatter(n: number) {
    if (!this.ok) return;
    const now = this.ctx!.currentTime;
    this.tone(now, 'sine', 145, 38, 0.44, 0.49);
    this.noiseBurst(now, 0.28, 190, 0.8, 0.48, 'lowpass');
    this.noiseBurst(now + 0.014, 0.065, 2850, 2.2, 0.33);
    for (let i = 0; i < Math.min(n * 2, 16); i++) {
      const t = now + 0.19 + i * 0.037 + Math.random() * 0.12;
      const pitch = 1100 + Math.random() * 1800;
      const gain = 0.13 - i * 0.006;
      this.noiseBurst(t, 0.031, pitch, 3, gain);
      this.tone(t, 'triangle', pitch * 0.65, pitch * 0.4, 0.038, gain * 0.65);
    }
  }

  /**
   * A quiet hum that warms up with tension (0..1), silent below Tier III, with a soft
   * heartbeat only at the very end. Plain sines in tune: nothing that grinds or wobbles.
   */
  setTension(tension: number) {
    this.tension = tension;
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const level = tension < 0.27 ? 0 : 0.008 + (tension - 0.27) * 0.022;
    if (!this.drone && level > 0) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;
      const oscs = [110, 165].map((f) => {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        o.connect(filter);
        o.start();
        return o;
      });
      filter.connect(gain).connect(this.master);
      this.drone = { oscs, gain, filter };
    }
    if (this.drone) {
      this.drone.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.6);
    }
    this.schedulePulse();
  }

  private schedulePulse() {
    if (this.pulseTimer != null) window.clearInterval(this.pulseTimer);
    this.pulseTimer = null;
    if (this.tension < 0.85) return;
    const bpm = 64;
    this.pulseTimer = window.setInterval(() => {
      if (!this.ok) return;
      const t = this.ctx!.currentTime;
      this.tone(t, 'sine', 70, 48, 0.16, 0.05);
    }, 60000 / bpm);
  }

  stopTension() {
    if (this.pulseTimer != null) window.clearInterval(this.pulseTimer);
    this.pulseTimer = null;
    if (this.drone && this.ctx) {
      const d = this.drone;
      d.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      window.setTimeout(() => d.oscs.forEach((o) => o.stop()), 1500);
      this.drone = null;
    }
    this.tension = 0;
  }
}

export const sound = new SoundEngine();
