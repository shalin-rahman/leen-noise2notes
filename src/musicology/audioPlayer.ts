/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { NotationNote, pitchToFrequency } from './swaraCalculator';
import { getGuitarChordVoicing, transposeChordSymbol } from './chordAnalyzer';
import { multiSampledGuitar, GuitarPlayOptions } from './multiSampledGuitarEngine';
import { rhythmSynth, RhythmStyle } from './rhythmEngine';

export type InstrumentTimbre = 'guitar' | 'harmonium' | 'piano' | 'flute';
export type IntervalPlayMode = 'harmony' | 'shift';
export type { RhythmStyle };

export interface PlaybackIntervalOption {
  semitones: number;
  shortLabel: string;
  label: string;
  swaraHint: string;
}

export const PLAYBACK_INTERVALS: PlaybackIntervalOption[] = [
  { semitones: -12, shortLabel: '-8va', label: 'Lower Octave (-12)', swaraHint: '.Sa' },
  { semitones: -7, shortLabel: '-P5', label: 'Lower 5th (-7)', swaraHint: '.Pa' },
  { semitones: -5, shortLabel: '-P4', label: 'Lower 4th (-5)', swaraHint: '.Ma' },
  { semitones: 0, shortLabel: '1:1', label: 'Unison (0 · Original)', swaraHint: 'Sa' },
  { semitones: 1, shortLabel: 'm2', label: 'Minor 2nd (+1)', swaraHint: 'ঋ' },
  { semitones: 2, shortLabel: 'M2', label: 'Major 2nd (+2)', swaraHint: 'র' },
  { semitones: 3, shortLabel: 'm3', label: 'Minor 3rd (+3)', swaraHint: 'জ্ঞ' },
  { semitones: 4, shortLabel: 'M3', label: 'Major 3rd (+4)', swaraHint: 'গ' },
  { semitones: 5, shortLabel: 'P4', label: 'Perfect 4th (+5)', swaraHint: 'ম' },
  { semitones: 6, shortLabel: 'TT', label: 'Tritone (+6)', swaraHint: 'হ্ম' },
  { semitones: 7, shortLabel: 'P5', label: 'Perfect 5th (+7)', swaraHint: 'প' },
  { semitones: 8, shortLabel: 'm6', label: 'Minor 6th (+8)', swaraHint: 'দ' },
  { semitones: 9, shortLabel: 'M6', label: 'Major 6th (+9)', swaraHint: 'ধ' },
  { semitones: 10, shortLabel: 'm7', label: 'Minor 7th (+10)', swaraHint: 'ণ' },
  { semitones: 11, shortLabel: 'M7', label: 'Major 7th (+11)', swaraHint: 'ন' },
  { semitones: 12, shortLabel: '+8va', label: 'Octave (+12)', swaraHint: "সা'" },
];

export interface PlaybackState {
  isPlaying: boolean;
  currentNoteIndex: number | null;
  totalNotes: number;
  tempo: number;
  noteStartTimeMs: number | null;
  noteDurationMs: number | null;
  activeFrequencyHz: number | null;
  activeHarmonyFrequencyHz: number | null;
  activeRootKey: string;
  sustainPedal: boolean;
  legatoMode: boolean;
  rhythmEnabled: boolean;
  rhythmStyle: RhythmStyle;
  intervalSemitones: number;
  intervalMode: IntervalPlayMode;
}

export interface TonePlayOptions {
  sustainPedal?: boolean;
  isLegato?: boolean;
  legatoFromPitch?: number;
  volume?: number;
  startTimeSec?: number;
  vibratoDepthCents?: number;
  pluckSoftness?: number;
  octaveShiftSemitones?: number;
  suppressActiveFreqUpdate?: boolean;
}

type PlaybackListener = (state: PlaybackState) => void;

interface ActiveSynthVoice {
  gain: GainNode;
  sources: Array<OscillatorNode | AudioBufferSourceNode>;
}

