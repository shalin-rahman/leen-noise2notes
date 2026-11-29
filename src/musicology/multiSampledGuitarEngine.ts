/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * High-Realism Steel-String Acoustic Dreadnought Guitar Engine.
 *
 * Uses coupled two-polarization Karplus-Strong physical waveguide modeling
 * (horizontal + slightly detuned vertical string vibration planes for organic
 * acoustic bloom), frequency-dependent bridge lowpass damping, pluck-position
 * comb filtering, transient plectrum/finger noise burst, dreadnought spruce body
 * formant filter bank (Helmholtz soundhole, top plate, mid-box scoop, bridge bite),
 * and a smooth velvet-diffused wooden chamber impulse response.
 */

export interface GuitarSampleZone {
  id: string;
  name: string;
  rootFreq: number;
  stringType: 'wound-bass' | 'wound-mid' | 'plain-treble';
  damping: number;
  brightness: number;
  pluckFraction: number;
  durationSec: number;
  buffer: AudioBuffer | null;
}

export interface GuitarPlayOptions {
  stringNumber?: number;
  sustainPedal?: boolean;
  isLegato?: boolean;
  legatoFromFreq?: number;
  pluckSoftness?: number; // 0 = crisp pick, 1 = warm thumb/finger
  startDelaySec?: number; // sample-accurate delay for strummed chords
  startTimeSec?: number;  // absolute AudioContext timestamp for lookahead scheduling
  vibratoDepthCents?: number; // optional expressive pitch vibrato depth in cents
  vibratoRateHz?: number;
}

interface ActiveGuitarVoice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  stopTime: number;
  lfo?: OscillatorNode;
}

export class MultiSampledGuitarEngine {
  private ctx: AudioContext | null = null;
  private sampleZones: GuitarSampleZone[] = [];
  private isInitialized: boolean = false;
  private masterGuitarGain: GainNode | null = null;
  private bodyConvolver: ConvolverNode | null = null;
  private dryGain: GainNode | null = null;
  private wetBodyGain: GainNode | null = null;
  private bodyEqNodes: BiquadFilterNode[] = [];
  private outputFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private destinationNode: AudioNode | null = null;
  private activeVoices: Set<ActiveGuitarVoice> = new Set();

  constructor() {
    // 11 closely spaced zones (max ±2 semitones pitch-shift -> preserves true string timbre)
    this.sampleZones = [
      { id: 'E2', name: 'Low E2', rootFreq: 82.41, stringType: 'wound-bass', damping: 0.34, brightness: 0.56, pluckFraction: 0.16, durationSec: 3.8, buffer: null },
      { id: 'Gs2', name: 'G#2', rootFreq: 103.83, stringType: 'wound-bass', damping: 0.35, brightness: 0.59, pluckFraction: 0.165, durationSec: 3.6, buffer: null },
      { id: 'C3', name: 'C3', rootFreq: 130.81, stringType: 'wound-mid', damping: 0.37, brightness: 0.63, pluckFraction: 0.17, durationSec: 3.4, buffer: null },
      { id: 'E3', name: 'E3', rootFreq: 164.81, stringType: 'wound-mid', damping: 0.38, brightness: 0.66, pluckFraction: 0.175, durationSec: 3.2, buffer: null },
      { id: 'Gs3', name: 'G#3', rootFreq: 207.65, stringType: 'wound-mid', damping: 0.40, brightness: 0.70, pluckFraction: 0.18, durationSec: 2.9, buffer: null },
      { id: 'B3', name: 'B3', rootFreq: 246.94, stringType: 'plain-treble', damping: 0.41, brightness: 0.73, pluckFraction: 0.19, durationSec: 2.7, buffer: null },
      { id: 'D4', name: 'D4', rootFreq: 293.66, stringType: 'plain-treble', damping: 0.42, brightness: 0.74, pluckFraction: 0.195, durationSec: 2.5, buffer: null },
      { id: 'F4', name: 'F4', rootFreq: 349.23, stringType: 'plain-treble', damping: 0.44, brightness: 0.74, pluckFraction: 0.20, durationSec: 2.3, buffer: null },
      { id: 'A4', name: 'A4', rootFreq: 440.00, stringType: 'plain-treble', damping: 0.46, brightness: 0.72, pluckFraction: 0.21, durationSec: 2.1, buffer: null },
      { id: 'C5', name: 'C5', rootFreq: 523.25, stringType: 'plain-treble', damping: 0.48, brightness: 0.70, pluckFraction: 0.21, durationSec: 1.9, buffer: null },
      { id: 'E5', name: 'E5', rootFreq: 659.25, stringType: 'plain-treble', damping: 0.50, brightness: 0.68, pluckFraction: 0.22, durationSec: 1.7, buffer: null },
    ];
  }

