/**
 * Dedicated Web Audio engine for Chef's Grill (Kitchen Stove).
 * Features gas-igniter clicks, stainless-steel cloche lid clang, kitchen
 * "Order Up!" service bell, roaring tandoor flare-up + frantic roasted
 * chicken scream + sizzling oil crackle, and festive victory fanfare.
 */
class KitchenSoundEngine {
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

  private emitOrderBell(ctx: AudioContext, dest: AudioNode, start: number, freq = 1975, vol = 0.14) {
    [1, 2.756, 5.404].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, start);
      gain.gain.setValueAtTime(vol / (idx * 1.4 + 1), start);
      gain.gain.exponentialRampToValueAtTime(0.0006, start + 0.62 / (idx * 0.6 + 1));
      osc.connect(gain).connect(dest);
      osc.start(start);
      osc.stop(start + 0.65);
    });
  }

  private emitGasClick(ctx: AudioContext, dest: AudioNode, start: number) {
    const len = Math.floor(ctx.sampleRate * 0.02);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2800, start);
    bp.Q.setValueAtTime(2.2, start);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.26, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + 0.02);
    src.connect(bp).connect(g).connect(dest);
    src.start(start);
  }

  private emitSquawk(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    cfg: {
      start: number;
      dur: number;
      fStart: number;
      fPeak: number;
      fEnd: number;
      f1: number;
      f2: number;
      tremoloHz: number;
      tremoloDepth: number;
      wobbleHz: number;
      wobbleDepth: number;
      rasp: number;
      vol: number;
    },
  ) {
    const t0 = now + cfg.start;
    const tPeak = t0 + cfg.dur * 0.22;
    const tHold = t0 + cfg.dur * 0.58;
    const tEnd = t0 + cfg.dur;

    const voice = ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(cfg.fStart, t0);
    voice.frequency.exponentialRampToValueAtTime(cfg.fPeak, tPeak);
    voice.frequency.linearRampToValueAtTime(cfg.fPeak * 0.94, tHold);
    voice.frequency.exponentialRampToValueAtTime(cfg.fEnd, tEnd);

    const voice2 = ctx.createOscillator();
    voice2.type = 'triangle';
    voice2.frequency.setValueAtTime(cfg.fStart * 2.01, t0);
    voice2.frequency.exponentialRampToValueAtTime(cfg.fPeak * 2.02, tPeak);
    voice2.frequency.linearRampToValueAtTime(cfg.fPeak * 1.88, tHold);
    voice2.frequency.exponentialRampToValueAtTime(cfg.fEnd * 1.97, tEnd);

    const wobble = ctx.createOscillator();
    const wobbleGain = ctx.createGain();
    wobble.type = 'sine';
    wobble.frequency.setValueAtTime(cfg.wobbleHz, t0);
    wobbleGain.gain.setValueAtTime(cfg.wobbleDepth, t0);
    wobble.connect(wobbleGain);
    wobbleGain.connect(voice.frequency);
    wobbleGain.connect(voice2.frequency);

    const throat = ctx.createGain();
    throat.gain.setValueAtTime(1.0, t0);
    const v2Gain = ctx.createGain();
    v2Gain.gain.setValueAtTime(0.45, t0);
    voice.connect(throat);
    voice2.connect(v2Gain).connect(throat);

    const raspLen = Math.max(1, Math.floor(ctx.sampleRate * cfg.dur));
    const raspBuf = ctx.createBuffer(1, raspLen, ctx.sampleRate);
    const raspData = raspBuf.getChannelData(0);
    for (let i = 0; i < raspLen; i++) {
      raspData[i] = Math.random() * 2 - 1;
    }
    const raspSrc = ctx.createBufferSource();
    raspSrc.buffer = raspBuf;
    const raspGain = ctx.createGain();
    raspGain.gain.setValueAtTime(cfg.rasp, t0);
    raspSrc.connect(raspGain).connect(throat);

    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.setValueAtTime(3.2, t0);
    f1.frequency.setValueAtTime(cfg.f1, t0);
    f1.frequency.exponentialRampToValueAtTime(cfg.f1 * 0.78, tEnd);
    const f1Gain = ctx.createGain();
    f1Gain.gain.setValueAtTime(1.25, t0);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.setValueAtTime(3.8, t0);
    f2.frequency.setValueAtTime(cfg.f2, t0);
    f2.frequency.exponentialRampToValueAtTime(cfg.f2 * 0.72, tEnd);
    const f2Gain = ctx.createGain();
    f2Gain.gain.setValueAtTime(1.05, t0);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.001, t0);
    amp.gain.linearRampToValueAtTime(cfg.vol, t0 + 0.02);
    amp.gain.setValueAtTime(cfg.vol * 0.92, tHold);
    amp.gain.exponentialRampToValueAtTime(0.001, tEnd);

    const tremNode = ctx.createGain();
    tremNode.gain.setValueAtTime(1 - cfg.tremoloDepth * 0.5, t0);
    const trem = ctx.createOscillator();
    const tremDepth = ctx.createGain();
    trem.type = 'sine';
    trem.frequency.setValueAtTime(cfg.tremoloHz, t0);
    tremDepth.gain.setValueAtTime(cfg.tremoloDepth * 0.5, t0);
    trem.connect(tremDepth).connect(tremNode.gain);

    throat.connect(f1).connect(f1Gain).connect(amp);
    throat.connect(f2).connect(f2Gain).connect(amp);
    amp.connect(tremNode).connect(dest);

    voice.start(t0);
    voice2.start(t0);
    wobble.start(t0);
    trem.start(t0);
    raspSrc.start(t0);
    voice.stop(tEnd + 0.02);
    voice2.stop(tEnd + 0.02);
    wobble.stop(tEnd + 0.02);
    trem.stop(tEnd + 0.02);
    raspSrc.stop(tEnd + 0.02);
  }

  private emitCoinCascade(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    startOffset: number,
    count: number,
    baseFreq: number,
    vol: number,
  ) {
    for (let i = 0; i < count; i++) {
      const t = now + startOffset + i * 0.052 + Math.random() * 0.022;
      const pitch = baseFreq * (1 + (i % 5) * 0.09 + Math.random() * 0.05);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(pitch, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain).connect(dest);
      osc.start(t);
      osc.stop(t + 0.22);
    }
  }

  playClick() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);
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
    const master = this.createLimiter(ctx, now);
    // Gas stove igniter click-click-WHOOSH + crisp Order bell
    this.emitGasClick(ctx, master, now);
    this.emitGasClick(ctx, master, now + 0.075);
    this.emitOrderBell(ctx, master, now + 0.14, 1760, 0.11);

    const wLen = Math.floor(ctx.sampleRate * 0.24);
    const wBuf = ctx.createBuffer(1, wLen, ctx.sampleRate);
    const wData = wBuf.getChannelData(0);
    for (let i = 0; i < wLen; i++) {
      const env = Math.sin(Math.min(1, i / (wLen * 0.2)) * (Math.PI / 2)) * Math.pow(1 - i / wLen, 1.5);
      wData[i] = (Math.random() * 2 - 1) * env;
    }
    const w = ctx.createBufferSource();
    w.buffer = wBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320, now + 0.12);
    bp.Q.setValueAtTime(1.1, now + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    w.connect(bp).connect(g).connect(master);
    w.start(now + 0.12);
  }

  playSafeStep(step: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);

    // Light steel cloche lid "clang-settle" + rising bright chime
    const pitch = 740 + Math.min(step, 16) * 38;
    const lid = ctx.createOscillator();
    const lidGain = ctx.createGain();
    lid.type = 'triangle';
    lid.frequency.setValueAtTime(pitch, now + 0.03);
    lid.frequency.exponentialRampToValueAtTime(pitch * 0.92, now + 0.16);
    lidGain.gain.setValueAtTime(0.12, now + 0.03);
    lidGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    lid.connect(lidGain).connect(master);
    lid.start(now + 0.03);
    lid.stop(now + 0.19);

    // Brief crisp steam hiss under the lid
    const hLen = Math.floor(ctx.sampleRate * 0.16);
    const hBuf = ctx.createBuffer(1, hLen, ctx.sampleRate);
    const hData = hBuf.getChannelData(0);
    for (let i = 0; i < hLen; i++) {
      hData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / hLen, 1.8);
    }
    const h = ctx.createBufferSource();
    h.buffer = hBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3400, now + 0.04);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.075, now + 0.04);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    h.connect(hp).connect(hg).connect(master);
    h.start(now + 0.04);
  }

  playTandoor() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);

    // 1. Gas burner ignition click + big roaring flare-up WHOOMPH
    this.emitGasClick(ctx, master, now);
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now + 0.02);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.34);
    subGain.gain.setValueAtTime(0.28, now + 0.02);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(subGain).connect(master);
    sub.start(now + 0.02);
    sub.stop(now + 0.4);

    const wLen = Math.floor(ctx.sampleRate * 0.56);
    const wBuf = ctx.createBuffer(1, wLen, ctx.sampleRate);
    const wData = wBuf.getChannelData(0);
    for (let i = 0; i < wLen; i++) {
      const env = Math.sin(Math.min(1, i / (wLen * 0.14)) * (Math.PI / 2)) * Math.pow(1 - i / wLen, 1.4);
      wData[i] = (Math.random() * 2 - 1) * env;
    }
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = wBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.setValueAtTime(0.95, now + 0.02);
    bp.frequency.setValueAtTime(220, now + 0.02);
    bp.frequency.exponentialRampToValueAtTime(760, now + 0.12);
    bp.frequency.exponentialRampToValueAtTime(210, now + 0.56);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.32, now + 0.02);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    whoosh.connect(bp).connect(wg).connect(master);
    whoosh.start(now + 0.02);

    // 2. Hilarious panicked tandoori chicken scream!
    this.emitSquawk(ctx, master, now, {
      start: 0.03,
      dur: 0.42,
      fStart: 540,
      fPeak: 1180,
      fEnd: 540,
      f1: 1120,
      f2: 2520,
      tremoloHz: 36,
      tremoloDepth: 0.25,
      wobbleHz: 24,
      wobbleDepth: 60,
      rasp: 0.34,
      vol: 0.54,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.47,
      dur: 0.14,
      fStart: 620,
      fPeak: 960,
      fEnd: 440,
      f1: 1000,
      f2: 2150,
      tremoloHz: 38,
      tremoloDepth: 0.24,
      wobbleHz: 28,
      wobbleDepth: 48,
      rasp: 0.32,
      vol: 0.42,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.63,
      dur: 0.19,
      fStart: 510,
      fPeak: 710,
      fEnd: 260,
      f1: 820,
      f2: 1620,
      tremoloHz: 26,
      tremoloDepth: 0.22,
      wobbleHz: 18,
      wobbleDepth: 34,
      rasp: 0.28,
      vol: 0.3,
    });

    // 3. Long hot frying oil SIZZLE (tshhhhh!) + popping oil crackles
    const sStart = now + 0.18;
    const sDur = 1.65;
    const sLen = Math.floor(ctx.sampleRate * sDur);
    const sBuf = ctx.createBuffer(1, sLen, ctx.sampleRate);
    const sData = sBuf.getChannelData(0);
    for (let i = 0; i < sLen; i++) {
      const p = i / sLen;
      const env = Math.min(1, p / 0.06) * Math.pow(1 - p, 1.25);
      const pop = Math.random() < 0.008 ? 2.5 : 1.0;
      sData[i] = (Math.random() * 2 - 1) * env * pop;
    }
    const sizzle = ctx.createBufferSource();
    sizzle.buffer = sBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3400, sStart);
    hp.frequency.exponentialRampToValueAtTime(5200, sStart + sDur);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.24, sStart);
    sg.gain.exponentialRampToValueAtTime(0.001, sStart + sDur);
    sizzle.connect(hp).connect(sg).connect(master);
    sizzle.start(sStart);
  }

  playCashOut() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);

    // Classic restaurant "ORDER UP! DING-DING!" bell + upbeat marimba/brass chord + happy cluck
    this.emitOrderBell(ctx, master, now, 1975.53, 0.18);
    this.emitOrderBell(ctx, master, now + 0.16, 2349.32, 0.16);

    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const t = now + 0.08 + idx * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.36);
    });

    this.emitSquawk(ctx, master, now, {
      start: 0.14,
      dur: 0.11,
      fStart: 540,
      fPeak: 800,
      fEnd: 660,
      f1: 1120,
      f2: 2350,
      tremoloHz: 22,
      tremoloDepth: 0.12,
      wobbleHz: 14,
      wobbleDepth: 16,
      rasp: 0.08,
      vol: 0.32,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.27,
      dur: 0.22,
      fStart: 660,
      fPeak: 1140,
      fEnd: 960,
      f1: 1280,
      f2: 2680,
      tremoloHz: 16,
      tremoloDepth: 0.1,
      wobbleHz: 11,
      wobbleDepth: 20,
      rasp: 0.06,
      vol: 0.34,
    });

    this.emitCoinCascade(ctx, master, now, 0.22, 10, 1820, 0.095);
  }

  playGoldenEgg() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);

    this.emitOrderBell(ctx, master, now, 1975.53, 0.18);
    this.emitOrderBell(ctx, master, now + 0.14, 2349.32, 0.18);
    this.emitOrderBell(ctx, master, now + 0.28, 2637.02, 0.2);

    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((freq, idx) => {
      const t = now + 0.06 + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + 0.68);
    });

    this.emitSquawk(ctx, master, now, {
      start: 0.16,
      dur: 0.12,
      fStart: 560,
      fPeak: 850,
      fEnd: 680,
      f1: 1150,
      f2: 2400,
      tremoloHz: 20,
      tremoloDepth: 0.12,
      wobbleHz: 14,
      wobbleDepth: 16,
      rasp: 0.08,
      vol: 0.32,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.32,
      dur: 0.4,
      fStart: 760,
      fPeak: 1280,
      fEnd: 980,
      f1: 1320,
      f2: 2780,
      tremoloHz: 14,
      tremoloDepth: 0.09,
      wobbleHz: 9,
      wobbleDepth: 20,
      rasp: 0.06,
      vol: 0.38,
    });

    this.emitCoinCascade(ctx, master, now, 0.28, 16, 1950, 0.1);
  }
}

export const sound = new KitchenSoundEngine();