class AudioSynthesizer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private synthDryGain: GainNode | null = null;
  private synthWetGain: GainNode | null = null;
  private synthConvolver: ConvolverNode | null = null;
  private synthCompressor: DynamicsCompressorNode | null = null;
  private breathNoiseBuffer: AudioBuffer | null = null;

  private isPlaying: boolean = false;
  private schedulerIntervalId: number | null = null;
  private uiTimerIds: Set<number> = new Set();
  private currentNoteIndex: number | null = null;
  private currentNotes: NotationNote[] = [];
  private currentTempo: number = 90;
  private noteStartTimeMs: number | null = null;
  private noteDurationMs: number | null = null;
  private activeFrequencyHz: number | null = null;
  private activeHarmonyFrequencyHz: number | null = null;
  private activeRootKey: string = 'C';
  private activeSongOctaveShift: number = 0;
  private sustainPedal: boolean = false;
  private legatoMode: boolean = false;
  private rhythmEnabled: boolean = false;
  private rhythmStyle: RhythmStyle = 'acoustic';
  private activeTimeSignature: string = '4/4';
  private intervalSemitones: number = 0;
  private intervalMode: IntervalPlayMode = 'harmony';
  private activeSynthVoices: Set<ActiveSynthVoice> = new Set();
  private listeners: Set<PlaybackListener> = new Set();

  /**
   * Computes a uniform per-song octave adjustment so songs in higher root keys
   * (e.g. A or E) that already use Mandra notes don't get double-dropped into bass mud,
   * while high songs still settle warmly into the singing instrumental lead register.
   */
  private computeSongOctaveShift(
    notes: NotationNote[],
    rootKey: string,
    timbre: InstrumentTimbre
  ): number {
    if (!notes || notes.length === 0) return 0;
    const rawFreqs = notes
      .map((n) => pitchToFrequency(n.pitch, rootKey))
      .sort((a, b) => a - b);
    const medianFreq = rawFreqs[Math.floor(rawFreqs.length / 2)];

    if (timbre === 'guitar') {
      if (medianFreq > 455) return -12;
      if (medianFreq < 172) return 12;
      return 0;
    }

    if (timbre === 'flute') {
      if (medianFreq < 250) return 12;
      if (medianFreq > 780) return -12;
      return 0;
    }

    // Piano & Harmonium
    if (medianFreq < 185) return 12;
    if (medianFreq > 640) return -12;
    return 0;
  }

  /**
   * Resolves frequency for a pitch with smart register safety.
   */
  private getEffectiveFrequency(
    pitch: number,
    rootKey: string,
    timbre: InstrumentTimbre,
    explicitOctaveShift?: number
  ): number {
    const rawFreq = pitchToFrequency(pitch, rootKey);
    if (typeof explicitOctaveShift === 'number') {
      return rawFreq * Math.pow(2, explicitOctaveShift / 12);
    }

    if (timbre === 'guitar') {
      // Single-note clicks: keep Mandra notes rich unless very high soprano
      if (rawFreq > 560) return rawFreq * 0.5;
      if (rawFreq < 130) return rawFreq * 2;
      const rootFreq = pitchToFrequency(0, rootKey);
      return pitch >= 0 && rootFreq >= 390 ? rawFreq * 0.5 : rawFreq;
    }

    return rawFreq;
  }

  private createStudioHallIR(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 1.05);
    const ir = ctx.createBuffer(2, length, sampleRate);
    const L = ir.getChannelData(0);
    const R = ir.getChannelData(1);

    let lpL = 0;
    let lpR = 0;
    const taps = [
      { ms: 0, aL: 0.42, aR: 0.40 },
      { ms: 9.5, aL: 0.22, aR: -0.18 },
      { ms: 18.2, aL: -0.15, aR: 0.21 },
      { ms: 31.0, aL: 0.12, aR: 0.11 },
      { ms: 46.5, aL: -0.09, aR: 0.10 },
    ];
    for (const tap of taps) {
      const idx = Math.floor(tap.ms * 0.001 * sampleRate);
      if (idx < length) {
        L[idx] += tap.aL;
        R[idx] += tap.aR;
      }
    }

    for (let i = 1; i < length; i++) {
      const t = i / sampleRate;
      const env =
        (0.65 * Math.exp(-5.8 * t) + 0.35 * Math.exp(-3.1 * t)) *
        (1 - Math.exp(-120 * t));
      const nL = Math.random() * 2 - 1;
      const nR = Math.random() * 2 - 1;
      lpL += 0.2 * (nL - lpL);
      lpR += 0.2 * (nR - lpR);
      L[i] += (lpL * 0.84 + lpR * 0.16) * env * 0.11;
      R[i] += (lpR * 0.84 + lpL * 0.16) * env * 0.11;
    }

    return ir;
  }

  private initContext() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.ctx && !this.analyser) {
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.78;
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx && !this.synthCompressor) {
      const now = this.ctx.currentTime;
      this.synthCompressor = this.ctx.createDynamicsCompressor();
      this.synthCompressor.threshold.setValueAtTime(-15, now);
      this.synthCompressor.knee.setValueAtTime(16, now);
      this.synthCompressor.ratio.setValueAtTime(2.5, now);
      this.synthCompressor.attack.setValueAtTime(0.01, now);
      this.synthCompressor.release.setValueAtTime(0.2, now);
      this.synthCompressor.connect(this.analyser || this.ctx.destination);

      this.synthDryGain = this.ctx.createGain();
      this.synthDryGain.gain.setValueAtTime(0.84, now);
      this.synthDryGain.connect(this.synthCompressor);

      this.synthWetGain = this.ctx.createGain();
      this.synthWetGain.gain.setValueAtTime(this.sustainPedal ? 0.36 : 0.26, now);

      this.synthConvolver = this.ctx.createConvolver();
      this.synthConvolver.buffer = this.createStudioHallIR(this.ctx);
      this.synthConvolver.connect(this.synthWetGain);
      this.synthWetGain.connect(this.synthCompressor);
    }

    if (this.ctx && (!this.breathNoiseBuffer || this.breathNoiseBuffer.sampleRate !== this.ctx.sampleRate)) {
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.96 * b0 + w * 0.08;
        d[i] = b0 + w * 0.12;
      }
      this.breathNoiseBuffer = buf;
    }

    if (this.ctx) {
      multiSampledGuitar.init(this.ctx, this.analyser || this.ctx.destination);
      multiSampledGuitar.setSustainPedal(this.sustainPedal);
      rhythmSynth.init(this.ctx, this.analyser || this.ctx.destination);
    }
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public setSustainPedal(enabled: boolean) {
    this.sustainPedal = enabled;
    multiSampledGuitar.setSustainPedal(enabled);
    if (this.ctx && this.synthWetGain) {
      this.synthWetGain.gain.setTargetAtTime(enabled ? 0.36 : 0.26, this.ctx.currentTime, 0.05);
    }
    if (!enabled) {
      multiSampledGuitar.dampAll(0.09);
      this.dampSynthVoices(0.09);
    }
    this.notify();
  }

  public getSustainPedal(): boolean {
    return this.sustainPedal;
  }

  public setLegatoMode(enabled: boolean) {
    this.legatoMode = enabled;
    this.notify();
  }

  public getLegatoMode(): boolean {
    return this.legatoMode;
  }

  public setRhythmEnabled(enabled: boolean) {
    this.rhythmEnabled = enabled;
    this.notify();
  }

  public getRhythmEnabled(): boolean {
    return this.rhythmEnabled;
  }

  public setRhythmStyle(style: RhythmStyle) {
    this.rhythmStyle = style;
    this.notify();
  }

  public getRhythmStyle(): RhythmStyle {
    return this.rhythmStyle;
  }

  public setTimeSignature(timeSignature?: string) {
    if (timeSignature) {
      this.activeTimeSignature = timeSignature;
    }
  }

  public setIntervalSemitones(semitones: number) {
    const clamped = Math.max(-24, Math.min(24, Math.round(semitones)));
    this.intervalSemitones = clamped;
    this.notify();
  }

  public getIntervalSemitones(): number {
    return this.intervalSemitones;
  }

  public setIntervalMode(mode: IntervalPlayMode) {
    this.intervalMode = mode;
    this.notify();
  }

  public getIntervalMode(): IntervalPlayMode {
    return this.intervalMode;
  }

  public setLiveTempo(tempoBpm: number) {
    const clamped = Math.max(30, Math.min(240, Math.round(tempoBpm)));
    this.currentTempo = clamped;
    this.notify();
  }

  private clearUiTimers() {
    this.uiTimerIds.forEach((id) => window.clearTimeout(id));
    this.uiTimerIds.clear();
  }

  private dampSynthVoices(fadeSec: number = 0.08) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.activeSynthVoices.forEach((voice) => {
      try {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
        voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
        voice.sources.forEach((src) => {
          try {
            src.stop(now + fadeSec + 0.02);
          } catch {
            // Ignore already-stopped source
          }
        });
      } catch {
        // Ignore already-stopped nodes
      }
    });
    this.activeSynthVoices.clear();
  }

  private buildState(): PlaybackState {
    return {
      isPlaying: this.isPlaying,
      currentNoteIndex: this.currentNoteIndex,
      totalNotes: this.currentNotes.length,
      tempo: this.currentTempo,
      noteStartTimeMs: this.noteStartTimeMs,
      noteDurationMs: this.noteDurationMs,
      activeFrequencyHz: this.activeFrequencyHz,
      activeHarmonyFrequencyHz: this.activeHarmonyFrequencyHz,
      activeRootKey: this.activeRootKey,
      sustainPedal: this.sustainPedal,
      legatoMode: this.legatoMode,
      rhythmEnabled: this.rhythmEnabled,
      rhythmStyle: this.rhythmStyle,
      intervalSemitones: this.intervalSemitones,
      intervalMode: this.intervalMode,
    };
  }

  public subscribe(listener: PlaybackListener) {
    this.listeners.add(listener);
    listener(this.buildState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(tempo?: number) {
    if (typeof tempo === 'number') {
      this.currentTempo = tempo;
    }
    const state = this.buildState();
    this.listeners.forEach((l) => l(state));
  }

  public playGuitarPluck(
    freq: number,
    durationSeconds: number = 1.6,
    volume: number = 0.75,
    stringNumberOrOptions?: number | GuitarPlayOptions
  ) {
    this.initContext();
    if (!this.ctx) return;
    multiSampledGuitar.playNote(freq, durationSeconds, volume, stringNumberOrOptions);
  }

  public playChordStrum(chordSymbol: string, strumDurationSeconds: number = 2.2) {
    this.initContext();
    if (!this.ctx) return;
    const chord = getGuitarChordVoicing(chordSymbol);
    if (!chord) return;
    multiSampledGuitar.strumChord(chord.frets, strumDurationSeconds, this.sustainPedal);
  }

  private routeToSynthBus(node: AudioNode) {
    if (!this.ctx) return;
    if (this.synthDryGain && this.synthConvolver) {
      node.connect(this.synthDryGain);
      node.connect(this.synthConvolver);
    } else {
      node.connect(this.analyser || this.ctx.destination);
    }
  }

  /**
   * Plays an expressive warm tone on the selected timbre with optional
   * sample-accurate scheduling, delayed vibrato, and studio room reverb.
   */
  public playTone(
    pitch: number,
    durationSeconds: number = 0.6,
    rootKey: string = 'C',
    timbre: InstrumentTimbre = 'guitar',
    options?: TonePlayOptions
  ) {
    try {
      this.initContext();
      if (!this.ctx) return;

      const freq = this.getEffectiveFrequency(pitch, rootKey, timbre, options?.octaveShiftSemitones);
      const voiceVolume = options?.volume ?? 0.84;

      if (!options?.suppressActiveFreqUpdate && voiceVolume >= 0.65) {
        this.activeFrequencyHz = freq;
        this.activeRootKey = rootKey;
      }

      const useSustain = options?.sustainPedal ?? this.sustainPedal;
      const useLegato = options?.isLegato ?? this.legatoMode;
      const legatoFromFreq =
        useLegato && options?.legatoFromPitch !== undefined
          ? this.getEffectiveFrequency(
              options.legatoFromPitch,
              rootKey,
              timbre,
              options?.octaveShiftSemitones
            )
          : undefined;

      if (timbre === 'guitar') {
        const baseDur = Math.max(0.5, durationSeconds * (useLegato ? 1.48 : 1.28));
        this.playGuitarPluck(freq, baseDur, voiceVolume, {
          sustainPedal: useSustain,
          isLegato: useLegato,
          legatoFromFreq,
          pluckSoftness: options?.pluckSoftness ?? 0.24,
          startTimeSec: options?.startTimeSec,
          vibratoDepthCents: options?.vibratoDepthCents,
        });
        return;
      }

      const startTime = Math.max(this.ctx.currentTime, options?.startTimeSec ?? this.ctx.currentTime);
      const masterGain = this.ctx.createGain();
      this.routeToSynthBus(masterGain);

      const effectiveDuration = useSustain
        ? Math.max(durationSeconds * 2.1, 1.55)
        : Math.max(0.32, durationSeconds * 1.12);
      const startFreq = legatoFromFreq && legatoFromFreq > 20 ? legatoFromFreq : freq;
      const gainScale = Math.max(0.15, Math.min(1.15, voiceVolume / 0.84));
      const vibratoDepth = options?.vibratoDepthCents ?? 0;

      if (timbre === 'harmonium') {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const osc3 = this.ctx.createOscillator();
        const oscSub = this.ctx.createOscillator();

        const gain1 = this.ctx.createGain();
        const gain2 = this.ctx.createGain();
        const gain3 = this.ctx.createGain();
        const gainSub = this.ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        osc3.type = 'triangle';
        oscSub.type = 'sine';

        osc1.frequency.setValueAtTime(startFreq, startTime);
        osc2.frequency.setValueAtTime(startFreq * 1.0024, startTime);
        osc3.frequency.setValueAtTime(startFreq * 0.9985, startTime);
        oscSub.frequency.setValueAtTime(startFreq * 0.5, startTime);

        if (useLegato && startFreq !== freq) {
          osc1.frequency.exponentialRampToValueAtTime(freq, startTime + 0.045);
          osc2.frequency.exponentialRampToValueAtTime(freq * 1.0024, startTime + 0.045);
          osc3.frequency.exponentialRampToValueAtTime(freq * 0.9985, startTime + 0.045);
          oscSub.frequency.exponentialRampToValueAtTime(freq * 0.5, startTime + 0.045);
        }

        gain1.gain.setValueAtTime(0.16, startTime);
        gain2.gain.setValueAtTime(0.13, startTime);
        gain3.gain.setValueAtTime(0.26, startTime);
        gainSub.gain.setValueAtTime(0.11, startTime);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1650, startTime);
        filter.Q.setValueAtTime(1.2, startTime);

        osc1.connect(gain1);
        osc2.connect(gain2);
        osc3.connect(gain3);
        oscSub.connect(gainSub);

        gain1.connect(filter);
        gain2.connect(filter);
        gain3.connect(filter);
        gainSub.connect(filter);
        filter.connect(masterGain);

        const attack = useLegato ? 0.075 : 0.045;
        const releaseEnd = startTime + effectiveDuration + (useSustain ? 0.35 : 0.18);
        masterGain.gain.setValueAtTime(0.0001, startTime);
        masterGain.gain.exponentialRampToValueAtTime(0.42 * gainScale, startTime + attack);
        masterGain.gain.linearRampToValueAtTime(0.35 * gainScale, startTime + effectiveDuration * 0.72);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

        const sources: Array<OscillatorNode | AudioBufferSourceNode> = [osc1, osc2, osc3, oscSub];
        if (vibratoDepth > 0.5 && durationSeconds >= 0.45) {
          const lfo = this.ctx.createOscillator();
          const lfoGain = this.ctx.createGain();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(4.6, startTime);
          lfoGain.gain.setValueAtTime(0.0001, startTime);
          lfoGain.gain.linearRampToValueAtTime(Math.min(5, vibratoDepth), startTime + 0.25);
          lfo.connect(lfoGain);
          lfoGain.connect(osc1.detune);
          lfoGain.connect(osc2.detune);
          lfoGain.connect(osc3.detune);
          lfo.start(startTime);
          lfo.stop(releaseEnd + 0.05);
          sources.push(lfo);
        }

        const voice: ActiveSynthVoice = { gain: masterGain, sources };
        this.activeSynthVoices.add(voice);
        osc1.onended = () => this.activeSynthVoices.delete(voice);

        osc1.start(startTime);
        osc2.start(startTime);
        osc3.start(startTime);
        oscSub.start(startTime);

        osc1.stop(releaseEnd + 0.05);
        osc2.stop(releaseEnd + 0.05);
        osc3.stop(releaseEnd + 0.05);
        oscSub.stop(releaseEnd + 0.05);
      } else if (timbre === 'piano') {
        // Multi-harmonic studio grand / felt piano with hammer brightness decay & unison chorus
        const oscFundL = this.ctx.createOscillator();
        const oscFundR = this.ctx.createOscillator();
        const oscBody = this.ctx.createOscillator();
        const oscHarm2 = this.ctx.createOscillator();
        const oscHarm3 = this.ctx.createOscillator();

        oscFundL.type = 'triangle';
        oscFundR.type = 'triangle';
        oscBody.type = 'sine';
        oscHarm2.type = 'sine';
        oscHarm3.type = 'sine';

        oscFundL.frequency.setValueAtTime(startFreq * 0.9991, startTime);
        oscFundR.frequency.setValueAtTime(startFreq * 1.0009, startTime);
        oscBody.frequency.setValueAtTime(startFreq, startTime);
        oscHarm2.frequency.setValueAtTime(startFreq * 2, startTime);
        oscHarm3.frequency.setValueAtTime(startFreq * 3.001, startTime);

        if (useLegato && startFreq !== freq) {
          oscFundL.frequency.exponentialRampToValueAtTime(freq * 0.9991, startTime + 0.032);
          oscFundR.frequency.exponentialRampToValueAtTime(freq * 1.0009, startTime + 0.032);
          oscBody.frequency.exponentialRampToValueAtTime(freq, startTime + 0.032);
          oscHarm2.frequency.exponentialRampToValueAtTime(freq * 2, startTime + 0.032);
          oscHarm3.frequency.exponentialRampToValueAtTime(freq * 3.001, startTime + 0.032);
        }

        const gFundL = this.ctx.createGain();
        const gFundR = this.ctx.createGain();
        const gBody = this.ctx.createGain();
        const gHarm2 = this.ctx.createGain();
        const gHarm3 = this.ctx.createGain();

        gFundL.gain.setValueAtTime(0.32, startTime);
        gFundR.gain.setValueAtTime(0.32, startTime);
        gBody.gain.setValueAtTime(0.36, startTime);
        gHarm2.gain.setValueAtTime(0.19, startTime);
        gHarm3.gain.setValueAtTime(0.075, startTime);
        // Upper overtones decay naturally faster than the fundamental
        gHarm2.gain.exponentialRampToValueAtTime(0.03, startTime + Math.max(0.3, effectiveDuration * 0.7));
        gHarm3.gain.exponentialRampToValueAtTime(0.005, startTime + Math.max(0.18, effectiveDuration * 0.4));

        const pianoFilter = this.ctx.createBiquadFilter();
        pianoFilter.type = 'lowpass';
        const brightPeak = Math.max(2200, Math.min(4800, 4400 - (options?.pluckSoftness ?? 0.2) * 1600));
        pianoFilter.frequency.setValueAtTime(brightPeak, startTime);
        pianoFilter.frequency.exponentialRampToValueAtTime(920, startTime + Math.max(0.45, effectiveDuration * 0.9));
        pianoFilter.Q.setValueAtTime(0.65, startTime);

        oscFundL.connect(gFundL);
        oscFundR.connect(gFundR);
        oscBody.connect(gBody);
        oscHarm2.connect(gHarm2);
        oscHarm3.connect(gHarm3);

        gFundL.connect(pianoFilter);
        gFundR.connect(pianoFilter);
        gBody.connect(pianoFilter);
        gHarm2.connect(pianoFilter);
        gHarm3.connect(pianoFilter);
        pianoFilter.connect(masterGain);

        const releaseMult = useSustain ? 2.2 : 1.48;
        const stopTime = startTime + effectiveDuration * releaseMult + 0.08;
        const peak = 0.56 * gainScale;

        masterGain.gain.setValueAtTime(0.0001, startTime);
        masterGain.gain.linearRampToValueAtTime(peak, startTime + (useLegato ? 0.025 : 0.008));
        masterGain.gain.exponentialRampToValueAtTime(peak * 0.48, startTime + Math.max(0.16, effectiveDuration * 0.35));
        masterGain.gain.exponentialRampToValueAtTime(0.0001, stopTime - 0.03);

        const sources: Array<OscillatorNode | AudioBufferSourceNode> = [
          oscFundL,
          oscFundR,
          oscBody,
          oscHarm2,
          oscHarm3,
        ];
        const voice: ActiveSynthVoice = { gain: masterGain, sources };
        this.activeSynthVoices.add(voice);
        oscBody.onended = () => this.activeSynthVoices.delete(voice);

        sources.forEach((s) => {
          s.start(startTime);
          s.stop(stopTime);
        });
      } else {
        // Expressive Bansuri / Bamboo Flute with air breath chiff, gentle pitch scoop, & delayed vibrato
        const oscFund = this.ctx.createOscillator();
        const oscOct = this.ctx.createOscillator();
        const osc3rd = this.ctx.createOscillator();

        oscFund.type = 'sine';
        oscOct.type = 'sine';
        osc3rd.type = 'sine';

        const gFund = this.ctx.createGain();
        const gOct = this.ctx.createGain();
        const g3rd = this.ctx.createGain();
        gFund.gain.setValueAtTime(0.46, startTime);
        gOct.gain.setValueAtTime(0.11, startTime);
        g3rd.gain.setValueAtTime(0.03, startTime);

        if (useLegato && startFreq !== freq) {
          oscFund.frequency.setValueAtTime(startFreq, startTime);
          oscFund.frequency.exponentialRampToValueAtTime(freq, startTime + 0.065);
          oscOct.frequency.setValueAtTime(startFreq * 2, startTime);
          oscOct.frequency.exponentialRampToValueAtTime(freq * 2, startTime + 0.065);
          osc3rd.frequency.setValueAtTime(startFreq * 3, startTime);
          osc3rd.frequency.exponentialRampToValueAtTime(freq * 3, startTime + 0.065);
        } else {
          // Authentic Bansuri gentle breath scoop up into pitch (-22 cents -> 0 over 48ms)
          const scoopFreq = freq * Math.pow(2, -22 / 1200);
          oscFund.frequency.setValueAtTime(scoopFreq, startTime);
          oscFund.frequency.exponentialRampToValueAtTime(freq, startTime + 0.048);
          oscOct.frequency.setValueAtTime(scoopFreq * 2, startTime);
          oscOct.frequency.exponentialRampToValueAtTime(freq * 2, startTime + 0.048);
          osc3rd.frequency.setValueAtTime(scoopFreq * 3, startTime);
          osc3rd.frequency.exponentialRampToValueAtTime(freq * 3, startTime + 0.048);
        }

        const fluteFilter = this.ctx.createBiquadFilter();
        fluteFilter.type = 'lowpass';
        fluteFilter.frequency.setValueAtTime(Math.min(4400, freq * 5.2), startTime);
        fluteFilter.Q.setValueAtTime(0.7, startTime);

        oscFund.connect(gFund);
        oscOct.connect(gOct);
        osc3rd.connect(g3rd);
        gFund.connect(fluteFilter);
        gOct.connect(fluteFilter);
        g3rd.connect(fluteFilter);
        fluteFilter.connect(masterGain);

        const releaseEnd = startTime + effectiveDuration + (useSustain ? 0.35 : 0.2);
        const attack = useLegato ? 0.07 : 0.055;
        masterGain.gain.setValueAtTime(0.0001, startTime);
        masterGain.gain.exponentialRampToValueAtTime(0.42 * gainScale, startTime + attack);
        masterGain.gain.linearRampToValueAtTime(0.36 * gainScale, startTime + effectiveDuration * 0.72);
        masterGain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

        const sources: Array<OscillatorNode | AudioBufferSourceNode> = [oscFund, oscOct, osc3rd];

        // Soft bamboo breath air stream
        if (this.breathNoiseBuffer) {
          const breathSrc = this.ctx.createBufferSource();
          breathSrc.buffer = this.breathNoiseBuffer;
          breathSrc.loop = true;

          const breathFilter = this.ctx.createBiquadFilter();
          breathFilter.type = 'bandpass';
          breathFilter.frequency.setValueAtTime(Math.max(1100, Math.min(3200, freq * 2.4)), startTime);
          breathFilter.Q.setValueAtTime(1.4, startTime);

          const breathGain = this.ctx.createGain();
          breathGain.gain.setValueAtTime(0.0001, startTime);
          breathGain.gain.linearRampToValueAtTime(0.055 * gainScale, startTime + 0.035);
          breathGain.gain.exponentialRampToValueAtTime(0.02 * gainScale, startTime + 0.14);
          breathGain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

          breathSrc.connect(breathFilter);
          breathFilter.connect(breathGain);
          breathGain.connect(masterGain);
          breathSrc.start(startTime);
          breathSrc.stop(releaseEnd + 0.04);
          sources.push(breathSrc);
        }

        // Expressive Bansuri delayed vibrato
        const effectiveVib = Math.max(vibratoDepth, durationSeconds >= 0.42 ? 10 : 0);
        if (effectiveVib > 0.5 && durationSeconds >= 0.38) {
          const lfo = this.ctx.createOscillator();
          const lfoGain = this.ctx.createGain();
          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(5.3, startTime);
          lfoGain.gain.setValueAtTime(0.0001, startTime);
          lfoGain.gain.setValueAtTime(0.0001, startTime + 0.12);
          lfoGain.gain.linearRampToValueAtTime(effectiveVib, startTime + Math.min(0.4, effectiveDuration * 0.68));
          lfo.connect(lfoGain);
          lfoGain.connect(oscFund.detune);
          lfoGain.connect(oscOct.detune);
          lfo.start(startTime);
          lfo.stop(releaseEnd + 0.04);
          sources.push(lfo);
        }

        const voice: ActiveSynthVoice = { gain: masterGain, sources };
        this.activeSynthVoices.add(voice);
        oscFund.onended = () => this.activeSynthVoices.delete(voice);

        oscFund.start(startTime);
        oscOct.start(startTime);
        osc3rd.start(startTime);
        oscFund.stop(releaseEnd + 0.04);
        oscOct.stop(releaseEnd + 0.04);
        osc3rd.stop(releaseEnd + 0.04);
      }
    } catch (e) {
      console.warn('Audio playback error:', e);
    }
  }

  /**
   * Beat-locked chord backing for non-guitar instruments (warm piano left-hand arpeggio,
   * soft harmonium drone pad, or acoustic guitar fingerstyle under Bansuri flute).
   */
  private playEnsembleAccompanimentStep(
    chordSymbol: string,
    stepInBar: number,
    beatsPerBar: number,
    stepDurationSec: number,
    startTimeSec: number,
    timbre: InstrumentTimbre,
    chordChanged: boolean
  ) {
    if (!this.ctx) return;
    const chordInfo = getGuitarChordVoicing(chordSymbol);
    if (!chordInfo) return;

    if (timbre === 'guitar' || timbre === 'flute') {
      multiSampledGuitar.playFingerstyleStep(
        chordInfo.frets,
        stepInBar,
        beatsPerBar,
        stepDurationSec,
        startTimeSec,
        this.sustainPedal
      );
      return;
    }

    const baseMidis = [40, 45, 50, 55, 59, 64];
    const chordFreqs: number[] = [];
    chordInfo.frets.forEach((fret, idx) => {
      if (fret === 'x') return;
      const midi = baseMidis[idx] + fret;
      chordFreqs.push(440 * Math.pow(2, (midi - 69) / 12));
    });
    if (chordFreqs.length === 0) return;

    if (timbre === 'piano') {
      // Soft left-hand piano arpeggio: Bass on downbeat, warm triad tones on off-beats
      const ringDur = Math.max(0.55, stepDurationSec * (this.sustainPedal ? 3.5 : 2.2));
      const barSteps = beatsPerBar === 3 || beatsPerBar === 6 ? 6 : beatsPerBar * 2;
      const s = stepInBar % barSteps;
      let targetFreq: number | null = null;
      let vol = 0.14;

      if (s === 0) {
        targetFreq = chordFreqs[0];
        vol = 0.22;
      } else if (s === 2 || s === 4 || s === 6) {
        const idx = Math.min(chordFreqs.length - 1, s === 2 ? 1 : s === 4 ? 2 : Math.max(1, chordFreqs.length - 1));
        targetFreq = chordFreqs[idx];
        vol = 0.14;
      }

      if (targetFreq !== null) {
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc2.type = 'sine';
        osc.frequency.setValueAtTime(targetFreq, startTimeSec);
        osc2.frequency.setValueAtTime(targetFreq * 2, startTimeSec);

        const g2 = this.ctx.createGain();
        g2.gain.setValueAtTime(0.14, startTimeSec);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, startTimeSec);

        osc.connect(filter);
        osc2.connect(g2);
        g2.connect(filter);
        filter.connect(g);
        this.routeToSynthBus(g);

        g.gain.setValueAtTime(0.0001, startTimeSec);
        g.gain.linearRampToValueAtTime(vol, startTimeSec + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, startTimeSec + ringDur);

        const voice: ActiveSynthVoice = { gain: g, sources: [osc, osc2] };
        this.activeSynthVoices.add(voice);
        osc.onended = () => this.activeSynthVoices.delete(voice);

        osc.start(startTimeSec);
        osc2.start(startTimeSec);
        osc.stop(startTimeSec + ringDur + 0.04);
        osc2.stop(startTimeSec + ringDur + 0.04);
      }
      return;
    }

    // Harmonium soft sustained chord pad on chord changes or bar downbeat
    const barSteps = beatsPerBar === 3 || beatsPerBar === 6 ? 6 : beatsPerBar * 2;
    if (chordChanged || stepInBar % barSteps === 0) {
      const padDur = Math.max(0.9, stepDurationSec * barSteps * 0.9);
      const selected = [chordFreqs[0], chordFreqs[Math.min(1, chordFreqs.length - 1)], chordFreqs[Math.min(2, chordFreqs.length - 1)]];
      selected.forEach((f, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        osc.type = i === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(f, startTimeSec);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(850, startTimeSec);

        osc.connect(filter);
        filter.connect(g);
        this.routeToSynthBus(g);

        const padVol = i === 0 ? 0.085 : 0.045;
        g.gain.setValueAtTime(0.0001, startTimeSec);
        g.gain.linearRampToValueAtTime(padVol, startTimeSec + 0.09);
        g.gain.linearRampToValueAtTime(padVol * 0.8, startTimeSec + padDur * 0.75);
        g.gain.exponentialRampToValueAtTime(0.0001, startTimeSec + padDur);

        const voice: ActiveSynthVoice = { gain: g, sources: [osc] };
        this.activeSynthVoices.add(voice);
        osc.onended = () => this.activeSynthVoices.delete(voice);

        osc.start(startTimeSec);
        osc.stop(startTimeSec + padDur + 0.04);
      });
    }
  }

  /**
   * Plays a note plus any currently selected live playback interval (harmony dyad or pitch shift).
   */
  public playNoteWithActiveInterval(
    pitch: number,
    durationSeconds: number = 0.6,
    rootKey: string = 'C',
    timbre: InstrumentTimbre = 'guitar',
    options?: TonePlayOptions
  ) {
    const interval = this.intervalSemitones;
    if (interval !== 0 && this.intervalMode === 'shift') {
      const shiftedPitch = pitch + interval;
      this.activeHarmonyFrequencyHz = null;
      this.playTone(shiftedPitch, durationSeconds, rootKey, timbre, {
        ...options,
        legatoFromPitch:
          options?.legatoFromPitch !== undefined ? options.legatoFromPitch + interval : undefined,
      });
      return;
    }

    this.playTone(pitch, durationSeconds, rootKey, timbre, options);

    if (interval !== 0 && this.intervalMode === 'harmony') {
      const harmonyPitch = pitch + interval;
      this.activeHarmonyFrequencyHz = this.getEffectiveFrequency(
        harmonyPitch,
        rootKey,
        timbre,
        options?.octaveShiftSemitones
      );
      this.playTone(harmonyPitch, durationSeconds, rootKey, timbre, {
        ...options,
        suppressActiveFreqUpdate: true,
        legatoFromPitch:
          options?.legatoFromPitch !== undefined ? options.legatoFromPitch + interval : undefined,
        volume: (options?.volume ?? 0.84) * 0.56,
        vibratoDepthCents: (options?.vibratoDepthCents ?? 0) * 0.6,
      });
    } else {
      this.activeHarmonyFrequencyHz = null;
    }
  }

  /**
   * Plays the COMPLETE sequence using a sample-accurate Web Audio lookahead scheduler.
   * Locks melody, expressive phrasing/vibrato, beat-driven accompaniment, and rhythm percussion
   * on the exact same AudioContext clock with zero setTimeout jitter.
   */
  public playSequence(
    notes: NotationNote[],
    tempoBpm: number = 100,
    rootKey: string = 'C',
    timbre: InstrumentTimbre = 'guitar',
    onHighlight?: (index: number | null) => void,
    onComplete?: () => void,
    timeSignature?: string
  ) {
    this.stopSequence();
    if (!notes || notes.length === 0) return;

    this.initContext();
    if (!this.ctx) return;

    this.isPlaying = true;
    this.currentNotes = [...notes];
    this.currentTempo = tempoBpm;
    this.activeRootKey = rootKey;
    if (timeSignature) {
      this.activeTimeSignature = timeSignature;
    }
    this.activeSongOctaveShift = this.computeSongOctaveShift(notes, rootKey, timbre);

    const { beatsPerBar, unit } = rhythmSynth.parseTimeSignature(this.activeTimeSignature);
    const stepsPerBar = unit === 8 && beatsPerBar === 6 ? 6 : beatsPerBar * 2;

    const scheduleAheadSec = 0.14;
    const lookaheadMs = 24;

    const baseStartAudioTime = this.ctx.currentTime + 0.04;
    let nextNoteAudioTime = baseStartAudioTime;
    let nextGridAudioTime = baseStartAudioTime;
    let noteIndex = 0;
    let gridStepIndex = 0;

    // Track cumulative song beat offset per note so the accompaniment grid knows the live chord
    const noteStartBeats: number[] = [];
    let cumBeat = 0;
    for (const n of this.currentNotes) {
      noteStartBeats.push(cumBeat);
      cumBeat += n.duration;
    }

    let lastChordForGrid: string | undefined = undefined;
    let chordLookIndex = 0;
    let completionScheduled = false;

    const findChordAtBeat = (beatPos: number): string | undefined => {
      while (
        chordLookIndex + 1 < noteStartBeats.length &&
        noteStartBeats[chordLookIndex + 1] <= beatPos + 0.02
      ) {
        chordLookIndex++;
      }
      for (let i = chordLookIndex; i >= 0; i--) {
        if (this.currentNotes[i]?.chord) {
          return this.currentNotes[i].chord;
        }
      }
      return this.currentNotes[0]?.chord;
    };

    const scheduleTick = () => {
      if (!this.isPlaying || !this.ctx) return;

      const nowAudio = this.ctx.currentTime;
      const horizon = nowAudio + scheduleAheadSec;
      const secondsPerBeat = 60 / Math.max(30, this.currentTempo);
      const gridStepDurationSec =
        unit === 8 && beatsPerBar === 6 ? secondsPerBeat * 0.5 : secondsPerBeat * 0.5;

      // 1. Schedule Beat-Locked Accompaniment & Percussion on the exact eighth-note grid
      while (
        nextGridAudioTime < horizon &&
        (noteIndex < this.currentNotes.length || nextGridAudioTime < nextNoteAudioTime - 0.05)
      ) {
        const beatPos = gridStepIndex * 0.5;
        const rawChord = findChordAtBeat(beatPos);

        if (rawChord) {
          const effectiveChord =
            this.intervalMode === 'shift' && this.intervalSemitones !== 0
              ? transposeChordSymbol(rawChord, this.intervalSemitones)
              : rawChord;
          const chordChanged = effectiveChord !== lastChordForGrid;
          lastChordForGrid = effectiveChord;

          this.playEnsembleAccompanimentStep(
            effectiveChord,
            gridStepIndex % stepsPerBar,
            beatsPerBar,
            gridStepDurationSec,
            nextGridAudioTime,
            timbre,
            chordChanged
          );
        }

        if (this.rhythmEnabled) {
          rhythmSynth.triggerSubdivisionStep(
            gridStepIndex,
            this.activeTimeSignature,
            this.rhythmStyle,
            nextGridAudioTime
          );
        }

        gridStepIndex++;
        nextGridAudioTime += gridStepDurationSec;
      }

      // 2. Schedule Melody Notes with Expressive Phrasing, Dynamics, & Vibrato
      while (noteIndex < this.currentNotes.length && nextNoteAudioTime < horizon) {
        const idx = noteIndex;
        const note = this.currentNotes[idx];
        const prevNote = idx > 0 ? this.currentNotes[idx - 1] : undefined;
        const nextNote = idx + 1 < this.currentNotes.length ? this.currentNotes[idx + 1] : undefined;

        const durationSec = Math.max(0.16, note.duration * secondsPerBeat);
        const durationMs = durationSec * 1000;
        const beatInBar = noteStartBeats[idx] % beatsPerBar;

        // Expressive musical phrasing & contour dynamics
        const isDownbeat = beatInBar < 0.1 || Math.abs(beatInBar - beatsPerBar) < 0.1;
        const isLongPhraseNote = note.duration >= 1.25;
        const isShortPassing = note.duration <= 0.5 && !isDownbeat;
        const isMelodicPeak = note.pitch >= 9;

        let velocity = 0.83;
        if (isLongPhraseNote) velocity += 0.08;
        if (isDownbeat) velocity += 0.04;
        if (isMelodicPeak) velocity += 0.04;
        if (isShortPassing) velocity -= 0.1;
        // Soft natural phrase ending decrescendo on final note
        if (!nextNote) velocity = Math.min(0.86, velocity);
        velocity = Math.max(0.64, Math.min(0.96, velocity));

        const pluckSoftness = isShortPassing ? 0.42 : isLongPhraseNote ? 0.18 : 0.24;

        // Natural automatic micro-legato/meend on rapid stepwise ornaments even if global Legato is off
        const pitchStep = prevNote ? Math.abs(note.pitch - prevNote.pitch) : 99;
        const autoOrnamentLegato =
          Boolean(prevNote) &&
          (prevNote?.duration ?? 1) <= 0.75 &&
          note.duration <= 0.65 &&
          pitchStep >= 1 &&
          pitchStep <= 3;
        const useLegato = (this.legatoMode || autoOrnamentLegato) && idx > 0;

        // Expressive delayed vibrato on sustained melody notes
        const vibratoDepthCents =
          durationSec >= 0.45
            ? timbre === 'flute'
              ? 12
              : timbre === 'guitar'
              ? 7.5
              : timbre === 'harmonium'
              ? 4
              : 0
            : 0;

        // Allow slight natural phrase overlap so melody flows vocally instead of choppy staccato
        const soundingSec = this.legatoMode
          ? durationSec * 1.18
          : isLongPhraseNote
          ? durationSec * 1.08
          : durationSec * 1.03;

        const scheduledTime = nextNoteAudioTime;
        const effectivePitch =
          this.intervalMode === 'shift' ? note.pitch + this.intervalSemitones : note.pitch;
        const freq = this.getEffectiveFrequency(
          effectivePitch,
          rootKey,
          timbre,
          this.activeSongOctaveShift
        );
        const harmonyFreq =
          this.intervalSemitones !== 0 && this.intervalMode === 'harmony'
            ? this.getEffectiveFrequency(
                note.pitch + this.intervalSemitones,
                rootKey,
                timbre,
                this.activeSongOctaveShift
              )
            : null;

        this.playNoteWithActiveInterval(note.pitch, soundingSec, rootKey, timbre, {
          sustainPedal: this.sustainPedal,
          isLegato: useLegato,
          legatoFromPitch: prevNote?.pitch,
          volume: velocity,
          pluckSoftness,
          vibratoDepthCents,
          startTimeSec: scheduledTime,
          octaveShiftSemitones: this.activeSongOctaveShift,
          suppressActiveFreqUpdate: true,
        });

        // Schedule exact UI highlight sync when this note actually starts sounding
        const delayMs = Math.max(0, (scheduledTime - this.ctx.currentTime) * 1000);
        const uiTimer = window.setTimeout(() => {
          this.uiTimerIds.delete(uiTimer);
          if (!this.isPlaying) return;
          this.currentNoteIndex = idx;
          this.noteStartTimeMs = performance.now();
          this.noteDurationMs = durationMs;
          this.activeFrequencyHz = freq;
          this.activeHarmonyFrequencyHz = harmonyFreq;
          if (onHighlight) onHighlight(idx);
          this.notify();
        }, delayMs);
        this.uiTimerIds.add(uiTimer);

        noteIndex++;
        nextNoteAudioTime += durationSec;
      }

      // 3. Schedule clean song end once final note finishes ringing
      if (noteIndex >= this.currentNotes.length && !completionScheduled) {
        completionScheduled = true;
        const finishDelayMs = Math.max(80, (nextNoteAudioTime - this.ctx.currentTime) * 1000 + 220);
        const endTimer = window.setTimeout(() => {
          this.uiTimerIds.delete(endTimer);
          if (!this.isPlaying) return;
          this.isPlaying = false;
          if (this.schedulerIntervalId !== null) {
            window.clearInterval(this.schedulerIntervalId);
            this.schedulerIntervalId = null;
          }
          this.currentNoteIndex = null;
          this.noteStartTimeMs = null;
          this.noteDurationMs = null;
          this.activeFrequencyHz = null;
          this.activeHarmonyFrequencyHz = null;
          if (onHighlight) onHighlight(null);
          this.notify();
          if (onComplete) onComplete();
        }, finishDelayMs);
        this.uiTimerIds.add(endTimer);
      }
    };

    scheduleTick();
    this.schedulerIntervalId = window.setInterval(scheduleTick, lookaheadMs);
  }

  public stopSequence() {
    this.isPlaying = false;
    this.clearUiTimers();
    if (this.schedulerIntervalId !== null) {
      window.clearInterval(this.schedulerIntervalId);
      this.schedulerIntervalId = null;
    }
    this.currentNoteIndex = null;
    this.noteStartTimeMs = null;
    this.noteDurationMs = null;
    this.activeFrequencyHz = null;
    this.activeHarmonyFrequencyHz = null;
    multiSampledGuitar.dampAll(0.06);
    this.dampSynthVoices(0.06);
    this.notify();
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public getCurrentNoteIndex(): number | null {
    return this.currentNoteIndex;
  }
}

export const audioSynth = new AudioSynthesizer();
