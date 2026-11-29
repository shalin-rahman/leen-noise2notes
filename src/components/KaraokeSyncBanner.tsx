/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Play, Square, Activity } from 'lucide-react';
import { NotationNote, pitchToFrequency } from '../musicology/swaraCalculator';
import { audioSynth, IntervalPlayMode, PlaybackState, RhythmStyle } from '../musicology/audioPlayer';
import { LiveIntervalSelector } from './LiveIntervalSelector';

interface KaraokeSyncBannerProps {
  notes: NotationNote[];
  activeNoteIndex: number | null;
  isPlaying: boolean;
  onTogglePlay: () => void;
  rootKey: string;
}

export const KaraokeSyncBanner: React.FC<KaraokeSyncBannerProps> = ({
  notes,
  activeNoteIndex,
  isPlaying,
  onTogglePlay,
  rootKey,
}) => {
  const currentNote =
    activeNoteIndex !== null && notes[activeNoteIndex] ? notes[activeNoteIndex] : null;

  const totalNotes = notes.length;
  const progressPercent =
    activeNoteIndex !== null && totalNotes > 0
      ? Math.round(((activeNoteIndex + 1) / totalNotes) * 100)
      : 0;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playbackRef = useRef<PlaybackState>({
    isPlaying,
    currentNoteIndex: activeNoteIndex,
    totalNotes,
    tempo: 90,
    noteStartTimeMs: null,
    noteDurationMs: null,
    activeFrequencyHz: null,
    activeHarmonyFrequencyHz: null,
    activeRootKey: rootKey,
    sustainPedal: audioSynth.getSustainPedal(),
    legatoMode: audioSynth.getLegatoMode(),
    rhythmEnabled: audioSynth.getRhythmEnabled(),
    rhythmStyle: audioSynth.getRhythmStyle(),
    intervalSemitones: audioSynth.getIntervalSemitones(),
    intervalMode: audioSynth.getIntervalMode(),
  });

  const [noteProgressPct, setNoteProgressPct] = useState<number>(0);
  const [playbackMeta, setPlaybackMeta] = useState<{
    tempo: number;
    noteDurationMs: number | null;
    activeFrequencyHz: number | null;
    activeHarmonyFrequencyHz: number | null;
    sustainPedal: boolean;
    legatoMode: boolean;
    rhythmEnabled: boolean;
    rhythmStyle: RhythmStyle;
    intervalSemitones: number;
    intervalMode: IntervalPlayMode;
  }>({
    tempo: 90,
    noteDurationMs: null,
    activeFrequencyHz: null,
    activeHarmonyFrequencyHz: null,
    sustainPedal: audioSynth.getSustainPedal(),
    legatoMode: audioSynth.getLegatoMode(),
    rhythmEnabled: audioSynth.getRhythmEnabled(),
    rhythmStyle: audioSynth.getRhythmStyle(),
    intervalSemitones: audioSynth.getIntervalSemitones(),
    intervalMode: audioSynth.getIntervalMode(),
  });

  // Subscribe to central synthesizer for exact note timing & frequency
  useEffect(() => {
    const unsub = audioSynth.subscribe((state) => {
      playbackRef.current = state;
      setPlaybackMeta({
        tempo: state.tempo,
        noteDurationMs: state.noteDurationMs,
        activeFrequencyHz: state.activeFrequencyHz,
        activeHarmonyFrequencyHz: state.activeHarmonyFrequencyHz,
        sustainPedal: state.sustainPedal,
        legatoMode: state.legatoMode,
        rhythmEnabled: state.rhythmEnabled,
        rhythmStyle: state.rhythmStyle,
        intervalSemitones: state.intervalSemitones,
        intervalMode: state.intervalMode,
      });
      if (!state.isPlaying) {
        setNoteProgressPct(0);
      }
    });
    return () => {
      unsub();
    };
  }, []);

  const currentFreqHz = currentNote
    ? playbackMeta.activeFrequencyHz ?? pitchToFrequency(currentNote.pitch, rootKey)
    : pitchToFrequency(0, rootKey);

  // Real-time wave visualization loop (Web Audio Analyser + pitch-frequency harmonic envelope)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let timeData: Uint8Array<ArrayBuffer> | null = null;
    let freqData: Uint8Array<ArrayBuffer> | null = null;
    let lastProgressUpdate = 0;

    const renderFrame = (nowMs: number) => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(240, Math.floor(rect.width * dpr));
      const targetH = Math.max(64, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const midY = h / 2;

      ctx.clearRect(0, 0, w, h);

      // Subtle grid baseline
      ctx.strokeStyle = 'rgba(120, 113, 108, 0.22)';
      ctx.lineWidth = Math.max(1, dpr * 0.8);
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();

      const pb = playbackRef.current;
      const activeIdx = pb.currentNoteIndex ?? activeNoteIndex;
      const activeNoteObj = activeIdx !== null && notes[activeIdx] ? notes[activeIdx] : null;
      const noteFreq =
        pb.activeFrequencyHz ??
        (activeNoteObj ? pitchToFrequency(activeNoteObj.pitch, rootKey) : pitchToFrequency(0, rootKey));

      // Compute note timing fraction [0, 1]
      let noteElapsedRatio = 0;
      if (pb.isPlaying && pb.noteStartTimeMs !== null && pb.noteDurationMs && pb.noteDurationMs > 0) {
        noteElapsedRatio = Math.max(0, Math.min(1, (nowMs - pb.noteStartTimeMs) / pb.noteDurationMs));
        if (nowMs - lastProgressUpdate > 32) {
          lastProgressUpdate = nowMs;
          setNoteProgressPct(Math.round(noteElapsedRatio * 100));
        }
      }

      const analyser = audioSynth.getAnalyser();

      if (pb.isPlaying && analyser && !prefersReducedMotion) {
        if (!timeData || timeData.length !== analyser.fftSize) {
          timeData = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
        if (!freqData || freqData.length !== analyser.frequencyBinCount) {
          freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        analyser.getByteTimeDomainData(timeData);
        analyser.getByteFrequencyData(freqData);

        // Draw subtle frequency spectrum bars behind waveform
        const barCount = 48;
        const barW = w / barCount;
        const usableBins = Math.min(freqData.length, 128);
        for (let i = 0; i < barCount; i++) {
          const binIdx = Math.floor((i / barCount) * usableBins);
          const mag = freqData[binIdx] / 255;
          const barH = mag * (h * 0.72);
          ctx.fillStyle = `rgba(245, 158, 11, ${0.08 + mag * 0.28})`;
          ctx.fillRect(i * barW + 1, h - barH, Math.max(2, barW - 2), barH);
        }

        // Measure live RMS energy from analyser
        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / timeData.length);

        // Draw live Web Audio waveform
        ctx.beginPath();
        const sliceW = w / timeData.length;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          // Boost visual responsiveness while keeping headroom
          const ampY = midY + v * (h * 0.44) * (rms < 0.04 ? 2.2 : 1.35);
          const x = i * sliceW;
          if (i === 0) ctx.moveTo(x, ampY);
          else ctx.lineTo(x, ampY);
        }
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, '#fbbf24');
        grad.addColorStop(0.5, '#34d399');
        grad.addColorStop(1, '#38bdf8');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.75, dpr * 1.5);
        ctx.stroke();

        // Draw harmonic pitch-frequency reference trace showing active Hz & decay envelope
        const decayEnv = Math.max(0.18, 1 - noteElapsedRatio * 0.72);
        const cycles = Math.max(2, Math.min(18, (noteFreq / 110) * 3.5));
        const phase = nowMs * 0.012;
        ctx.beginPath();
        for (let px = 0; px <= w; px += 3) {
          const normX = px / w;
          const windowEnv = Math.sin(normX * Math.PI);
          const y =
            midY +
            Math.sin(normX * Math.PI * 2 * cycles + phase) *
              (h * 0.22 * decayEnv * windowEnv);
          if (px === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.lineWidth = Math.max(1, dpr);
        ctx.stroke();

        // Moving timing playhead across the wave box
        const playheadX = noteElapsedRatio * w;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = Math.max(1, dpr);
        ctx.beginPath();
        ctx.moveTo(playheadX, 4);
        ctx.lineTo(playheadX, h - 4);
        ctx.stroke();
      } else {
        // Idle / reduced-motion static frequency preview curve for current/root note
        const cycles = Math.max(2, Math.min(14, (noteFreq / 110) * 3));
        ctx.beginPath();
        for (let px = 0; px <= w; px += 3) {
          const normX = px / w;
          const windowEnv = Math.sin(normX * Math.PI);
          const y =
            midY +
            Math.sin(normX * Math.PI * 2 * cycles) *
              (h * (pb.isPlaying ? 0.28 : 0.14) * windowEnv);
          if (px === 0) ctx.moveTo(px, y);
          else ctx.lineTo(px, y);
        }
        ctx.strokeStyle = pb.isPlaying ? 'rgba(251, 191, 36, 0.75)' : 'rgba(245, 158, 11, 0.35)';
        ctx.lineWidth = Math.max(1.2, dpr * 1.1);
        ctx.stroke();
      }

      if (pb.isPlaying && !prefersReducedMotion) {
        animId = window.requestAnimationFrame(renderFrame);
      }
    };

    animId = window.requestAnimationFrame(renderFrame);

    return () => {
      if (animId) window.cancelAnimationFrame(animId);
    };
  }, [isPlaying, activeNoteIndex, notes, rootKey]);

  // Window of nearby notes (-2 to +4)
  const windowStart = activeNoteIndex !== null ? Math.max(0, activeNoteIndex - 2) : 0;
  const windowEnd =
    activeNoteIndex !== null
      ? Math.min(totalNotes, activeNoteIndex + 5)
      : Math.min(totalNotes, 7);
  const visibleSlice = notes.slice(windowStart, windowEnd);

  return (
    <div className="bg-stone-900 border-2 border-amber-500/30 rounded-2xl p-3.5 sm:p-4 shadow-2xl relative overflow-hidden w-full min-w-0 max-w-full">
      {/* Background ambient glow */}
      <div className="absolute -top-12 -right-12 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Status & Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3 relative z-10">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onTogglePlay}
            className={`flex items-center gap-1.5 px-3.5 py-2 sm:px-3 sm:py-1.5 min-h-[42px] sm:min-h-0 rounded-xl font-bold text-xs transition-all shadow-md ${
              isPlaying
                ? 'bg-amber-400 text-stone-950 ring-2 ring-amber-300 animate-pulse'
                : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play & Sync Visualization</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => audioSynth.setRhythmEnabled(!playbackMeta.rhythmEnabled)}
            aria-pressed={playbackMeta.rhythmEnabled}
            title="Enable or disable rhythm percussion while playing"
            className={`px-3 py-2 sm:px-2.5 sm:py-1.5 min-h-[42px] sm:min-h-0 rounded-xl font-mono font-bold text-xs sm:text-[11px] border transition-colors whitespace-nowrap ${
              playbackMeta.rhythmEnabled
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                : 'bg-stone-950 text-stone-400 border-stone-800 hover:text-stone-200'
            }`}
          >
            Rhythm: {playbackMeta.rhythmEnabled ? 'ON' : 'OFF'}
          </button>

          <span className="text-xs font-mono text-stone-400 tabular-nums">
            {activeNoteIndex !== null ? (
              <>
                Note <span className="text-amber-400 font-bold">{activeNoteIndex + 1}</span> of{' '}
                <span className="text-stone-300">{totalNotes}</span> ({progressPercent}%)
              </>
            ) : (
              <span>Ready for synchronized playback</span>
            )}
          </span>
        </div>

        {/* Live Active Attributes Readout */}
        {currentNote ? (
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-stone-300">
            <span className="text-amber-300 font-bold">
              Chord {currentNote.chord || rootKey}
            </span>
            <span className="text-stone-600">·</span>
            <span>
              {currentNote.guitarPosition
                ? `Str ${currentNote.guitarPosition.stringNumber}, Fret ${currentNote.guitarPosition.fret}`
                : currentNote.guitarNote || `${rootKey}4`}
            </span>
            <span className="text-stone-600">·</span>
            <span className="text-emerald-400 font-bold">
              {currentFreqHz.toFixed(1)} Hz
            </span>
          </div>
        ) : (
          <div className="text-[11px] font-mono text-stone-500">
            Press Play to sync Swara, acoustic waveform, and Bengali lyrics
          </div>
        )}
      </div>

      {/* Live Musical Interval Selector (change harmony or pitch shift while playing) */}
      <div className="mb-3 relative z-10">
        <LiveIntervalSelector
          rootKey={rootKey}
          currentPitch={currentNote ? currentNote.pitch : null}
          compact
        />
      </div>

      {/* Central Visualizer: Current Big Card + Marquee Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-3 relative z-10 min-w-0">
        {/* Active Note Spotlight Card */}
        <div className="bg-stone-950 border border-stone-800 rounded-xl p-3 flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-xl bg-amber-500/20 border-2 border-amber-500/60 flex flex-col items-center justify-center text-amber-300 shadow-inner">
              <span className="text-2xl font-black font-serif leading-none">
                {currentNote ? currentNote.bengaliSymbol : '♫'}
              </span>
              <span className="text-[9px] font-mono mt-0.5 opacity-80">
                {currentNote ? currentNote.swara : 'Root'}
              </span>
            </div>

            <div>
              <div className="text-[10px] text-stone-500 uppercase tracking-wider font-mono">
                Active Lyric Syllable
              </div>
              <div className="text-lg font-black text-stone-100 font-sans truncate max-w-[120px]">
                {currentNote ? currentNote.lyrics || currentNote.swara : 'Press Play'}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-mono mt-0.5">
                <span className="text-emerald-400 font-bold">
                  {currentNote ? currentNote.guitarNote : `${rootKey}4`}
                </span>
                <span className="text-stone-500">·</span>
                <span className="text-amber-400 font-bold">
                  Pitch {currentNote ? (currentNote.pitch >= 0 ? `+${currentNote.pitch}` : currentNote.pitch) : '0'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Marquee Ribbon of Synchronized Flow */}
        <div className="bg-stone-950 border border-stone-800 rounded-xl p-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar min-w-0 max-w-full">
          {visibleSlice.map((note, idx) => {
            const actualIndex = windowStart + idx;
            const isCurrent = actualIndex === activeNoteIndex;

            return (
              <button
                key={`${note.id}-${actualIndex}`}
                type="button"
                onClick={() =>
                  audioSynth.playNoteWithActiveInterval(
                    note.pitch,
                    Math.max(0.55, note.duration * 0.65),
                    rootKey,
                    'guitar'
                  )
                }
                title={`Tap to hear ${note.lyrics || note.swara} (${note.guitarNote})`}
                className={`flex-1 min-w-[74px] min-h-[76px] p-2 rounded-lg border text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  isCurrent
                    ? 'bg-amber-400 text-stone-950 scale-105 shadow-lg shadow-amber-500/40 ring-2 ring-white font-bold border-white'
                    : 'bg-stone-900/60 border-stone-800/80 text-stone-300 opacity-85 hover:opacity-100 hover:border-amber-500/50'
                }`}
              >
                <div className="text-[10px] font-mono opacity-70 truncate">
                  {note.chord ? `[${note.chord}]` : '--'}
                </div>
                <div className={`text-base font-black font-serif ${isCurrent ? 'text-rose-950' : 'text-rose-300'}`}>
                  {note.bengaliSymbol}
                </div>
                <div className="text-[11px] font-bold truncate">
                  {note.lyrics || note.swara}
                </div>
                <div className={`text-[9px] font-mono font-bold mt-0.5 truncate ${isCurrent ? 'text-emerald-950' : 'text-emerald-400'}`}>
                  {note.guitarNote}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-Time Acoustic Wave & Pitch Frequency Visualizer */}
      <div className="mt-3 bg-stone-950/90 border border-stone-800/90 rounded-xl p-2.5 relative z-10">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono mb-1.5">
          <div className="flex items-center gap-1.5 text-stone-300">
            <Activity className={`w-3.5 h-3.5 ${isPlaying ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
            <span className="font-semibold">Acoustic Wave & Pitch Frequency</span>
          </div>
          <div className="flex items-center gap-2 text-stone-400">
            <span className="text-emerald-400 font-bold">{currentFreqHz.toFixed(2)} Hz</span>
            {playbackMeta.activeHarmonyFrequencyHz && playbackMeta.intervalSemitones !== 0 && (
              <span className="text-violet-300 font-bold">
                + {playbackMeta.activeHarmonyFrequencyHz.toFixed(2)} Hz
              </span>
            )}
            <span className="text-stone-600">·</span>
            <span>
              {currentNote
                ? `${currentNote.duration} beat${currentNote.duration === 1 ? '' : 's'} (${Math.round(
                    playbackMeta.noteDurationMs ?? (currentNote.duration * 60000) / Math.max(30, playbackMeta.tempo)
                  )} ms)`
                : `${playbackMeta.tempo} BPM`}
            </span>
            <span className="text-stone-600">·</span>
            <span className="text-amber-300">
              {isPlaying ? `Note Timing ${noteProgressPct}%` : `Root ${rootKey}4`}
            </span>
          </div>
        </div>

        <canvas
          ref={canvasRef}
          className="w-full h-16 block rounded-lg bg-stone-950"
          aria-label="Real-time pitch and waveform visualization"
        />

        {/* Per-Note Timing Envelope Progress Bar */}
        <div className="mt-1.5 flex items-center gap-2">
          <span className="text-[10px] font-mono text-stone-500 uppercase tracking-wider shrink-0">
            Beat Envelope
          </span>
          <div className="flex-1 h-1 bg-stone-900 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 via-amber-400 to-cyan-400 transition-[width] duration-75"
              style={{ width: `${isPlaying ? noteProgressPct : 0}%` }}
            />
          </div>
        </div>
      </div>

      {/* Song Progress Timeline Bar */}
      <div className="mt-3 w-full h-1.5 bg-stone-950 rounded-full overflow-hidden border border-stone-800/80">
        <div
          className="h-full bg-gradient-to-r from-amber-600 via-amber-400 to-amber-300 transition-all duration-150"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );
};
