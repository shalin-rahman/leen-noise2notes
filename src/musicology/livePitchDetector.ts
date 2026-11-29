/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BENGALI_SWARA_MAP,
  NotationNote,
  SwaraName,
  frequencyToPitchInfo,
  getOptimalGuitarPosition,
} from './swaraCalculator';
import { createNotationNote } from './transcriptionEngine';

export interface LivePitchFrame {
  frequency: number;
  pitch: number;
  swara: SwaraName;
  bengaliSwara: string;
  bengaliSymbol: string;
  noteName: string;
  cents: number;
  volume: number;
  stringNumber?: number;
  fret?: number;
  isConfident: boolean;
}

export type LivePitchCallback = (frame: LivePitchFrame) => void;
export type LiveNoteRecordedCallback = (note: NotationNote) => void;

class LiveAudioEngine {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private animationFrameId: number | null = null;
  private isListening: boolean = false;
  private isRecording: boolean = false;
  private rootKey: string = 'C';

  private pitchCallbacks: Set<LivePitchCallback> = new Set();
  private noteRecordedCallbacks: Set<LiveNoteRecordedCallback> = new Set();

  // Stability tracker for live transcription note recording
  private lastDetectedPitch: number | null = null;
  private pitchStableStartTime: number = 0;
  private lastRecordedTime: number = 0;
  private simulatedIntervalId: number | null = null;

  public setRootKey(key: string) {
    this.rootKey = key;
  }

  public subscribePitch(cb: LivePitchCallback) {
    this.pitchCallbacks.add(cb);
    return () => this.pitchCallbacks.delete(cb);
  }

  public subscribeNoteRecorded(cb: LiveNoteRecordedCallback) {
    this.noteRecordedCallbacks.add(cb);
    return () => this.noteRecordedCallbacks.delete(cb);
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public getIsListening(): boolean {
    return this.isListening;
  }

  public getIsRecording(): boolean {
    return this.isRecording;
  }

  public setIsRecording(recording: boolean) {
    this.isRecording = recording;
  }

  /**
   * Starts live audio stream from microphone with real-time autocorrelation pitch analysis.
   */
  public async startMicrophone(): Promise<boolean> {
    try {
      this.stop();

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false, // keep natural musical overtones
          autoGainControl: false,
        },
      });

      this.sourceNode = this.audioCtx.createMediaStreamSource(this.mediaStream);
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 2048;

      // Connect stream to analyser (do not connect to destination to avoid feedback loop!)
      this.sourceNode.connect(this.analyser);

