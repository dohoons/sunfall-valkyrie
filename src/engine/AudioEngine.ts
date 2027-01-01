export type MusicMode = 'title' | 'combat' | 'boss' | 'victory';

const LOCK_SCALE_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowpass: BiquadFilterNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous jet turbine nodes
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineNoise: AudioBufferSourceNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private muted = false;
  private volume = 0.75;
  private initialized = false;
  private musicMode: MusicMode = 'title';
  private stepTimer = 0;
  private stepIndex = 0;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 4;

      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = 20000;
      lowpass.Q.value = 0.8;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;

      lowpass.connect(compressor);
      compressor.connect(master);
      master.connect(ctx.destination);

      this.lowpass = lowpass;
      this.masterGain = master;

      // Build shared pink-ish noise buffer (2 seconds)
      const noiseLen = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < noiseLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
      }
      this.noiseBuffer = noiseBuf;

      // Build subtle canyon reverb impulse response
      const irLen = Math.floor(ctx.sampleRate * 1.15);
      const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const chData = irBuf.getChannelData(ch);
        for (let i = 0; i < irLen; i++) {
          const decay = Math.pow(1 - i / irLen, 2.8);
          chData[i] = (Math.random() * 2 - 1) * decay * 0.35;
        }
      }
      const reverb = ctx.createConvolver();
      reverb.buffer = irBuf;
      const reverbGain = ctx.createGain();
      reverbGain.gain.value = 0.24;
      reverb.connect(reverbGain);
      reverbGain.connect(lowpass);
      this.reverbNode = reverb;

      // Start continuous jet turbine hum
      this.initJetEngine(ctx, lowpass, noiseBuf);
      this.initialized = true;
    } catch {
      // Ignore if audio context is blocked by browser policy
    }
  }

  private initJetEngine(ctx: AudioContext, dest: AudioNode, noiseBuf: AudioBuffer): void {
    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.05;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 220;
    filter.Q.value = 1.4;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 72;

    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = 36;

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    noise.loop = true;

    const oscGain = ctx.createGain();
    oscGain.gain.value = 0.22;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.55;

    osc.connect(oscGain);
    sub.connect(oscGain);
    oscGain.connect(filter);
    noise.connect(noiseGain);
    noiseGain.connect(filter);
    filter.connect(engineGain);
    engineGain.connect(dest);

    osc.start();
    sub.start();
    noise.start();

    this.engineOsc = osc;
    this.engineSub = sub;
    this.engineNoise = noise;
    this.engineFilter = filter;
    this.engineGain = engineGain;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
    }
  }

  public setMusicMode(mode: MusicMode): void {
    this.musicMode = mode;
  }

  public update(dt: number, boostFactor: number, activeGameplay: boolean, timeScale: number): void {
    if (!this.ctx || !this.initialized || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Bullet-time lowpass sweep
    if (this.lowpass) {
      const targetCutoff = timeScale < 0.7 ? 560 : 19500;
      this.lowpass.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    }

    // Dynamic turbine pitch & roar
    if (this.engineGain && this.engineOsc && this.engineSub && this.engineFilter) {
      const baseVol = activeGameplay ? 0.085 + boostFactor * 0.09 : 0.032;
      this.engineGain.gain.setTargetAtTime(baseVol, now, 0.08);
      const pitch = (72 + boostFactor * 48) * (0.65 + timeScale * 0.35);
      this.engineOsc.frequency.setTargetAtTime(pitch, now, 0.07);
      this.engineSub.frequency.setTargetAtTime(pitch * 0.5, now, 0.07);
      this.engineFilter.frequency.setTargetAtTime(210 + boostFactor * 520, now, 0.08);
    }

    // Adaptive procedural soundtrack sequencer (16th-note pulse at ~126 BPM)
    const stepDur = this.musicMode === 'title' ? 0.55 : this.musicMode === 'boss' ? 0.115 : 0.125;
    this.stepTimer += dt;
    if (this.stepTimer >= stepDur) {
      this.stepTimer -= stepDur;
      this.triggerMusicStep(this.stepIndex++);
    }
  }

  private triggerMusicStep(step: number): void {
    if (!this.ctx || !this.lowpass) return;
    const now = this.ctx.currentTime;

    if (this.musicMode === 'title' || this.musicMode === 'victory') {
      // Warm cinematic Zimmer-style D-Dorian brass pad chord every 8 steps
      if (step % 8 === 0) {
        const chordIdx = Math.floor(step / 8) % 4;
        const chords = [
          [73.42, 110.0, 146.83, 220.0], // D5
          [65.41, 98.0, 130.81, 196.0],  // C5
          [58.27, 87.31, 116.54, 174.61], // Bb5
          [65.41, 110.0, 164.81, 220.0],  // A/C
        ];
        for (const freq of chords[chordIdx]) {
          this.playPadTone(freq, now, 4.4, 0.032);
        }
      }
      return;
    }

    const isBoss = this.musicMode === 'boss';
    const barStep = step % 16;
    const bar = Math.floor(step / 16) % 4;

    // 1. Driving cinematic bassline
    const bassRoots = isBoss ? [55.0, 58.27, 51.91, 49.0] : [73.42, 73.42, 65.41, 58.27];
    const root = bassRoots[bar];
    if (barStep % 2 === 0) {
      const accent = barStep === 0 || barStep === 6 || barStep === 12;
      const mult = barStep === 14 ? 1.5 : 1.0;
      this.playBassPulse(root * mult, now, 0.11, accent ? 0.11 : 0.065);
    }

    // 2. Taiko / Industrial percussion hits
    if (barStep === 0 || barStep === 8 || (isBoss && (barStep === 6 || barStep === 14))) {
      this.playTaikoKick(now, isBoss ? 0.24 : 0.18);
    }
    if (barStep === 4 || barStep === 12) {
      this.playSnareHit(now, isBoss ? 0.095 : 0.065);
    }

    // 3. Heroic Dorian arpeggio / Boss urgent brass swells
    if (!isBoss) {
      const arpScale = [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 392.0, 440.0];
      if (barStep % 2 === 0) {
        const note = arpScale[(barStep / 2 + bar * 2) % arpScale.length];
        this.playSynthPluck(note, now, 0.16, 0.036);
      }
    } else if (barStep === 0) {
      // Monumental low brass BWAHHM chord on downbeat
      this.playPadTone(root, now, 1.75, 0.075);
      this.playPadTone(root * 1.5, now, 1.75, 0.055);
      this.playPadTone(root * 2.0, now, 1.5, 0.04);
    }
  }

  private playPadTone(freq: number, start: number, dur: number, peak: number): void {
    if (!this.ctx || !this.lowpass) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, start);
    filter.frequency.linearRampToValueAtTime(980, start + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(280, start + dur);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + dur * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.lowpass);
    if (this.reverbNode) gain.connect(this.reverbNode);

    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private playBassPulse(freq: number, start: number, dur: number, peak: number): void {
    if (!this.ctx || !this.lowpass) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, start);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, start);
    filter.frequency.exponentialRampToValueAtTime(140, start + dur);
    gain.gain.setValueAtTime(peak, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.lowpass);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private playSynthPluck(freq: number, start: number, dur: number, peak: number): void {
    if (!this.ctx || !this.lowpass) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(peak, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(this.lowpass);
    if (this.reverbNode) gain.connect(this.reverbNode);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private playTaikoKick(start: number, peak: number): void {
    if (!this.ctx || !this.lowpass) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, start);
    osc.frequency.exponentialRampToValueAtTime(38, start + 0.14);
    gain.gain.setValueAtTime(peak, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(start);
    osc.stop(start + 0.2);
  }

  private playSnareHit(start: number, peak: number): void {
    if (!this.ctx || !this.lowpass || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1100;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peak, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.lowpass);
    src.start(start, Math.random() * 1.2, 0.1);
  }

  public playGun(kind: 'autocannon' | 'raillance' | 'shredder'): void {
    if (!this.ctx || !this.lowpass) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (kind === 'raillance') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1250, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (kind === 'shredder') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(240 + Math.random() * 35, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.06);
      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(360 + Math.random() * 45, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.055);
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    }

    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playLockPing(lockCount: number): void {
    if (!this.ctx || !this.lowpass) return;
    const now = this.ctx.currentTime;
    const freq = LOCK_SCALE_HZ[Math.min(lockCount - 1, LOCK_SCALE_HZ.length - 1)] ?? 1046.5;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.setValueAtTime(freq * 1.25, now + 0.032);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public playMissileSalvo(count: number): void {
    if (!this.ctx || !this.lowpass || !this.noiseBuffer) return;
    const n = Math.min(6, Math.max(1, count));
    for (let i = 0; i < n; i++) {
      const start = this.ctx.currentTime + i * 0.042;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, start);
      bp.frequency.exponentialRampToValueAtTime(420, start + 0.24);
      bp.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.13, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.26);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.lowpass);
      if (this.reverbNode) gain.connect(this.reverbNode);
      src.start(start, Math.random(), 0.28);
    }
  }

  public playExplosion(scale = 1.0): void {
    if (!this.ctx || !this.lowpass || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = Math.min(1.4, 0.42 + scale * 0.34);

    // Noise blast
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + dur);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(Math.min(0.42, 0.22 * scale), now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(lp);
    lp.connect(nGain);
    nGain.connect(this.lowpass);
    if (this.reverbNode) nGain.connect(this.reverbNode);
    src.start(now, Math.random() * 0.5, dur + 0.05);

    // Sub-bass impact drop
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + dur * 0.75);
    sGain.gain.setValueAtTime(Math.min(0.45, 0.25 * scale), now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.8);
    sub.connect(sGain);
    sGain.connect(this.lowpass);
    sub.start(now);
    sub.stop(now + dur);
  }

  public playBarrelRoll(): void {
    if (!this.ctx || !this.lowpass || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(360, now);
    bp.frequency.exponentialRampToValueAtTime(1850, now + 0.16);
    bp.frequency.exponentialRampToValueAtTime(320, now + 0.34);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.lowpass);
    src.start(now, 0.1, 0.38);
  }

  public playPerfectDodge(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Dramatic time-dilation drop bypassed around lowpass so it sounds razor-crisp
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.45);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.55);

    const chime = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(880, now);
    chime.frequency.exponentialRampToValueAtTime(1760, now + 0.25);
    cGain.gain.setValueAtTime(0.14, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    chime.connect(cGain);
    cGain.connect(this.masterGain);
    chime.start(now);
    chime.stop(now + 0.34);
  }

  public playSolarNova(): void {
    if (!this.ctx || !this.lowpass) return;
    const now = this.ctx.currentTime;
    this.playExplosion(2.2);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.2);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.9);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    osc.connect(gain);
    gain.connect(this.lowpass);
    if (this.reverbNode) gain.connect(this.reverbNode);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  public playPlayerHit(shielded: boolean): void {
    if (!this.ctx || !this.lowpass) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = shielded ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(shielded ? 640 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(shielded ? 220 : 48, now + 0.18);
    gain.gain.setValueAtTime(shielded ? 0.18 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playBossCharge(): void {
    if (!this.ctx || !this.lowpass) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(740, now + 1.45);
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 1.35);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(now);
    osc.stop(now + 1.55);
  }

  public playBossLaser(): void {
    if (!this.ctx || !this.lowpass || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(78, now);
    osc.frequency.linearRampToValueAtTime(52, now + 1.8);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(now);
    osc.stop(now + 1.95);
  }

  public playCommsChirp(): void {
    if (!this.ctx || !this.lowpass) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, now);
    osc.frequency.setValueAtTime(1960, now + 0.04);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.lowpass);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}