  public init(ctx: AudioContext, destinationNode?: AudioNode) {
    if (this.isInitialized && this.ctx === ctx) {
      if (destinationNode && this.destinationNode !== destinationNode && this.compressor) {
        try {
          this.compressor.disconnect();
        } catch {
          // Ignore disconnect errors if not previously connected
        }
        this.destinationNode = destinationNode;
        this.compressor.connect(destinationNode);
      }
      return;
    }

    this.ctx = ctx;
    this.destinationNode = destinationNode || ctx.destination;

    this.setupAcousticBus();
    this.renderAllSampleZones();
    this.isInitialized = true;
  }

  /**
   * Creates a warm, non-metallic wooden soundboard & intimate studio hall
   * Impulse Response (~0.92s) using filtered velvet-noise bursts so notes bloom naturally.
   */
  private createAcousticRoomIR(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.92);
    const ir = ctx.createBuffer(2, length, sampleRate);
    const L = ir.getChannelData(0);
    const R = ir.getChannelData(1);

    let lpL1 = 0;
    let lpR1 = 0;
    let lpL2 = 0;
    let lpR2 = 0;

    // Early close-mic acoustic soundboard & studio wall reflections
    const earlyTaps = [
      { ms: 0.0, ampL: 0.42, ampR: 0.40 },
      { ms: 3.1, ampL: 0.21, ampR: 0.14 },
      { ms: 6.4, ampL: -0.14, ampR: 0.20 },
      { ms: 11.2, ampL: 0.12, ampR: -0.13 },
      { ms: 17.8, ampL: 0.09, ampR: 0.11 },
      { ms: 26.5, ampL: -0.07, ampR: 0.08 },
      { ms: 37.0, ampL: 0.06, ampR: -0.06 },
    ];

    for (const tap of earlyTaps) {
      const idx = Math.floor(tap.ms * 0.001 * sampleRate);
      if (idx < length) {
        L[idx] += tap.ampL;
        R[idx] += tap.ampR;
      }
    }

    // Smooth diffused warm wooden room tail with progressive air damping
    for (let i = 1; i < length; i++) {
      const t = i / sampleRate;
      const env =
        (0.7 * Math.exp(-7.2 * t) + 0.3 * Math.exp(-3.9 * t)) *
        (1 - Math.exp(-160 * t));
      const nL = Math.random() * 2 - 1;
      const nR = Math.random() * 2 - 1;

      lpL1 += 0.24 * (nL - lpL1);
      lpR1 += 0.24 * (nR - lpR1);
      lpL2 += 0.16 * (lpL1 - lpL2);
      lpR2 += 0.16 * (lpR1 - lpR2);

      // Gentle cross-feed stereo warmth
      L[i] += (lpL2 * 0.85 + lpR2 * 0.15) * env * 0.11;
      R[i] += (lpR2 * 0.85 + lpL2 * 0.15) * env * 0.11;
    }

