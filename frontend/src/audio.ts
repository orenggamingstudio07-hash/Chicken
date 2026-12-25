/**
 * Lightweight Web Audio synthesizer for crisp arcade sound effects (zero external assets).
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  playClick() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.05);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playStart() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.11, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.15);
    });
  }

  playHop(step: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 320 + Math.min(step, 20) * 18;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(base * 1.35, now + 0.16);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playCashOut() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playGoldenEgg() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
      const t = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }

  playBust() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Heavy furnace fire ignition WHOOOMPH + sub punch
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    subGain.gain.setValueAtTime(0.38, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.4);

    const whooshLen = Math.floor(ctx.sampleRate * 0.65);
    const whooshBuf = ctx.createBuffer(1, whooshLen, ctx.sampleRate);
    const whooshData = whooshBuf.getChannelData(0);
    for (let i = 0; i < whooshLen; i++) {
      const env = Math.sin(Math.min(1, i / (whooshLen * 0.16)) * (Math.PI / 2)) *
        Math.pow(1 - i / whooshLen, 1.35);
      whooshData[i] = (Math.random() * 2 - 1) * env;
    }
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = whooshBuf;
    const wFilter = ctx.createBiquadFilter();
    wFilter.type = 'bandpass';
    wFilter.Q.setValueAtTime(1.1, now);
    wFilter.frequency.setValueAtTime(190, now);
    wFilter.frequency.exponentialRampToValueAtTime(980, now + 0.12);
    wFilter.frequency.exponentialRampToValueAtTime(220, now + 0.62);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.5, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    whoosh.connect(wFilter).connect(wGain).connect(ctx.destination);
    whoosh.start(now);

    // 2. Panicked chicken squawk ("BWAAAK-kawk!") via formant-filtered vibrato
    const squawks = [
      { start: 0.03, dur: 0.19, f0: 540, fPeak: 960, fEnd: 460, formant: 1550, vol: 0.24 },
      { start: 0.23, dur: 0.21, f0: 660, fPeak: 780, fEnd: 290, formant: 1200, vol: 0.19 },
    ];
    for (const s of squawks) {
      const t0 = now + s.start;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(s.f0, t0);
      osc.frequency.exponentialRampToValueAtTime(s.fPeak, t0 + s.dur * 0.28);
      osc.frequency.exponentialRampToValueAtTime(s.fEnd, t0 + s.dur);

      // Fast frantic vocal tremor LFO
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(36, t0);
      lfoGain.gain.setValueAtTime(42, t0);
      lfo.connect(lfoGain).connect(osc.frequency);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(4.2, t0);
      bp.frequency.setValueAtTime(s.formant, t0);
      bp.frequency.exponentialRampToValueAtTime(s.formant * 0.68, t0 + s.dur);

      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, t0);
      sg.gain.linearRampToValueAtTime(s.vol, t0 + 0.025);
      sg.gain.exponentialRampToValueAtTime(0.001, t0 + s.dur);

      osc.connect(bp).connect(sg).connect(ctx.destination);
      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + s.dur + 0.02);
      lfo.stop(t0 + s.dur + 0.02);
    }

    // 3. Long crispy roasting sizzle (tshhhhh!) with organic crackle texture
    const sizStart = now + 0.16;
    const sizDur = 1.25;
    const sizLen = Math.floor(ctx.sampleRate * sizDur);
    const sizBuf = ctx.createBuffer(1, sizLen, ctx.sampleRate);
    const sizData = sizBuf.getChannelData(0);
    for (let i = 0; i < sizLen; i++) {
      const p = i / sizLen;
      const env = Math.min(1, p / 0.08) * Math.pow(1 - p, 1.45);
      const pop = Math.random() < 0.006 ? 2.4 : 1.0;
      sizData[i] = (Math.random() * 2 - 1) * env * pop;
    }
    const sizzle = ctx.createBufferSource();
    sizzle.buffer = sizBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3100, sizStart);
    hp.frequency.exponentialRampToValueAtTime(4600, sizStart + sizDur);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.26, sizStart);
    sGain.gain.exponentialRampToValueAtTime(0.001, sizStart + sizDur);
    sizzle.connect(hp).connect(sGain).connect(ctx.destination);
    sizzle.start(sizStart);

    // 4. Scattered hot charcoal crackle pops
    for (let i = 0; i < 8; i++) {
      const tPop = now + 0.24 + Math.random() * 0.92;
      const popLen = Math.floor(ctx.sampleRate * 0.018);
      const popBuf = ctx.createBuffer(1, popLen, ctx.sampleRate);
      const popData = popBuf.getChannelData(0);
      for (let j = 0; j < popLen; j++) {
        popData[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / popLen, 2.2);
      }
      const popSrc = ctx.createBufferSource();
      popSrc.buffer = popBuf;
      const popBp = ctx.createBiquadFilter();
      popBp.type = 'bandpass';
      popBp.frequency.setValueAtTime(2200 + Math.random() * 3200, tPop);
      popBp.Q.setValueAtTime(2.5, tPop);
      const popGain = ctx.createGain();
      popGain.gain.setValueAtTime(0.18 + Math.random() * 0.14, tPop);
      popGain.gain.exponentialRampToValueAtTime(0.001, tPop + 0.018);
      popSrc.connect(popBp).connect(popGain).connect(ctx.destination);
      popSrc.start(tPop);
    }
  }

  playCrash() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Tire screech
    const screech = ctx.createOscillator();
    const sFilter = ctx.createBiquadFilter();
    const sGain = ctx.createGain();
    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(1450, now);
    screech.frequency.exponentialRampToValueAtTime(680, now + 0.22);
    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(1200, now);
    sFilter.Q.setValueAtTime(6, now);
    sGain.gain.setValueAtTime(0.14, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    screech.connect(sFilter).connect(sGain).connect(ctx.destination);
    screech.start(now);
    screech.stop(now + 0.25);

    // Metallic crunch / impact boom slightly delayed
    const boomTime = now + 0.12;
    const bufferSize = Math.floor(ctx.sampleRate * 0.38);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'lowpass';
    nFilter.frequency.setValueAtTime(1800, boomTime);
    nFilter.frequency.exponentialRampToValueAtTime(140, boomTime + 0.36);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, boomTime);
    nGain.gain.exponentialRampToValueAtTime(0.001, boomTime + 0.38);
    noise.connect(nFilter).connect(nGain).connect(ctx.destination);
    noise.start(boomTime);

    // Sub thud
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, boomTime);
    sub.frequency.exponentialRampToValueAtTime(36, boomTime + 0.25);
    subGain.gain.setValueAtTime(0.32, boomTime);
    subGain.gain.exponentialRampToValueAtTime(0.001, boomTime + 0.26);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(boomTime);
    sub.stop(boomTime + 0.28);
  }
}

export const sound = new SoundEngine();
