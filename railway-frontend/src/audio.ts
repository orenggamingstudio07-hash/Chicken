const BGM_SRC = '/audio/bgm-express.mp3';
const BGM_VOLUME = 0.38;

const UNLOCK_EVENTS: Array<keyof WindowEventMap> = [
  'pointerdown',
  'pointerup',
  'click',
  'touchstart',
  'touchend',
  'keydown',
];

/**
 * Dedicated audio engine for Chicken Express (Railway Crossing).
 * Plays the looping action BGM track (/audio/bgm-express.mp3) with smooth
 * ducking during train horns, derailments, cash outs, and Golden Express wins.
 */
class RailwaySoundEngine {
  private ctx: AudioContext | null = null;
  private bgm: HTMLAudioElement | null = null;
  private enabled = true;
  private hasStartedOnce = false;
  private unlockBound = false;
  private unlockHandler: (() => void) | null = null;
  private visibilityBound = false;
  private duckTimer: number | null = null;
  private duckFadeInterval: number | null = null;

  private ensureBgm(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.bgm) {
      const audio = new Audio(BGM_SRC);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = BGM_VOLUME;
      audio.setAttribute('playsinline', 'true');
      audio.addEventListener('ended', () => {
        if (!this.enabled) return;
        audio.currentTime = 0;
        void audio.play().catch(() => {});
      });
      audio.addEventListener('error', () => {
        console.warn('[RailwaySoundEngine] BGM failed to load:', BGM_SRC, audio.error);
      });
      audio.load();
      this.bgm = audio;
    }
    return this.bgm;
  }

  private bindVisibilityListener() {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.enabled && this.hasStartedOnce) {
        this.startAmbientLoop();
      }
    });
  }

  private bindUnlockListeners() {
    if (this.unlockBound || typeof window === 'undefined') return;
    this.unlockBound = true;
    const unlock = () => {
      if (!this.enabled) {
        this.removeUnlockListeners();
        return;
      }
      this.startAmbientLoop();
    };
    this.unlockHandler = unlock;
    UNLOCK_EVENTS.forEach((evt) => {
      window.addEventListener(evt, unlock, { capture: true, passive: true });
    });
  }

  private removeUnlockListeners() {
    if (!this.unlockBound || !this.unlockHandler || typeof window === 'undefined') return;
    UNLOCK_EVENTS.forEach((evt) => {
      window.removeEventListener(evt, this.unlockHandler!, { capture: true });
    });
    this.unlockBound = false;
    this.unlockHandler = null;
  }

  private clearDuckTimers() {
    if (this.duckTimer !== null) {
      window.clearTimeout(this.duckTimer);
      this.duckTimer = null;
    }
    if (this.duckFadeInterval !== null) {
      window.clearInterval(this.duckFadeInterval);
      this.duckFadeInterval = null;
    }
  }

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

  private duckAmbient(holdMs = 1750, duckRatio = 0.22) {
    if (typeof window === 'undefined' || !this.enabled || !this.bgm || this.bgm.paused) return;
    const bgm = this.bgm;
    this.clearDuckTimers();
    bgm.volume = BGM_VOLUME * duckRatio;
    this.duckTimer = window.setTimeout(() => {
      this.duckTimer = null;
      if (!this.enabled) return;
      const startVol = bgm.volume;
      const steps = 10;
      let step = 0;
      this.duckFadeInterval = window.setInterval(() => {
        step += 1;
        if (!this.enabled || step >= steps) {
          if (this.enabled) bgm.volume = BGM_VOLUME;
          if (this.duckFadeInterval !== null) {
            window.clearInterval(this.duckFadeInterval);
            this.duckFadeInterval = null;
          }
          return;
        }
        bgm.volume = startVol + (BGM_VOLUME - startVol) * (step / steps);
      }, 45);
    }, holdMs);
  }

  startAmbientLoop() {
    this.bindVisibilityListener();
    if (!this.enabled) return;
    const bgm = this.ensureBgm();
    if (!bgm) return;
    bgm.muted = false;
    if (this.duckTimer === null && this.duckFadeInterval === null) {
      bgm.volume = BGM_VOLUME;
    }
    if (!bgm.paused) {
      this.hasStartedOnce = true;
      this.removeUnlockListeners();
      return;
    }
    const playPromise = bgm.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.then(
        () => {
          if (this.enabled && !bgm.paused) {
            this.hasStartedOnce = true;
            this.removeUnlockListeners();
          }
        },
        (err: unknown) => {
          const name = err instanceof Error ? err.name : '';
          if (name === 'AbortError') return;
          if (name !== 'NotAllowedError') {
            console.warn('[RailwaySoundEngine] BGM play failed:', err);
          }
          if (this.enabled) {
            this.bindUnlockListeners();
          }
        },
      );
    }
  }

  stopAmbientLoop() {
    this.clearDuckTimers();
    if (this.bgm) {
      this.bgm.muted = true;
      this.bgm.pause();
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.removeUnlockListeners();
      this.stopAmbientLoop();
      return;
    }
    this.startAmbientLoop();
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

    const f3 = ctx.createBiquadFilter();
    f3.type = 'bandpass';
    f3.Q.setValueAtTime(4.5, t0);
    f3.frequency.setValueAtTime(3350, t0);
    f3.frequency.exponentialRampToValueAtTime(2400, tEnd);
    const f3Gain = ctx.createGain();
    f3Gain.gain.setValueAtTime(0.38, t0);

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
    throat.connect(f3).connect(f3Gain).connect(amp);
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

  private emitBellDing(ctx: AudioContext, dest: AudioNode, start: number, freq = 1480, vol = 0.09) {
    [1, 2.02, 3.04].forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, start);
      gain.gain.setValueAtTime(vol / (idx + 1), start);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.28 / (idx * 0.45 + 1));
      osc.connect(gain).connect(dest);
      osc.start(start);
      osc.stop(start + 0.3);
    });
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
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(pitch, t);
      overtone.frequency.setValueAtTime(pitch * 2.01, t);
      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.32, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      overtone.connect(overGain).connect(gain);
      gain.connect(dest);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + 0.24);
      overtone.stop(t + 0.24);
    }
  }

  private emitTrainHorn(
    ctx: AudioContext,
    dest: AudioNode,
    start: number,
    dur: number,
    vol: number,
    freqs: number[],
  ) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1450, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.045);
    gain.gain.setValueAtTime(vol * 0.92, start + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    lp.connect(gain).connect(dest);

    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, start);
      osc.connect(lp);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    });
  }

  playClick() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.045);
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
    // Double conductor whistle / crossing start bell
    this.emitBellDing(ctx, master, now, 1318.5, 0.11);
    this.emitBellDing(ctx, master, now + 0.11, 1567.98, 0.12);
    this.emitTrainHorn(ctx, master, now + 0.02, 0.22, 0.06, [311.13, 392.0, 466.16]);
  }

  playSafeCrossing(step: number) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const master = this.createLimiter(ctx, now);
    // Crisp hop + authentic railway crossing bell "DING-DING!" as barrier arm drops
    const hopBase = 320 + Math.min(step, 20) * 16;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hopBase, now);
    osc.frequency.exponentialRampToValueAtTime(hopBase * 1.55, now + 0.08);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + 0.16);

    const bellPitch = 1480 + Math.min(step, 14) * 32;
    this.emitBellDing(ctx, master, now + 0.04, bellPitch, 0.095);
    this.emitBellDing(ctx, master, now + 0.18, bellPitch * 1.12, 0.07);
  }

  playDerail() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.duckAmbient(2000);
    const master = this.createLimiter(ctx, now);

    // 1. Massive dual-chord locomotive warning horn (classic railway triad)
    this.emitTrainHorn(ctx, master, now, 0.34, 0.16, [246.94, 311.13, 392.0]);

    // 2. High-pitched steel wheel brake screech
    const screech = ctx.createOscillator();
    const screech2 = ctx.createOscillator();
    const sFilter = ctx.createBiquadFilter();
    const sGain = ctx.createGain();
    screech.type = 'sawtooth';
    screech2.type = 'square';
    screech.frequency.setValueAtTime(2150, now + 0.05);
    screech.frequency.exponentialRampToValueAtTime(1080, now + 0.55);
    screech2.frequency.setValueAtTime(2210, now + 0.05);
    screech2.frequency.exponentialRampToValueAtTime(1040, now + 0.55);
    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(1750, now + 0.05);
    sFilter.Q.setValueAtTime(4.8, now + 0.05);
    sGain.gain.setValueAtTime(0.001, now + 0.05);
    sGain.gain.linearRampToValueAtTime(0.085, now + 0.09);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    screech.connect(sFilter);
    screech2.connect(sFilter);
    sFilter.connect(sGain).connect(master);
    screech.start(now + 0.05);
    screech2.start(now + 0.05);
    screech.stop(now + 0.6);
    screech2.stop(now + 0.6);

    // 3. Heavy locomotive rail impact boom + metallic clatter
    const boomTime = now + 0.17;
    const len = Math.floor(ctx.sampleRate * 0.48);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.35);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, boomTime);
    lp.frequency.exponentialRampToValueAtTime(110, boomTime + 0.46);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.34, boomTime);
    nGain.gain.exponentialRampToValueAtTime(0.001, boomTime + 0.48);
    noise.connect(lp).connect(nGain).connect(master);
    noise.start(boomTime);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, boomTime);
    sub.frequency.exponentialRampToValueAtTime(28, boomTime + 0.34);
    subGain.gain.setValueAtTime(0.38, boomTime);
    subGain.gain.exponentialRampToValueAtTime(0.001, boomTime + 0.36);
    sub.connect(subGain).connect(master);
    sub.start(boomTime);
    sub.stop(boomTime + 0.38);

    // 4. Urgent frantic chicken squawk flying off the track!
    this.emitSquawk(ctx, master, now, {
      start: 0.16,
      dur: 0.24,
      fStart: 690,
      fPeak: 1420,
      fEnd: 590,
      f1: 1220,
      f2: 2680,
      tremoloHz: 42,
      tremoloDepth: 0.22,
      wobbleHz: 28,
      wobbleDepth: 62,
      rasp: 0.26,
      vol: 0.52,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.42,
      dur: 0.18,
      fStart: 620,
      fPeak: 820,
      fEnd: 310,
      f1: 920,
      f2: 1850,
      tremoloHz: 30,
      tremoloDepth: 0.22,
      wobbleHz: 18,
      wobbleDepth: 40,
      rasp: 0.22,
      vol: 0.34,
    });

    // 5. Metallic rail-crossing bells echoing out
    this.emitBellDing(ctx, master, now + 0.46, 1480, 0.065);
    this.emitBellDing(ctx, master, now + 0.68, 1420, 0.045);
  }

  playCashOut() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.duckAmbient(1750);
    const master = this.createLimiter(ctx, now);

    // Cheerful steam-station victory whistle + brass chime arpeggio
    this.emitTrainHorn(ctx, master, now, 0.28, 0.11, [523.25, 659.25, 783.99]);
    this.emitTrainHorn(ctx, master, now + 0.3, 0.44, 0.12, [659.25, 783.99, 1046.5]);

    this.emitBellDing(ctx, master, now + 0.08, 1567.98, 0.11);
    this.emitBellDing(ctx, master, now + 0.22, 2093.0, 0.12);

    // Proud happy chicken victory cluck
    this.emitSquawk(ctx, master, now, {
      start: 0.16,
      dur: 0.11,
      fStart: 540,
      fPeak: 780,
      fEnd: 650,
      f1: 1120,
      f2: 2350,
      tremoloHz: 22,
      tremoloDepth: 0.12,
      wobbleHz: 14,
      wobbleDepth: 16,
      rasp: 0.08,
      vol: 0.3,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.29,
      dur: 0.22,
      fStart: 660,
      fPeak: 1120,
      fEnd: 940,
      f1: 1280,
      f2: 2680,
      tremoloHz: 16,
      tremoloDepth: 0.1,
      wobbleHz: 11,
      wobbleDepth: 20,
      rasp: 0.06,
      vol: 0.34,
    });

    this.emitCoinCascade(ctx, master, now, 0.24, 10, 1780, 0.095);
  }

  playGoldenEgg() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.duckAmbient(2300);
    const master = this.createLimiter(ctx, now);

    // Grand Express Arrival Jackpot!
    this.emitTrainHorn(ctx, master, now, 0.26, 0.13, [523.25, 659.25, 783.99]);
    this.emitTrainHorn(ctx, master, now + 0.28, 0.24, 0.14, [659.25, 783.99, 1046.5]);
    this.emitTrainHorn(ctx, master, now + 0.54, 0.72, 0.15, [783.99, 1046.5, 1318.5]);

    this.emitBellDing(ctx, master, now + 0.06, 1567.98, 0.12);
    this.emitBellDing(ctx, master, now + 0.22, 1975.53, 0.12);
    this.emitBellDing(ctx, master, now + 0.38, 2093.0, 0.14);

    // Triumphant rooster victory crow
    this.emitSquawk(ctx, master, now, {
      start: 0.18,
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
      start: 0.34,
      dur: 0.42,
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

    this.emitCoinCascade(ctx, master, now, 0.3, 16, 1950, 0.1);
  }
}

export const sound = new RailwaySoundEngine();
