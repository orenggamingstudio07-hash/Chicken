export type BgmTheme = 'dungeon' | 'highway';

const BGM_TRACKS: Record<BgmTheme, { src: string; volume: number }> = {
  highway: { src: '/audio/bgm-highway.mp3', volume: 0.34 },
  // Dungeon track has a softer atmospheric intro (-24 dB), so boost slightly to match Highway.
  dungeon: { src: '/audio/bgm-dungeon.mp3', volume: 0.56 },
};

const UNLOCK_EVENTS: Array<keyof WindowEventMap> = [
  'pointerdown',
  'pointerup',
  'click',
  'touchstart',
  'touchend',
  'keydown',
];

/**
 * Lightweight Web Audio synthesizer for crisp arcade sound effects + per-theme looping BGM.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmMap: Partial<Record<BgmTheme, HTMLAudioElement>> = {};
  private currentTheme: BgmTheme = 'dungeon';
  private unlockBound = false;
  private unlockHandler: (() => void) | null = null;
  private visibilityBound = false;
  private enabled = true;
  private hasStartedOnce = false;
  private duckTimer: number | null = null;
  private duckFadeInterval: number | null = null;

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

  private duckBgm(holdMs = 1750, duckRatio = 0.22) {
    if (typeof window === 'undefined' || !this.enabled) return;
    const theme = this.currentTheme;
    const bgm = this.bgmMap[theme];
    if (!bgm || bgm.paused) return;
    const baseVol = BGM_TRACKS[theme].volume;
    this.clearDuckTimers();
    bgm.volume = baseVol * duckRatio;
    this.duckTimer = window.setTimeout(() => {
      this.duckTimer = null;
      if (!this.enabled || this.currentTheme !== theme) return;
      const targetVol = BGM_TRACKS[theme].volume;
      const startVol = bgm.volume;
      const steps = 10;
      let step = 0;
      this.duckFadeInterval = window.setInterval(() => {
        step += 1;
        if (!this.enabled || this.currentTheme !== theme || step >= steps) {
          if (this.currentTheme === theme && this.enabled) {
            bgm.volume = targetVol;
          }
          if (this.duckFadeInterval !== null) {
            window.clearInterval(this.duckFadeInterval);
            this.duckFadeInterval = null;
          }
          return;
        }
        bgm.volume = startVol + (targetVol - startVol) * (step / steps);
      }, 45);
    }, holdMs);
  }

  private ensureBgm(theme: BgmTheme): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    let audio = this.bgmMap[theme];
    if (!audio) {
      const cfg = BGM_TRACKS[theme];
      audio = new Audio(cfg.src);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = cfg.volume;
      audio.setAttribute('playsinline', 'true');
      audio.addEventListener('ended', () => {
        if (!this.enabled || this.currentTheme !== theme) return;
        audio!.currentTime = 0;
        void audio!.play().catch(() => {});
      });
      audio.addEventListener('error', () => {
        console.warn('[SoundEngine] BGM failed to load:', theme, cfg.src, audio?.error);
      });
      audio.load();
      this.bgmMap[theme] = audio;
    }
    return audio;
  }

  private pauseOtherTracks(activeTheme: BgmTheme) {
    for (const [key, audio] of Object.entries(this.bgmMap) as Array<[BgmTheme, HTMLAudioElement | undefined]>) {
      if (key !== activeTheme && audio && !audio.paused) {
        audio.pause();
      }
    }
  }

  private bindVisibilityListener() {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.enabled && this.hasStartedOnce) {
        this.startBgm(this.currentTheme);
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
      this.startBgm(this.currentTheme);
    };
    this.unlockHandler = unlock;
    for (const evt of UNLOCK_EVENTS) {
      window.addEventListener(evt, unlock, { capture: true, passive: true });
    }
  }

  private removeUnlockListeners() {
    if (!this.unlockBound || !this.unlockHandler || typeof window === 'undefined') return;
    for (const evt of UNLOCK_EVENTS) {
      window.removeEventListener(evt, this.unlockHandler, { capture: true });
    }
    this.unlockBound = false;
    this.unlockHandler = null;
  }

  startBgm(theme: BgmTheme = this.currentTheme) {
    this.currentTheme = theme;
    this.pauseOtherTracks(theme);
    this.bindVisibilityListener();
    if (!this.enabled) return;
    const bgm = this.ensureBgm(theme);
    if (!bgm) return;
    bgm.muted = false;
    if (this.duckTimer === null && this.duckFadeInterval === null) {
      bgm.volume = BGM_TRACKS[theme].volume;
    }
    if (!bgm.paused) {
      this.hasStartedOnce = true;
      this.removeUnlockListeners();
      return;
    }
    const attemptTheme = theme;
    const playPromise = bgm.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise.then(
        () => {
          if (this.currentTheme === attemptTheme && this.enabled && !bgm.paused) {
            this.hasStartedOnce = true;
            this.removeUnlockListeners();
          }
        },
        (err: unknown) => {
          const name = err instanceof Error ? err.name : '';
          if (name === 'AbortError') return;
          if (name !== 'NotAllowedError') {
            console.warn('[SoundEngine] BGM play failed:', attemptTheme, err);
          }
          // Browser blocked unmuted autoplay until first interaction — keep capture listeners ready.
          if (this.enabled) {
            this.bindUnlockListeners();
          }
        },
      );
    }
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.clearDuckTimers();
      this.removeUnlockListeners();
      for (const audio of Object.values(this.bgmMap)) {
        if (audio) {
          audio.muted = true;
          audio.pause();
        }
      }
      return;
    }
    this.startBgm(this.currentTheme);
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
      const t = now + startOffset + i * 0.052 + Math.random() * 0.025;
      const pitch = baseFreq * (1 + (i % 5) * 0.09 + Math.random() * 0.06);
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

  private emitFanfareNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    start: number,
    dur: number,
    vol: number,
    type: OscillatorType = 'triangle',
    cutoff = 3600,
  ) {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = type;
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq * 1.004, start);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(lp);
    osc2.connect(lp);
    lp.connect(gain).connect(dest);
    osc.start(start);
    osc2.start(start);
    osc.stop(start + dur + 0.02);
    osc2.stop(start + dur + 0.02);
  }

  playCashOut(theme: BgmTheme = this.currentTheme) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.duckBgm(1550, 0.25);
    const master = this.createLimiter(ctx, now);

    if (theme === 'highway') {
      // Highway: Crisp cash-register "CHA-CHING!" + upbeat arcade chord + happy chicken cluck + coin cascade
      this.emitFanfareNote(ctx, master, 1567.98, now, 0.14, 0.16, 'sine', 6000);
      this.emitFanfareNote(ctx, master, 2093.0, now + 0.055, 0.42, 0.2, 'triangle', 6500);
      this.emitFanfareNote(ctx, master, 2637.02, now + 0.055, 0.36, 0.12, 'sine', 7000);

      // Bouncy arcade victory arpeggio
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        this.emitFanfareNote(ctx, master, freq, now + 0.08 + idx * 0.06, 0.32, 0.18, 'triangle', 4600);
      });

      // Joyful upbeat chicken victory chirp ("buck-WHEEE!")
      this.emitSquawk(ctx, master, now, {
        start: 0.12,
        dur: 0.11,
        fStart: 560,
        fPeak: 820,
        fEnd: 690,
        f1: 1180,
        f2: 2450,
        tremoloHz: 24,
        tremoloDepth: 0.12,
        wobbleHz: 14,
        wobbleDepth: 18,
        rasp: 0.08,
        vol: 0.32,
      });
      this.emitSquawk(ctx, master, now, {
        start: 0.25,
        dur: 0.22,
        fStart: 690,
        fPeak: 1180,
        fEnd: 1020,
        f1: 1320,
        f2: 2780,
        tremoloHz: 18,
        tremoloDepth: 0.1,
        wobbleHz: 12,
        wobbleDepth: 22,
        rasp: 0.06,
        vol: 0.34,
      });

      this.emitCoinCascade(ctx, master, now, 0.18, 9, 1850, 0.095);
    } else {
      // Dungeon: Heroic golden treasure fanfare + proud chicken victory cluck + gold coin shower
      const notes = [
        { freq: 392.0, t: 0.0, dur: 0.24, vol: 0.18 },
        { freq: 523.25, t: 0.075, dur: 0.28, vol: 0.2 },
        { freq: 659.25, t: 0.15, dur: 0.32, vol: 0.22 },
        { freq: 783.99, t: 0.23, dur: 0.42, vol: 0.22 },
        { freq: 1046.5, t: 0.31, dur: 0.62, vol: 0.24 },
      ];
      for (const n of notes) {
        this.emitFanfareNote(ctx, master, n.freq, now + n.t, n.dur, n.vol, 'sawtooth', 2600);
        this.emitFanfareNote(ctx, master, n.freq * 0.5, now + n.t, n.dur, n.vol * 0.4, 'triangle', 1600);
      }

      // Proud joyful chicken victory cluck ("buck-BAWK!")
      this.emitSquawk(ctx, master, now, {
        start: 0.14,
        dur: 0.11,
        fStart: 500,
        fPeak: 740,
        fEnd: 620,
        f1: 1080,
        f2: 2250,
        tremoloHz: 22,
        tremoloDepth: 0.12,
        wobbleHz: 14,
        wobbleDepth: 16,
        rasp: 0.09,
        vol: 0.3,
      });
      this.emitSquawk(ctx, master, now, {
        start: 0.28,
        dur: 0.24,
        fStart: 620,
        fPeak: 1060,
        fEnd: 880,
        f1: 1240,
        f2: 2560,
        tremoloHz: 16,
        tremoloDepth: 0.1,
        wobbleHz: 11,
        wobbleDepth: 20,
        rasp: 0.07,
        vol: 0.34,
      });

      this.emitCoinCascade(ctx, master, now, 0.28, 10, 1650, 0.09);
    }
  }

  playGoldenEgg(theme: BgmTheme = this.currentTheme) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.duckBgm(2150, 0.18);
    const master = this.createLimiter(ctx, now);

    // Grand royal jackpot fanfare
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    const leadType: OscillatorType = theme === 'dungeon' ? 'sawtooth' : 'triangle';
    const cutoff = theme === 'dungeon' ? 2800 : 5400;
    chord.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      this.emitFanfareNote(ctx, master, freq, t, 0.72, 0.22, leadType, cutoff);
      this.emitFanfareNote(ctx, master, freq * 0.5, t, 0.65, 0.1, 'triangle', 1800);
    });

    // Final triumphant sustained crown chord
    [1046.5, 1318.51, 1567.98].forEach((freq) => {
      this.emitFanfareNote(ctx, master, freq, now + 0.52, 0.95, 0.18, 'triangle', 5800);
    });

    // Proud triumphant rooster victory crow ("cock-a-doodle-DOOO!")
    this.emitSquawk(ctx, master, now, {
      start: 0.16,
      dur: 0.12,
      fStart: 540,
      fPeak: 820,
      fEnd: 660,
      f1: 1120,
      f2: 2350,
      tremoloHz: 22,
      tremoloDepth: 0.12,
      wobbleHz: 14,
      wobbleDepth: 16,
      rasp: 0.08,
      vol: 0.34,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.3,
      dur: 0.12,
      fStart: 660,
      fPeak: 960,
      fEnd: 780,
      f1: 1200,
      f2: 2520,
      tremoloHz: 20,
      tremoloDepth: 0.1,
      wobbleHz: 12,
      wobbleDepth: 18,
      rasp: 0.08,
      vol: 0.36,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.44,
      dur: 0.42,
      fStart: 780,
      fPeak: 1280,
      fEnd: 980,
      f1: 1320,
      f2: 2780,
      tremoloHz: 14,
      tremoloDepth: 0.09,
      wobbleHz: 9,
      wobbleDepth: 20,
      rasp: 0.06,
      vol: 0.4,
    });

    // Big golden jackpot coin shower
    this.emitCoinCascade(ctx, master, now, 0.32, 16, 1950, 0.1);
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

  playBust() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Briefly duck BGM so the panicked chicken scream & roast sizzle pop clearly
    this.duckBgm(1750, 0.2);

    const master = this.createLimiter(ctx, now);

    // 1. Controlled furnace fire ignition WHOOOMPH + low punch (leaves headroom for chicken scream)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(155, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.32);
    subGain.gain.setValueAtTime(0.24, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(subGain).connect(master);
    sub.start(now);
    sub.stop(now + 0.38);

    const whooshLen = Math.floor(ctx.sampleRate * 0.62);
    const whooshBuf = ctx.createBuffer(1, whooshLen, ctx.sampleRate);
    const whooshData = whooshBuf.getChannelData(0);
    for (let i = 0; i < whooshLen; i++) {
      const env = Math.sin(Math.min(1, i / (whooshLen * 0.14)) * (Math.PI / 2)) *
        Math.pow(1 - i / whooshLen, 1.45);
      whooshData[i] = (Math.random() * 2 - 1) * env;
    }
    const whoosh = ctx.createBufferSource();
    whoosh.buffer = whooshBuf;
    const wFilter = ctx.createBiquadFilter();
    wFilter.type = 'bandpass';
    wFilter.Q.setValueAtTime(0.95, now);
    wFilter.frequency.setValueAtTime(180, now);
    wFilter.frequency.exponentialRampToValueAtTime(620, now + 0.1);
    wFilter.frequency.exponentialRampToValueAtTime(190, now + 0.6);
    const wGain = ctx.createGain();
    wGain.gain.setValueAtTime(0.28, now);
    wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    whoosh.connect(wFilter).connect(wGain).connect(master);
    whoosh.start(now);

    // 2. Main live-roast panicked chicken call: "BWAAAAAK!! BAWK! BAWK! kawk...!"
    this.emitSquawk(ctx, master, now, {
      start: 0.02,
      dur: 0.4,
      fStart: 520,
      fPeak: 1120,
      fEnd: 560,
      f1: 1100,
      f2: 2450,
      tremoloHz: 34,
      tremoloDepth: 0.24,
      wobbleHz: 22,
      wobbleDepth: 58,
      rasp: 0.34,
      vol: 0.52,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.44,
      dur: 0.14,
      fStart: 610,
      fPeak: 980,
      fEnd: 460,
      f1: 1020,
      f2: 2200,
      tremoloHz: 38,
      tremoloDepth: 0.26,
      wobbleHz: 28,
      wobbleDepth: 48,
      rasp: 0.32,
      vol: 0.44,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.6,
      dur: 0.13,
      fStart: 570,
      fPeak: 880,
      fEnd: 410,
      f1: 950,
      f2: 1980,
      tremoloHz: 40,
      tremoloDepth: 0.26,
      wobbleHz: 30,
      wobbleDepth: 44,
      rasp: 0.3,
      vol: 0.38,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.75,
      dur: 0.19,
      fStart: 510,
      fPeak: 720,
      fEnd: 260,
      f1: 820,
      f2: 1620,
      tremoloHz: 28,
      tremoloDepth: 0.22,
      wobbleHz: 18,
      wobbleDepth: 34,
      rasp: 0.28,
      vol: 0.3,
    });

    // 3. Crispy roasting sizzle (tshhhhh!) underneath the squawks and trailing out
    const sizStart = now + 0.18;
    const sizDur = 1.55;
    const sizLen = Math.floor(ctx.sampleRate * sizDur);
    const sizBuf = ctx.createBuffer(1, sizLen, ctx.sampleRate);
    const sizData = sizBuf.getChannelData(0);
    for (let i = 0; i < sizLen; i++) {
      const p = i / sizLen;
      const env = Math.min(1, p / 0.08) * Math.pow(1 - p, 1.35);
      const pop = Math.random() < 0.006 ? 2.2 : 1.0;
      sizData[i] = (Math.random() * 2 - 1) * env * pop;
    }
    const sizzle = ctx.createBufferSource();
    sizzle.buffer = sizBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(3600, sizStart);
    hp.frequency.exponentialRampToValueAtTime(5200, sizStart + sizDur);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.18, sizStart);
    sGain.gain.exponentialRampToValueAtTime(0.001, sizStart + sizDur);
    sizzle.connect(hp).connect(sGain).connect(master);
    sizzle.start(sizStart);

    // 4. Scattered hot charcoal crackle pops
    for (let i = 0; i < 10; i++) {
      const tPop = now + 0.3 + Math.random() * 1.25;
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
      popBp.frequency.setValueAtTime(2400 + Math.random() * 3400, tPop);
      popBp.Q.setValueAtTime(2.5, tPop);
      const popGain = ctx.createGain();
      popGain.gain.setValueAtTime(0.14 + Math.random() * 0.12, tPop);
      popGain.gain.exponentialRampToValueAtTime(0.001, tPop + 0.018);
      popSrc.connect(popBp).connect(popGain).connect(master);
      popSrc.start(tPop);
    }
  }

  playCrash() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Duck highway BGM briefly so horn, crash & chicken impact pop clearly
    this.duckBgm(1600, 0.2);

    const master = this.createLimiter(ctx, now);

    // 1. Short dual-tone warning car horn ("HONK!") just before collision
    const hornFilter = ctx.createBiquadFilter();
    hornFilter.type = 'lowpass';
    hornFilter.frequency.setValueAtTime(1650, now);
    const hornGain = ctx.createGain();
    hornGain.gain.setValueAtTime(0.001, now);
    hornGain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    hornGain.gain.setValueAtTime(0.1, now + 0.1);
    hornGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    hornFilter.connect(hornGain).connect(master);
    [392, 493.88].forEach((freq) => {
      const hOsc = ctx.createOscillator();
      hOsc.type = 'sawtooth';
      hOsc.frequency.setValueAtTime(freq, now);
      hOsc.connect(hornFilter);
      hOsc.start(now);
      hOsc.stop(now + 0.16);
    });

    // 2. Sharp tire screech leading into impact
    const screech = ctx.createOscillator();
    const sFilter = ctx.createBiquadFilter();
    const sGain = ctx.createGain();
    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(1520, now);
    screech.frequency.exponentialRampToValueAtTime(760, now + 0.17);
    sFilter.type = 'bandpass';
    sFilter.frequency.setValueAtTime(1320, now);
    sFilter.Q.setValueAtTime(5.5, now);
    sGain.gain.setValueAtTime(0.11, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    screech.connect(sFilter).connect(sGain).connect(master);
    screech.start(now);
    screech.stop(now + 0.19);

    // 3. Heavy metallic car crunch + deep impact thud
    const boomTime = now + 0.13;
    const bufferSize = Math.floor(ctx.sampleRate * 0.34);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'lowpass';
    nFilter.frequency.setValueAtTime(1750, boomTime);
    nFilter.frequency.exponentialRampToValueAtTime(150, boomTime + 0.32);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.3, boomTime);
    nGain.gain.exponentialRampToValueAtTime(0.001, boomTime + 0.34);
    noise.connect(nFilter).connect(nGain).connect(master);
    noise.start(boomTime);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(155, boomTime);
    sub.frequency.exponentialRampToValueAtTime(34, boomTime + 0.24);
    subGain.gain.setValueAtTime(0.34, boomTime);
    subGain.gain.exponentialRampToValueAtTime(0.001, boomTime + 0.26);
    sub.connect(subGain).connect(master);
    sub.start(boomTime);
    sub.stop(boomTime + 0.28);

    // 4. Scattered metallic debris / windshield glass tinkles
    for (let i = 0; i < 6; i++) {
      const tShard = boomTime + 0.05 + Math.random() * 0.28;
      const sOsc = ctx.createOscillator();
      const shGain = ctx.createGain();
      sOsc.type = 'triangle';
      const fBase = 2600 + Math.random() * 2800;
      sOsc.frequency.setValueAtTime(fBase, tShard);
      sOsc.frequency.exponentialRampToValueAtTime(fBase * 0.72, tShard + 0.06);
      shGain.gain.setValueAtTime(0.055 + Math.random() * 0.035, tShard);
      shGain.gain.exponentialRampToValueAtTime(0.001, tShard + 0.065);
      sOsc.connect(shGain).connect(master);
      sOsc.start(tShard);
      sOsc.stop(tShard + 0.07);
    }

    // 5. Abrupt startled chicken impact yelp ("SQWAAK-bonk! bawk?") — distinct from roast scream
    this.emitSquawk(ctx, master, now, {
      start: 0.14,
      dur: 0.16,
      fStart: 780,
      fPeak: 1480,
      fEnd: 920,
      f1: 1280,
      f2: 2780,
      tremoloHz: 46,
      tremoloDepth: 0.2,
      wobbleHz: 32,
      wobbleDepth: 65,
      rasp: 0.22,
      vol: 0.5,
    });
    this.emitSquawk(ctx, master, now, {
      start: 0.34,
      dur: 0.12,
      fStart: 640,
      fPeak: 720,
      fEnd: 320,
      f1: 900,
      f2: 1850,
      tremoloHz: 24,
      tremoloDepth: 0.22,
      wobbleHz: 16,
      wobbleDepth: 36,
      rasp: 0.2,
      vol: 0.3,
    });

    // 6. Soft comic dizzy-stars warble (matches the spinning yellow stars on impact)
    const dizzyNotes = [880, 698.46, 783.99, 523.25];
    dizzyNotes.forEach((freq, idx) => {
      const t = now + 0.48 + idx * 0.11;
      const dOsc = ctx.createOscillator();
      const dLfo = ctx.createOscillator();
      const dLfoGain = ctx.createGain();
      const dGain = ctx.createGain();
      dOsc.type = 'sine';
      dOsc.frequency.setValueAtTime(freq, t);
      dOsc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 0.12);
      dLfo.type = 'sine';
      dLfo.frequency.setValueAtTime(14, t);
      dLfoGain.gain.setValueAtTime(22, t);
      dLfo.connect(dLfoGain).connect(dOsc.frequency);
      dGain.gain.setValueAtTime(0.001, t);
      dGain.gain.linearRampToValueAtTime(0.075, t + 0.015);
      dGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      dOsc.connect(dGain).connect(master);
      dOsc.start(t);
      dLfo.start(t);
      dOsc.stop(t + 0.15);
      dLfo.stop(t + 0.15);
    });
  }
}

export const sound = new SoundEngine();
