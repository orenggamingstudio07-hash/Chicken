/**
 * Dedicated Web Audio engine for Fashion Runway (Showstopper).
 * Synthesizes crisp camera shutters, glamorous runway spotlight chimes,
 * crowd applause cheers, comic heel-slip + dramatic game-show buzzer on bust,
 * and sparkling red-carpet victory fanfare.
 */
class RunwaySoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createLimiter(ctx: AudioContext, now: number): DynamicsCompressorNode {
    const master = ctx.createDynamicsCompressor();
    master.threshold.setValueAtTime(-12, now);
    master.knee.setValueAtTime(14, now);
    master.ratio.setValueAtTime(4, now);
    master.attack.setValueAtTime(0.004, now);
    master.release.setValueAtTime(0.18, now);
    master.connect(ctx.destination);
    return master;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private emitCameraShutter(ctx: AudioContext, dest: AudioNode, start: number, vol = 0.16) {
    // Crisp mechanical two-part DSLR shutter "CHK-clack"
    [0, 0.032].forEach((offset, idx) => {
      const t = start + offset;
      const len = Math.floor(ctx.sampleRate * 0.022);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 3200 : 2200, t);
      bp.Q.setValueAtTime(2.0, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? vol : vol * 0.65, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      src.connect(bp).connect(g).connect(dest);
      src.start(t);
    });
  }

  private emitSparkle(ctx: AudioContext, dest: AudioNode, start: number, freqs: number[], vol = 0.11) {
    freqs.forEach((f, idx) => {
      const t = start + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g).connect(dest);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  private emitApplause(ctx: AudioContext, dest: AudioNode, start: number, dur = 0.85, vol = 0.085) {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const p = i / len;
      const env = Math.min(1, p / 0.12) * Math.pow(1 - p, 1.3);
      const clapMod = 0.55 + 0.45 * Math.sin(i * 0.012) * Math.sin(i * 0.031);
      data[i] = (Math.random() * 2 - 1) * env * clapMod;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, start);
    bp.Q.setValueAtTime(0.7, start);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, start);
    src.connect(bp).connect(g).connect(dest);
    src.start(start);
  }

  playClick() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playStart() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);
    // Double camera flash + glamorous intro spotlight chord
    this.emitCameraShutter(ctx, master, now, 0.16);
    this.emitCameraShutter(ctx, master, now + 0.12, 0.14);
    this.emitSparkle(ctx, master, now + 0.04, [523.25, 659.25, 783.99, 1046.5], 0.1);
  }

  playSafeStrut(step: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);

    // Crisp paparazzi shutter + ascending sparkle chime + quick light cheer
    this.emitCameraShutter(ctx, master, now, 0.18);
    this.emitCameraShutter(ctx, master, now + 0.09, 0.12);
    const root = 523.25 + Math.min(step, 14) * 38;
    this.emitSparkle(ctx, master, now + 0.02, [root, root * 1.25, root * 1.5], 0.12);
  }

  playSlipBust() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);

    // 1. Silly cartoon heel-slip slide whistle down!
    const slip = ctx.createOscillator();
    const slipG = ctx.createGain();
    slip.type = 'sine';
    slip.frequency.setValueAtTime(1180, now);
    slip.frequency.exponentialRampToValueAtTime(220, now + 0.28);
    slipG.gain.setValueAtTime(0.001, now);
    slipG.gain.linearRampToValueAtTime(0.22, now + 0.02);
    slipG.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    slip.connect(slipG).connect(master);
    slip.start(now);
    slip.stop(now + 0.34);

    // 2. Soft floor thump / bonk
    const thumpTime = now + 0.2;
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(150, thumpTime);
    sub.frequency.exponentialRampToValueAtTime(40, thumpTime + 0.22);
    subG.gain.setValueAtTime(0.32, thumpTime);
    subG.gain.exponentialRampToValueAtTime(0.001, thumpTime + 0.24);
    sub.connect(subG).connect(master);
    sub.start(thumpTime);
    sub.stop(thumpTime + 0.26);

    // 3. Classic game-show "AWW / BZZT" downward muted brass fail notes
    [220, 185].forEach((freq, idx) => {
      const t = now + 0.28 + idx * 0.2;
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 0.9, t + 0.22);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(680, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(lp).connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.3);
    });

    // 4. Rapid embarrassed paparazzi snap
    this.emitCameraShutter(ctx, master, now + 0.42, 0.14);
  }

  playCashOut() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);

    // Paparazzi storm + bright sparkle arpeggio + warm crowd applause!
    this.emitCameraShutter(ctx, master, now, 0.16);
    this.emitCameraShutter(ctx, master, now + 0.12, 0.14);
    this.emitCameraShutter(ctx, master, now + 0.26, 0.12);
    this.emitSparkle(ctx, master, now + 0.04, [523.25, 659.25, 783.99, 1046.5, 1318.51], 0.15);
    this.emitApplause(ctx, master, now + 0.08, 0.95, 0.1);
  }

  playShowstopper() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);

    // Grand Fashion Week Crown Jackpot!
    [0, 0.1, 0.22, 0.34, 0.48].forEach((offset) => {
      this.emitCameraShutter(ctx, master, now + offset, 0.14);
    });
    this.emitSparkle(ctx, master, now + 0.04, [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98], 0.18);
    this.emitSparkle(ctx, master, now + 0.42, [1046.5, 1318.51, 1567.98, 2093.0], 0.16);
    this.emitApplause(ctx, master, now + 0.1, 1.4, 0.14);
  }
}

export const sound = new RunwaySoundEngine();