    return ir;
  }

  private setupAcousticBus() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    this.masterGuitarGain = this.ctx.createGain();
    this.masterGuitarGain.gain.setValueAtTime(1.0, now);

    // Dreadnought acoustic guitar body formant EQ bank
    // 1. Sub-rumble clean highpass (removes mud below 62Hz)
    const hpf = this.ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(62, now);
    hpf.Q.setValueAtTime(0.7, now);

    // 2. Helmholtz soundhole air resonance (~98Hz warm acoustic chest thump)
    const airResonance = this.ctx.createBiquadFilter();
    airResonance.type = 'peaking';
    airResonance.frequency.setValueAtTime(98, now);
    airResonance.Q.setValueAtTime(2.6, now);
    airResonance.gain.setValueAtTime(4.8, now);

    // 3. Spruce top-plate fundamental wood resonance (~195Hz)
    const topResonance = this.ctx.createBiquadFilter();
    topResonance.type = 'peaking';
    topResonance.frequency.setValueAtTime(195, now);
    topResonance.Q.setValueAtTime(2.1, now);
    topResonance.gain.setValueAtTime(3.6, now);

    // 4. Mid-boxiness scoop (~430Hz) — removes synthetic nasal cardboard tone
    const boxDip = this.ctx.createBiquadFilter();
    boxDip.type = 'peaking';
    boxDip.frequency.setValueAtTime(430, now);
    boxDip.Q.setValueAtTime(1.5, now);
    boxDip.gain.setValueAtTime(-3.8, now);

    // 5. Rosewood bridge saddle definition (~1750Hz)
    const bridgeBite = this.ctx.createBiquadFilter();
    bridgeBite.type = 'peaking';
    bridgeBite.frequency.setValueAtTime(1750, now);
    bridgeBite.Q.setValueAtTime(1.2, now);
    bridgeBite.gain.setValueAtTime(2.4, now);

    // 6. Natural wooden soundboard air shelf above 4.4kHz
    this.outputFilter = this.ctx.createBiquadFilter();
    this.outputFilter.type = 'lowpass';
    this.outputFilter.frequency.setValueAtTime(4800, now);
    this.outputFilter.Q.setValueAtTime(0.55, now);

    this.bodyEqNodes = [hpf, airResonance, topResonance, boxDip, bridgeBite, this.outputFilter];

    // Connect body EQ chain
    this.masterGuitarGain.connect(hpf);
    hpf.connect(airResonance);
    airResonance.connect(topResonance);
    topResonance.connect(boxDip);
    boxDip.connect(bridgeBite);
    bridgeBite.connect(this.outputFilter);

    // Dry / Warm Studio Room parallel blend
    this.dryGain = this.ctx.createGain();
    this.dryGain.gain.setValueAtTime(0.9, now);

    this.wetBodyGain = this.ctx.createGain();
    this.wetBodyGain.gain.setValueAtTime(0.24, now);

    this.bodyConvolver = this.ctx.createConvolver();
    this.bodyConvolver.buffer = this.createAcousticRoomIR(this.ctx);

    // Gentle acoustic mastering limiter/compressor
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.setValueAtTime(-14, now);
    this.compressor.knee.setValueAtTime(16, now);
    this.compressor.ratio.setValueAtTime(2.6, now);
    this.compressor.attack.setValueAtTime(0.012, now);
    this.compressor.release.setValueAtTime(0.18, now);

    this.outputFilter.connect(this.dryGain);
    this.outputFilter.connect(this.bodyConvolver);
    this.bodyConvolver.connect(this.wetBodyGain);

    this.dryGain.connect(this.compressor);
    this.wetBodyGain.connect(this.compressor);
    this.compressor.connect(this.destinationNode || this.ctx.destination);
  }

  /**
   * Adjusts subtle studio chamber bloom when Sustain Pedal is toggled.
   */
  public setSustainPedal(active: boolean) {
    if (!this.ctx || !this.wetBodyGain) return;
    const now = this.ctx.currentTime;
    this.wetBodyGain.gain.setTargetAtTime(active ? 0.34 : 0.24, now, 0.05);
  }

  /**
   * Smoothly damps all currently ringing acoustic guitar voices (pedal release / stop).
   */
  public dampAll(fadeSeconds: number = 0.07) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.activeVoices.forEach((voice) => {
      try {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
        voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSeconds);
        voice.source.stop(now + fadeSeconds + 0.02);
        if (voice.lfo) {
          voice.lfo.stop(now + fadeSeconds + 0.02);
        }
      } catch {
        // Ignore already-stopped nodes
      }
    });
    this.activeVoices.clear();
  }

  /**
   * Pre-renders each guitar zone using Coupled Dual-Polarization Waveguides:
   * - Horizontal mode (long warm sustain parallel to soundboard)
   * - Vertical mode (slightly detuned by ~0.22 Hz, faster initial energy transfer to top plate)
   * - Symmetric 3-tap bridge lowpass (no phase buzz) + gentle stiffness dispersion
   * - Organic plectrum transient noise excitation shaped by string gauge
   */
  private renderAllSampleZones() {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;

    for (const zone of this.sampleZones) {
      const numSamples = Math.floor(sampleRate * zone.durationSec);
      const buffer = this.ctx.createBuffer(2, numSamples, sampleRate);
      const leftChannel = buffer.getChannelData(0);
      const rightChannel = buffer.getChannelData(1);

      const f0 = zone.rootFreq;
      // Exact fractional period compensated for symmetric 1-sample loop filter group delay
      const exactPeriodH = sampleRate / f0 - 0.5;
      const exactPeriodV = sampleRate / (f0 * 1.0014) - 0.5; // slight coupled polarization detune (~2.4 cents)

      const delayLenH = Math.max(8, Math.floor(exactPeriodH));
      const fracH = exactPeriodH - delayLenH;

      const delayLenV = Math.max(8, Math.floor(exactPeriodV));
      const fracV = exactPeriodV - delayLenV;

      const delayH = new Float32Array(delayLenH + 2);
      const delayV = new Float32Array(delayLenV + 2);

      // Pluck-position comb filter (removes harmonics at integer multiples of pluckFraction)
      const pluckDelay = Math.max(2, Math.floor(delayLenH * zone.pluckFraction));
      const excLen = Math.max(delayLenH, delayLenV) + 2;
      const rawExc = new Float32Array(excLen);

      // Low-passed pink-ish noise burst representing pick/finger brushing across string
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      const noiseCut = 0.24 + zone.brightness * 0.42;
      let excLp = 0;

      for (let i = 0; i < excLen; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        const pink = b0 + b1 + b2 + white * 0.14;
        excLp = excLp + noiseCut * (pink - excLp);

        // Gentle Hann-tapered excitation avoids harsh high-frequency click
        const win = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (excLen - 1)));
        // Add subtle warm 1st + 2nd harmonic string displacement body
        const stringCurve =
          0.32 * Math.sin((2 * Math.PI * i) / exactPeriodH) +
          0.14 * Math.sin((4 * Math.PI * i) / exactPeriodH);
        rawExc[i] = excLp * (0.65 + 0.35 * win) + stringCurve;
      }

      // Normalize & apply pluck-position comb
      let maxSeed = 0.0001;
      for (let i = 0; i < delayLenH; i++) {
        const combIdx = i - pluckDelay;
        const val = combIdx >= 0 ? rawExc[i] - 0.62 * rawExc[combIdx] : rawExc[i];
        delayH[i] = val;
        maxSeed = Math.max(maxSeed, Math.abs(val));
      }
      for (let i = 0; i < delayLenV; i++) {
        const combIdx = i - pluckDelay;
        const val = combIdx >= 0 ? rawExc[i] - 0.48 * rawExc[combIdx] : rawExc[i];
        delayV[i] = val;
        maxSeed = Math.max(maxSeed, Math.abs(val));
      }

      const normScale = 0.78 / maxSeed;
      for (let i = 0; i < delayLenH; i++) delayH[i] *= normScale;
      for (let i = 0; i < delayLenV; i++) delayV[i] *= normScale * 0.72;

      // Frequency-compensated loop decay so bass strings sustain ~3.6s and treble ~1.8s
      const targetDecaySec =
        zone.stringType === 'wound-bass'
          ? 3.7
          : zone.stringType === 'wound-mid'
          ? 3.0
          : 2.2;
      const rhoH = Math.pow(0.001, 1 / (f0 * targetDecaySec));
      const rhoV = Math.pow(0.001, 1 / (f0 * (targetDecaySec * 0.58)));

      // Symmetric bridge filter blend (0 = bright, 0.48 = warm mellow wood)
      const c = zone.damping * 0.42;

      let ptrH = 0;
      let ptrV = 0;
      let prevFiltH = 0;
      let prevFiltV = 0;
      let prevRawH = 0;
      let prevRawV = 0;

      // 1-pole DC blocker state
      let dcOutL = 0;
      let dcOutR = 0;
      let dcPrevL = 0;
      let dcPrevR = 0;

      // Organic transient plectrum/finger click (first 4.5ms, filtered noise burst — NO sine beep)
      const pickSamples = Math.floor(sampleRate * 0.0045);
      let pickLp = 0;

      for (let i = 0; i < numSamples; i++) {
        // --- Horizontal Polarization Waveguide ---
        const nextH = (ptrH + 1) % delayLenH;
        const interpH = delayH[ptrH] * (1 - fracH) + delayH[nextH] * fracH;
        // True recursive 1-pole bridge lowpass (stores previous filtered output)
        const lpH = (1 - c) * interpH + c * prevFiltH;
        // Gentle 2nd-order warm string smoothing on very high partials
        const smoothH = 0.88 * lpH + 0.12 * prevRawH;
        const outH = rhoH * smoothH;
        prevFiltH = lpH;
        prevRawH = interpH;
        delayH[ptrH] = outH;
        ptrH = nextH;

        // --- Vertical Polarization Waveguide ---
        const nextV = (ptrV + 1) % delayLenV;
        const interpV = delayV[ptrV] * (1 - fracV) + delayV[nextV] * fracV;
        const lpV = (1 - c * 1.15) * interpV + c * 1.15 * prevFiltV;
        const smoothV = 0.85 * lpV + 0.15 * prevRawV;
        const outV = rhoV * smoothV;
        prevFiltV = lpV;
        prevRawV = interpV;
        delayV[ptrV] = outV;
        ptrV = nextV;

        // Combine coupled modes into natural stereo soundboard radiation
        let rawL = outH * 0.72 + outV * 0.34;
        let rawR = outH * 0.66 + outV * 0.40;

        // Subtle plectrum attack texture in first 4.5ms
        if (i < pickSamples) {
          const env = 1 - i / pickSamples;
          const n = Math.random() * 2 - 1;
          pickLp = pickLp + 0.32 * (n - pickLp);
          const pickSnap = pickLp * env * env * 0.14;
          rawL += pickSnap;
          rawR += pickSnap * 0.92;
        }

        // DC blocker
        dcOutL = rawL - dcPrevL + 0.9965 * dcOutL;
        dcOutR = rawR - dcPrevR + 0.9965 * dcOutR;
        dcPrevL = rawL;
        dcPrevR = rawR;

        let finalL = dcOutL;
        let finalR = dcOutR;

        // Smooth fade-out tail at very end of buffer
        if (i > numSamples - 2400) {
          const tail = (numSamples - i) / 2400;
          finalL *= tail;
          finalR *= tail;
        }

        // Soft saturation limiter (tanh-like curve prevents harsh digital clipping)
        leftChannel[i] = Math.tanh(finalL * 1.05) * 0.92;
        rightChannel[i] = Math.tanh(finalR * 1.05) * 0.92;
      }

      zone.buffer = buffer;
    }
  }

  /**
   * Finds the closest chromatic sample zone for a target frequency.
   */
  private findClosestZone(targetFreq: number): GuitarSampleZone {
    let closest = this.sampleZones[0];
    let minDiff = Infinity;

    for (const zone of this.sampleZones) {
      const semitoneDist = Math.abs(12 * Math.log2(targetFreq / zone.rootFreq));
      if (semitoneDist < minDiff) {
        minDiff = semitoneDist;
        closest = zone;
      }
    }

    return closest;
  }

  /**
   * Plays an acoustic guitar note using coupled waveguide samples,
   * dreadnought body formant EQ, natural decay envelope, optional sustain pedal,
   * and legato hammer-on/slide articulation.
   */
  public playNote(
    freq: number,
    durationSeconds: number = 1.4,
    volume: number = 0.78,
    stringNumberOrOptions?: number | GuitarPlayOptions
  ) {
    if (!this.ctx || !this.isInitialized) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const opts: GuitarPlayOptions =
      typeof stringNumberOrOptions === 'object' && stringNumberOrOptions !== null
        ? stringNumberOrOptions
        : { stringNumber: stringNumberOrOptions };

    const zone = this.findClosestZone(freq);
    if (!zone.buffer) return;

    // Sample-accurate scheduling with optional strum delay
    const baseStartTime = Math.max(this.ctx.currentTime, opts.startTimeSec ?? this.ctx.currentTime);
    const startTime = baseStartTime + Math.max(0, opts.startDelaySec ?? 0);
    const isSustain = Boolean(opts.sustainPedal);
    const isLegato = Boolean(opts.isLegato);
    const pluckSoftness = opts.pluckSoftness ?? 0.25;

    const targetRate = freq / zone.rootFreq;

    const source = this.ctx.createBufferSource();
    source.buffer = zone.buffer;

    if (isLegato && opts.legatoFromFreq && opts.legatoFromFreq > 20) {
      const semitoneJump = Math.abs(12 * Math.log2(freq / opts.legatoFromFreq));
      if (semitoneJump > 0.25 && semitoneJump <= 7) {
        // Smooth meend / hammer-on / slide pitch glide over 46ms
        const startRate = Math.max(0.25, opts.legatoFromFreq / zone.rootFreq);
        source.playbackRate.setValueAtTime(startRate, startTime);
        source.playbackRate.exponentialRampToValueAtTime(targetRate, startTime + 0.046);
      } else {
        source.playbackRate.setValueAtTime(targetRate, startTime);
      }
    } else {
      source.playbackRate.setValueAtTime(targetRate, startTime);
    }

    // Dynamic per-note acoustic tone shaping (fingerstyle warmth vs crisp pick)
    // High harmonics gently mellow out after initial pluck just like a real string
    const toneFilter = this.ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    const initialCutoff = isLegato
      ? 2150
      : Math.max(1950, Math.min(4800, 4450 - pluckSoftness * 1750 - Math.max(0, freq - 320) * 1.1));
    const sustainCutoff = Math.max(1050, initialCutoff * 0.54);
    toneFilter.frequency.setValueAtTime(initialCutoff, startTime);
    toneFilter.frequency.exponentialRampToValueAtTime(sustainCutoff, startTime + 0.42);
    toneFilter.Q.setValueAtTime(0.6, startTime);

    // Smooth, continuous acoustic guitar envelope with natural overlap ring-out
    const noteGain = this.ctx.createGain();
    const effectiveVol = Math.max(0.06, Math.min(1.0, volume)) * (isLegato ? 0.88 : 1.0);

    const effectiveDuration = isSustain
      ? Math.min(zone.durationSec * 1.15, Math.max(durationSeconds * 2.2, 2.6))
      : Math.min(zone.durationSec * 0.96, Math.max(0.55, durationSeconds * 1.38));

    const attackTime = isLegato ? 0.024 : 0.004;
    const releaseTail = isSustain ? 0.55 : 0.34;

    noteGain.gain.setValueAtTime(0.0001, startTime);
    noteGain.gain.linearRampToValueAtTime(effectiveVol, startTime + attackTime);
    noteGain.gain.exponentialRampToValueAtTime(
      effectiveVol * (isSustain ? 0.78 : 0.66),
      startTime + attackTime + effectiveDuration * 0.56
    );
    noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + effectiveDuration + releaseTail);

    // Legato skips initial pluck transient by starting 28ms into the buffer
    const startOffset = isLegato ? 0.028 : 0;

    // Delayed organic vibrato on expressive sustained notes
    let lfo: OscillatorNode | undefined;
    const vibratoCents = opts.vibratoDepthCents ?? 0;
    const stopTime = startTime + effectiveDuration + releaseTail + 0.06;

    if (vibratoCents > 0.5 && durationSeconds >= 0.46) {
      lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(opts.vibratoRateHz ?? 5.1, startTime);

      const vibStart = startTime + 0.14;
      const vibFull = Math.min(startTime + 0.42, startTime + effectiveDuration * 0.7);
      lfoGain.gain.setValueAtTime(0.0001, startTime);
      lfoGain.gain.setValueAtTime(0.0001, vibStart);
      lfoGain.gain.linearRampToValueAtTime(vibratoCents, vibFull);
      lfoGain.gain.linearRampToValueAtTime(vibratoCents * 0.4, stopTime - 0.04);

      lfo.connect(lfoGain);
      lfoGain.connect(source.detune);
      lfo.start(startTime);
      lfo.stop(stopTime);
    }

    source.connect(toneFilter);
    toneFilter.connect(noteGain);

    if (this.masterGuitarGain) {
      noteGain.connect(this.masterGuitarGain);
    }

    const voiceRecord: ActiveGuitarVoice = { source, gain: noteGain, stopTime, lfo };
    this.activeVoices.add(voiceRecord);
    source.onended = () => {
      this.activeVoices.delete(voiceRecord);
    };

    source.start(startTime, startOffset);
    source.stop(stopTime);
  }

  /**
   * Soft fingerstyle acoustic accompaniment chord brush underneath song melody.
   */
  public playAccompanimentChord(
    chordFrets: (number | 'x')[],
    durationSec: number = 1.6,
    sustainPedal: boolean = false,
    startTimeSec?: number
  ) {
    if (!this.ctx || !this.isInitialized) return;
    const baseMidis = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4

    let playedCount = 0;
    chordFrets.forEach((fret, stringIdx) => {
      if (fret === 'x') return;
      if (playedCount >= 4 && stringIdx >= 4) return;

      const noteMidi = baseMidis[stringIdx] + fret;
      const freq = 440 * Math.pow(2, (noteMidi - 69) / 12);
      const delaySec = playedCount * 0.022;
      const vol = playedCount === 0 ? 0.24 : 0.13;
      playedCount++;

      this.playNote(freq, durationSec, vol, {
        stringNumber: stringIdx + 1,
        sustainPedal,
        pluckSoftness: 0.78,
        startDelaySec: delaySec,
        startTimeSec,
      });
    });
  }

  /**
   * Beat-locked fingerstyle acoustic pattern step (Travis/ballad arpeggio or 3/4 waltz roll)
   * so accompaniment breathes continuously like a live guitarist behind the melody.
   */
  public playFingerstyleStep(
    chordFrets: (number | 'x')[],
    stepInBar: number,
    beatsPerBar: number,
    stepDurationSec: number,
    startTimeSec: number,
    sustainPedal: boolean = false
  ) {
    if (!this.ctx || !this.isInitialized) return;
    const baseMidis = [40, 45, 50, 55, 59, 64]; // low E (0) .. high E (5)

    const playableStrings: Array<{ stringIdx: number; freq: number }> = [];
    chordFrets.forEach((fret, stringIdx) => {
      if (fret === 'x') return;
      const noteMidi = baseMidis[stringIdx] + fret;
      playableStrings.push({
        stringIdx,
        freq: 440 * Math.pow(2, (noteMidi - 69) / 12),
      });
    });
    if (playableStrings.length === 0) return;

    const bass = playableStrings[0];
    const upper = playableStrings.slice(1);
    const pickUpper = (idxFromTop: number) => {
      if (upper.length === 0) return bass;
      return upper[Math.min(upper.length - 1, Math.max(0, idxFromTop))];
    };

    const ringDur = Math.max(0.65, stepDurationSec * (sustainPedal ? 3.2 : 2.1));

    if (beatsPerBar === 3 || beatsPerBar === 6) {
      // 3/4 or 6/8 warm waltz/dadra arpeggio: Bass -> Mid -> High -> Mid -> High -> Mid
      const s = stepInBar % 6;
      if (s === 0) {
        this.playNote(bass.freq, ringDur * 1.4, 0.24, {
          stringNumber: bass.stringIdx + 1,
          sustainPedal,
          pluckSoftness: 0.82,
          startTimeSec,
        });
        const top = pickUpper(upper.length - 1);
        if (top !== bass) {
          this.playNote(top.freq, ringDur, 0.1, {
            stringNumber: top.stringIdx + 1,
            sustainPedal,
            pluckSoftness: 0.86,
            startTimeSec: startTimeSec + 0.015,
          });
        }
      } else {
        const pattern = [0, 1, 2, 1, 2, 1];
        const chosen = pickUpper(Math.min(upper.length - 1, pattern[s]));
        this.playNote(chosen.freq, ringDur, s === 3 ? 0.14 : 0.11, {
          stringNumber: chosen.stringIdx + 1,
          sustainPedal,
          pluckSoftness: 0.85,
          startTimeSec,
        });
      }
      return;
    }

    // 4/4 soulful ballad fingerstyle on 8th-note steps (8 steps per bar)
    const s = stepInBar % 8;
    if (s === 0) {
      // Downbeat: warm thumb bass + soft treble pinch
      this.playNote(bass.freq, ringDur * 1.5, 0.24, {
        stringNumber: bass.stringIdx + 1,
        sustainPedal,
        pluckSoftness: 0.82,
        startTimeSec,
      });
      const high = pickUpper(upper.length - 1);
      if (high !== bass) {
        this.playNote(high.freq, ringDur, 0.1, {
          stringNumber: high.stringIdx + 1,
          sustainPedal,
          pluckSoftness: 0.88,
          startTimeSec: startTimeSec + 0.018,
        });
      }
    } else if (s === 2 || s === 6) {
      const target = pickUpper(s === 2 ? 0 : Math.max(0, upper.length - 2));
      this.playNote(target.freq, ringDur, 0.12, {
        stringNumber: target.stringIdx + 1,
        sustainPedal,
        pluckSoftness: 0.85,
        startTimeSec,
      });
    } else if (s === 4) {
      // Beat 3: alternating thumb bass (5th/4th string) or mid-chord warmth
      const altBass = upper.length > 2 ? upper[0] : bass;
      this.playNote(altBass.freq, ringDur * 1.2, 0.17, {
        stringNumber: altBass.stringIdx + 1,
        sustainPedal,
        pluckSoftness: 0.84,
        startTimeSec,
      });
    } else if (s === 5 || s === 7) {
      const sparkle = pickUpper(s === 5 ? upper.length - 1 : Math.max(0, upper.length - 2));
      this.playNote(sparkle.freq, ringDur * 0.9, 0.09, {
        stringNumber: sparkle.stringIdx + 1,
        sustainPedal,
        pluckSoftness: 0.88,
        startTimeSec,
      });
    }
  }

  /**
   * Full 6-string acoustic guitar chord strum for Chord Viewer & Fretboard clicks.
   */
  public strumChord(chordFrets: (number | 'x')[], strumDurationSec: number = 2.4, sustainPedal: boolean = false) {
    if (!this.ctx || !this.isInitialized) return;

    const baseMidis = [40, 45, 50, 55, 59, 64];

    chordFrets.forEach((fret, stringIdx) => {
      if (fret === 'x') return;

      const noteMidi = baseMidis[stringIdx] + fret;
      const freq = 440 * Math.pow(2, (noteMidi - 69) / 12);
      const delaySec = stringIdx * 0.024;
      const stringVol = 0.56 + (stringIdx <= 1 ? 0.09 : stringIdx >= 4 ? 0.03 : 0);

      this.playNote(freq, strumDurationSec, stringVol, {
        stringNumber: stringIdx + 1,
        sustainPedal,
        pluckSoftness: 0.38,
        startDelaySec: delaySec,
      });
    });
  }
}

export const multiSampledGuitar = new MultiSampledGuitarEngine();