      this.isListening = true;
      this.runDetectionLoop();
      return true;
    } catch (err) {
      console.warn('Microphone access denied or unavailable. Fallback to simulation:', err);
      // Fallback to simulated audio feed mode if microphone is blocked in iframe
      return false;
    }
  }

  /**
   * Starts a virtual audio feed simulator for testing live transcription without hardware mic.
   */
  public startSimulator() {
    this.stop();
    this.isListening = true;

    // Simulate notes from Bilawal / Asavari scale: Sa, Re, Ga/kGa, Pa, Dha...
    const simulatedMelody = [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0];
    let noteIdx = 0;

    this.simulatedIntervalId = window.setInterval(() => {
      const pitch = simulatedMelody[noteIdx % simulatedMelody.length];
      const baseFreq = this.rootKey === 'C' ? 261.63 : 261.63 * Math.pow(2, pitch / 12);
      const freq = 261.63 * Math.pow(2, pitch / 12);

      const info = frequencyToPitchInfo(freq, this.rootKey);
      const bengali = BENGALI_SWARA_MAP[info.nearestSwara] || { name: 'সা', symbol: 'সা' };
      const guitarPos = getOptimalGuitarPosition(info.relativePitch, this.rootKey);

      const frame: LivePitchFrame = {
        frequency: freq,
        pitch: info.relativePitch,
        swara: info.nearestSwara,
        bengaliSwara: bengali.name,
        bengaliSymbol: bengali.symbol,
        noteName: info.noteName,
        cents: 0,
        volume: 0.65,
        stringNumber: guitarPos?.stringNumber,
        fret: guitarPos?.fret,
        isConfident: true,
      };

      this.pitchCallbacks.forEach((cb) => cb(frame));

      if (this.isRecording) {
        const note = createNotationNote(
          `live-${Date.now()}`,
          info.nearestSwara,
          info.octaveName,
          info.octaveOffset,
          1,
          bengali.symbol,
          undefined,
          this.rootKey
        );
        this.noteRecordedCallbacks.forEach((cb) => cb(note));
      }

      noteIdx++;
    }, 1200);
  }

  private runDetectionLoop = () => {
    if (!this.isListening || !this.analyser || !this.audioCtx) return;

    const buffer = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(buffer);

    // Calculate RMS volume
    let sumSquares = 0;
    for (let i = 0; i < buffer.length; i++) {
      sumSquares += buffer[i] * buffer[i];
    }
    const rms = Math.sqrt(sumSquares / buffer.length);

    // Autocorrelation pitch detection
    const freq = this.detectPitchAutocorrelation(buffer, this.audioCtx.sampleRate, rms);

    if (freq && rms > 0.015) {
      const info = frequencyToPitchInfo(freq, this.rootKey);
      const bengali = BENGALI_SWARA_MAP[info.nearestSwara] || { name: 'সা', symbol: 'সা' };
      const guitarPos = getOptimalGuitarPosition(info.relativePitch, this.rootKey);

      const frame: LivePitchFrame = {
        frequency: freq,
        pitch: info.relativePitch,
        swara: info.nearestSwara,
        bengaliSwara: bengali.name,
        bengaliSymbol: bengali.symbol,
        noteName: info.noteName,
        cents: info.cents,
        volume: Math.min(1, rms * 5),
        stringNumber: guitarPos?.stringNumber,
        fret: guitarPos?.fret,
        isConfident: true,
      };

      this.pitchCallbacks.forEach((cb) => cb(frame));

      // Handle live note recording when sustained for >= 250ms
      const now = performance.now();
      if (this.lastDetectedPitch === info.relativePitch) {
        if (now - this.pitchStableStartTime > 250 && now - this.lastRecordedTime > 400) {
          if (this.isRecording) {
            const note = createNotationNote(
              `live-${Date.now()}`,
              info.nearestSwara,
              info.octaveName,
              info.octaveOffset,
              1,
              bengali.symbol,
              undefined,
              this.rootKey
            );
            this.noteRecordedCallbacks.forEach((cb) => cb(note));
            this.lastRecordedTime = now;
          }
        }
      } else {
        this.lastDetectedPitch = info.relativePitch;
        this.pitchStableStartTime = now;
      }
    } else {
      // Quiet / silence frame
      const frame: LivePitchFrame = {
        frequency: 0,
        pitch: 0,
        swara: 'Sa',
        bengaliSwara: 'সা',
        bengaliSymbol: 'সা',
        noteName: '--',
        cents: 0,
        volume: Math.min(1, rms * 5),
        isConfident: false,
      };
      this.pitchCallbacks.forEach((cb) => cb(frame));
      this.lastDetectedPitch = null;
    }

    this.animationFrameId = requestAnimationFrame(this.runDetectionLoop);
  };

  /**
   * Fast Normalized Autocorrelation pitch detection algorithm.
   */
  private detectPitchAutocorrelation(buffer: Float32Array, sampleRate: number, rms: number): number | null {
    if (rms < 0.01) return null;

    // Trim edges to find zero crossings
    const size = buffer.length;
    let r1 = 0;
    let r2 = size - 1;
    const threshold = 0.2;

    for (let i = 0; i < size / 2; i++) {
      if (Math.abs(buffer[i]) < threshold) {
        r1 = i;
        break;
      }
    }
    for (let i = 1; i < size / 2; i++) {
      if (Math.abs(buffer[size - i]) < threshold) {
        r2 = size - i;
        break;
      }
    }

    const trimmed = buffer.slice(r1, r2);
    const trimmedSize = trimmed.length;

    // Search range: 60Hz (guitar low B/C) to 1100Hz (soprano high C)
    const minPeriod = Math.floor(sampleRate / 1100);
    const maxPeriod = Math.floor(sampleRate / 60);

    const correlations = new Float32Array(maxPeriod);
    for (let offset = minPeriod; offset < maxPeriod; offset++) {
      let sum = 0;
      for (let i = 0; i < trimmedSize - offset; i++) {
        sum += trimmed[i] * trimmed[i + offset];
      }
      correlations[offset] = sum;
    }

    // Find the highest correlation peak
    let maxCorrelation = -1;
    let bestPeriod = -1;

    for (let offset = minPeriod + 1; offset < maxPeriod - 1; offset++) {
      if (correlations[offset] > correlations[offset - 1] && correlations[offset] > correlations[offset + 1]) {
        if (correlations[offset] > maxCorrelation) {
          maxCorrelation = correlations[offset];
          bestPeriod = offset;
        }
      }
    }

    if (bestPeriod === -1 || maxCorrelation < 0.05) {
      return null;
    }

    // Parabolic interpolation for sub-bin precision
    const y1 = correlations[bestPeriod - 1];
    const y2 = correlations[bestPeriod];
    const y3 = correlations[bestPeriod + 1];
    const delta = (y3 - y1) / (2 * (2 * y2 - y1 - y3));
    const refinedPeriod = bestPeriod + delta;

    return sampleRate / refinedPeriod;
  }

  public stop() {
    this.isListening = false;
    this.isRecording = false;

    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (this.simulatedIntervalId !== null) {
      clearInterval(this.simulatedIntervalId);
      this.simulatedIntervalId = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }

    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}

export const liveAudioEngine = new LiveAudioEngine();
