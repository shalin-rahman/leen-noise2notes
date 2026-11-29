/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Layers,
  Play,
  Square,
  Volume2,
  Sparkles,
  RefreshCw,
  Repeat,
  Music2,
  X,
} from 'lucide-react';
import { CHROMATIC_NOTES, NotationNote } from '../musicology/swaraCalculator';
import { StructuredChord } from '../musicology/chordAnalyzer';
import {
  ImprovExerciseNote,
  ImprovScaleMode,
  ImprovStyle,
  generate4BarImprovExercise,
  resolveSongScale,
} from '../musicology/guitarTheory';
import { audioSynth } from '../musicology/audioPlayer';
import { InteractiveGuitarNeck } from './InteractiveGuitarNeck';

interface ChordProgressionViewerProps {
  progressions: StructuredChord[];
  rootKey: string;
  songTitle?: string;
  songRaga?: string;
  songThaat?: string;
  songNotes?: NotationNote[];
  songTempo?: number;
  timeSignature?: string;
  activeBeat?: number;
}

const STYLE_OPTIONS: Array<{ id: ImprovStyle; label: string; hint: string }> = [
  { id: 'melodic', label: 'Melodic Lyrical', hint: 'Singing 8th & quarter phrases' },
  { id: 'arpeggio', label: 'Chord-Tone Arp', hint: 'Targets R–3–5–7 on strong beats' },
  { id: 'raga', label: 'Raga Pakad Flow', hint: 'Aroha/Avaroha classical contour' },
  { id: 'groove', label: 'Syncopated Riff', hint: 'Groovy acoustic pocket' },
];

export const ChordProgressionViewer: React.FC<ChordProgressionViewerProps> = ({
  progressions,
  rootKey,
  songTitle,
  songRaga,
  songThaat,
  songNotes,
  songTempo = 88,
  timeSignature = '4/4',
}) => {
  const [selectedChordIdx, setSelectedChordIdx] = useState<number | null>(null);
  const [improvStyle, setImprovStyle] = useState<ImprovStyle>('melodic');
  const [scaleMode, setScaleMode] = useState<ImprovScaleMode>('modal');
  const [variationSeed, setVariationSeed] = useState<number>(0);
  const [tempoBpm, setTempoBpm] = useState<number>(Math.max(60, Math.min(140, songTempo || 88)));
  const [includeBackingStrum, setIncludeBackingStrum] = useState<boolean>(true);
  const [loopExercise, setLoopExercise] = useState<boolean>(true);
  const [showBoxOnly, setShowBoxOnly] = useState<boolean>(true);

  const [isPlayingImprov, setIsPlayingImprov] = useState<boolean>(false);
  const [activeNoteIdx, setActiveNoteIdx] = useState<number | null>(null);
  const [activeBarNum, setActiveBarNum] = useState<number | null>(null);
  const [tappedCell, setTappedCell] = useState<{ stringNumber: number; fret: number } | null>(null);

  const timersRef = useRef<number[]>([]);
  const loopActiveRef = useRef<boolean>(false);
  const exercisePanelRef = useRef<HTMLDivElement | null>(null);

  const songScale = useMemo(
    () => resolveSongScale(songRaga, songThaat, songNotes),
    [songRaga, songThaat, songNotes]
  );

  const clearPlayback = () => {
    loopActiveRef.current = false;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setIsPlayingImprov(false);
    setActiveNoteIdx(null);
    setActiveBarNum(null);
  };

  useEffect(() => {
    setTempoBpm(Math.max(60, Math.min(140, songTempo || 88)));
  }, [songTempo]);

  useEffect(() => {
    // Reset selection cleanly if progression list shrinks/changes song
    if (selectedChordIdx !== null && (!progressions || selectedChordIdx >= progressions.length)) {
      clearPlayback();
      setSelectedChordIdx(null);
    }
  }, [progressions, selectedChordIdx]);

  useEffect(() => {
    return () => {
      clearPlayback();
    };
  }, []);

  const selectedChord =
    selectedChordIdx !== null && progressions[selectedChordIdx]
      ? progressions[selectedChordIdx]
      : null;

  const exercise = useMemo(() => {
    if (!selectedChord) return null;
    return generate4BarImprovExercise({
      chord: selectedChord,
      songRootKey: rootKey,
      songRaga,
      songThaat,
      songNotes,
      timeSignature,
      style: improvStyle,
      scaleMode,
      variation: variationSeed,
    });
  }, [
    selectedChord,
    rootKey,
    songRaga,
    songThaat,
    songNotes,
    timeSignature,
    improvStyle,
    scaleMode,
    variationSeed,
  ]);

  // Build fretboard highlight map for the active exercise scale
  const neckHighlightMap = useMemo(() => {
    const map = new Map<number, { label: string; isRoot?: boolean; isAccent?: boolean }>();
    if (!exercise) return map;
    for (const tone of exercise.scaleNotes) {
      map.set(tone.pitchClass, {
        label: tone.noteName,
        isRoot: tone.interval === 0,
        isAccent: tone.isChordTone && tone.interval !== 0,
      });
    }
    return map;
  }, [exercise]);

  const activeCells = useMemo(() => {
    if (exercise && activeNoteIdx !== null && exercise.allNotes[activeNoteIdx]) {
      const n = exercise.allNotes[activeNoteIdx];
      return [{ stringNumber: n.stringNumber, fret: n.fret }];
    }
    if (tappedCell) return [tappedCell];
    return [];
  }, [exercise, activeNoteIdx, tappedCell]);

  const handleSelectChord = (idx: number) => {
    clearPlayback();
    setTappedCell(null);
    setSelectedChordIdx(idx);
    const targetChord = progressions[idx];
    if (targetChord) {
      audioSynth.playChordStrum(targetChord.chord, 1.9);
    }
    window.setTimeout(() => {
      exercisePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleStrumChordOnly = (e: React.MouseEvent, chordName: string) => {
    e.stopPropagation();
    audioSynth.playChordStrum(chordName);
  };

  const playSingleExerciseNote = (note: ImprovExerciseNote) => {
    const freq = 440 * Math.pow(2, (note.midi - 69) / 12);
    audioSynth.playGuitarPluck(freq, Math.max(0.85, note.duration * 0.7), 0.88, {
      stringNumber: note.stringNumber,
      sustainPedal: true,
      pluckSoftness: 0.2,
      vibratoDepthCents: 6,
    });
    setTappedCell({ stringNumber: note.stringNumber, fret: note.fret });
    window.setTimeout(() => setTappedCell(null), 500);
  };

  const scheduleFourBarPass = () => {
    if (!exercise) return;
    const beatMs = (60 / tempoBpm) * 1000;
    const barDurationMs = exercise.beatsPerBar * beatMs;
    const totalExerciseMs = barDurationMs * 4;

    // Schedule backing chord strum on Beat 1 of each bar
    if (includeBackingStrum) {
      for (let b = 0; b < 4; b++) {
        const strumT = window.setTimeout(() => {
          if (!loopActiveRef.current) return;
          audioSynth.playChordStrum(exercise.chordSymbol, (barDurationMs / 1000) * 0.92);
        }, b * barDurationMs);
        timersRef.current.push(strumT);
      }
    }

    // Schedule every note across Bars 1..4
    for (const note of exercise.allNotes) {
      const startMs = ((note.bar - 1) * exercise.beatsPerBar + note.beatStart) * beatMs;
      const noteDurSec = Math.max(0.35, (note.duration * beatMs) / 1000 * 1.12);
      const t = window.setTimeout(() => {
        if (!loopActiveRef.current) return;
        setActiveNoteIdx(note.indexInExercise);
        setActiveBarNum(note.bar);
        const freq = 440 * Math.pow(2, (note.midi - 69) / 12);
        audioSynth.playGuitarPluck(freq, noteDurSec, note.isChordTone ? 0.9 : 0.8, {
          stringNumber: note.stringNumber,
          sustainPedal: true,
          pluckSoftness: 0.2,
          vibratoDepthCents: note.duration >= 1.5 ? 9 : 5,
        });
      }, startMs);
      timersRef.current.push(t);
    }

    // End of 4-bar pass -> loop or stop cleanly
    const endT = window.setTimeout(() => {
      if (!loopActiveRef.current) return;
      if (loopExercise) {
        timersRef.current = [];
        scheduleFourBarPass();
      } else {
        clearPlayback();
      }
    }, totalExerciseMs + 60);
    timersRef.current.push(endT);
  };

  const handleTogglePlayExercise = () => {
    if (isPlayingImprov) {
      clearPlayback();
      return;
    }
    if (!exercise) return;
    clearPlayback();
    loopActiveRef.current = true;
    setIsPlayingImprov(true);
    scheduleFourBarPass();
  };

  if (!progressions || progressions.length === 0) {
    return (
      <div className="bg-stone-900 border border-stone-800 rounded-xl p-5 text-center text-stone-500 text-xs">
        No chord progressions detected. Add chords like [C], [Am], [G7] to the lyrics or notes.
      </div>
    );
  }

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl w-full min-w-0 max-w-full overflow-hidden space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-800 pb-3 min-w-0">
        <div className="flex items-start sm:items-center gap-2 min-w-0">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-stone-100 text-sm tracking-tight">
                Harmonic Chord Progressions &amp; 4-Bar Improv Generator
              </h3>
              <span className="text-[10px] font-mono text-emerald-400">
                · Key of {rootKey} · Scale: {songScale.name}
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-0.5">
              Click any chord card below to instantly generate a playable 4-bar improvisation exercise in that chord&apos;s key based on{' '}
              <span className="text-amber-300 font-medium">{songTitle || 'the current song'}</span>&apos;s scale.
            </p>
          </div>
        </div>

        <div className="text-xs text-stone-400 font-mono shrink-0">
          Total Chords: <span className="text-amber-400 font-bold">{progressions.length}</span>
        </div>
      </div>

      {/* Progressions Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {progressions.map((prog, idx) => {
          const isSelected = selectedChordIdx === idx;
          return (
            <div
              key={`${prog.chord}-${idx}`}
              role="button"
              tabIndex={0}
              onClick={() => handleSelectChord(idx)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectChord(idx);
                }
              }}
              aria-pressed={isSelected}
              className={`rounded-lg p-3 transition-all group flex flex-col justify-between cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isSelected
                  ? 'bg-emerald-950/35 border-emerald-400 shadow-lg shadow-emerald-950/30'
                  : 'bg-stone-950 border-stone-800/90 hover:border-amber-500/50'
              }`}
            >
              <div>
                {/* Chord Header */}
                <div className="flex items-start justify-between">
                  <div>
                    <span
                      className={`text-xl font-black font-mono ${
                        isSelected ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {prog.chord}
                    </span>
                    <span className="ml-2 text-xs font-mono font-bold text-stone-400 bg-stone-900 px-1.5 py-0.5 rounded border border-stone-800">
                      {prog.romanNumeral}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleStrumChordOnly(e, prog.chord)}
                    title="Strum this chord on guitar"
                    className="p-1.5 rounded-md bg-stone-900 hover:bg-amber-500 hover:text-stone-950 text-stone-300 transition-colors"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Root, Swara & Bengali */}
                <div className="mt-2 space-y-1 text-xs">
                  <div className="flex items-center justify-between text-stone-400">
                    <span>Root Note:</span>
                    <span className="font-mono font-bold text-stone-200">
                      {prog.root} (Sa={prog.rootRelativePitch >= 0 ? `+${prog.rootRelativePitch}` : prog.rootRelativePitch})
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-stone-400">
                    <span>Swara (বাংলা):</span>
                    <span className="font-medium text-cyan-300">
                      {prog.rootSwara} · {prog.rootBengaliSwara}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-stone-400">
                    <span>Quality:</span>
                    <span className="font-medium text-amber-200/90">{prog.quality}</span>
                  </div>

                  <div className="flex items-center justify-between text-stone-400">
                    <span>Duration:</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      {prog.duration} beat{prog.duration > 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
              </div>

              {/* Mini Guitar Fret Box + Improv CTA */}
              <div className="mt-3 pt-2.5 border-t border-stone-800/80 space-y-2">
                <div>
                  <div className="flex items-center justify-between text-[10px] text-stone-500 font-mono mb-1">
                    <span>Guitar Frets (6 to 1):</span>
                    <span className="text-stone-400 font-bold">
                      {prog.guitarFrets.join(' ')}
                    </span>
                  </div>

                  {/* 6-string visualization */}
                  <div className="grid grid-cols-6 gap-1 text-center font-mono text-[10px]">
                    {prog.guitarFrets.map((fret, stringIdx) => (
                      <div
                        key={stringIdx}
                        className={`py-0.5 rounded ${
                          fret === 'x'
                            ? 'bg-rose-950/40 text-rose-400 border border-rose-900/40'
                            : fret === 0
                            ? 'bg-emerald-950/40 text-emerald-300 border border-emerald-900/40'
                            : 'bg-stone-900 text-amber-300 border border-stone-800'
                        }`}
                      >
                        {fret}
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  className={`w-full py-1 px-2 rounded-md text-[10px] font-mono font-bold flex items-center justify-center gap-1 transition-colors ${
                    isSelected
                      ? 'bg-emerald-500 text-stone-950'
                      : 'bg-stone-900 text-amber-300/90 group-hover:bg-amber-500/15 border border-stone-800 group-hover:border-amber-500/40'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  {isSelected ? '4-Bar Exercise Active' : 'Generate 4-Bar Improv'}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* GENERATED 4-BAR IMPROVISATION EXERCISE STUDIO */}
      {exercise && (
        <div
          ref={exercisePanelRef}
          className="bg-stone-950 border border-emerald-500/40 rounded-xl p-3.5 sm:p-5 space-y-4 shadow-2xl"
        >
          {/* Exercise Header & Playback Controls */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-stone-800 pb-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 shrink-0 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                <Music2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-bold text-stone-100 text-sm">
                    4-Bar Improvisation Exercise over{' '}
                    <span className="text-amber-300 font-mono">{exercise.chordSymbol}</span>
                  </h4>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-300">
                    {exercise.exerciseScaleName}
                  </span>
                </div>
                <p className="text-xs text-stone-400 mt-0.5">
                  Derived from song&apos;s <span className="text-cyan-300">{exercise.songScaleName}</span> scale ·{' '}
                  {exercise.beatsPerBar}/4 meter · Guitar Position Frets {exercise.boxRange.minFret}–
                  {exercise.boxRange.maxFret}
                </p>
              </div>
            </div>

            {/* Playback & Variation Controls */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleTogglePlayExercise}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  isPlayingImprov
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                }`}
              >
                {isPlayingImprov ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Play 4 Bars
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  clearPlayback();
                  setVariationSeed((v) => v + 1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 hover:border-amber-400 text-stone-200 text-xs font-bold transition-colors"
                title="Generate a fresh 4-bar melodic variation"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                New Phrase
              </button>

              <button
                type="button"
                onClick={() => {
                  clearPlayback();
                  setSelectedChordIdx(null);
                }}
                className="p-1.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-800 text-stone-400 hover:text-stone-200 transition-colors"
                title="Close exercise"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Style, Scale Mode, Tempo & Options Bar */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-center bg-stone-900/70 border border-stone-800 rounded-xl p-3">
            {/* Improv Style */}
            <div className="xl:col-span-5 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 mr-1">
                Style:
              </span>
              {STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    clearPlayback();
                    setImprovStyle(opt.id);
                  }}
                  title={opt.hint}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                    improvStyle === opt.id
                      ? 'bg-amber-500 text-stone-950'
                      : 'bg-stone-950 border border-stone-800 text-stone-300 hover:border-stone-600'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Scale Perspective Toggle */}
            <div className="xl:col-span-4 flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 mr-1">
                Key Mode:
              </span>
              <button
                type="button"
                onClick={() => {
                  clearPlayback();
                  setScaleMode('modal');
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  scaleMode === 'modal'
                    ? 'bg-emerald-500 text-stone-950'
                    : 'bg-stone-950 border border-stone-800 text-stone-300 hover:border-stone-600'
                }`}
                title="Adapts the song's active scale into this chord's tonal center"
              >
                Song Scale Mode
              </button>
              <button
                type="button"
                onClick={() => {
                  clearPlayback();
                  setScaleMode('parallel');
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                  scaleMode === 'parallel'
                    ? 'bg-cyan-500 text-stone-950'
                    : 'bg-stone-950 border border-stone-800 text-stone-300 hover:border-stone-600'
                }`}
                title={`Transposes the song's exact scale formula into ${exercise.chordRoot}`}
              >
                Transpose to {exercise.chordRoot}
              </button>
            </div>

            {/* Tempo, Backing & Loop */}
            <div className="xl:col-span-3 flex flex-wrap items-center justify-start xl:justify-end gap-3 text-[11px] font-mono text-stone-300">
              <div className="flex items-center gap-1.5">
                <span className="text-amber-400 font-bold">{tempoBpm} BPM</span>
                <input
                  type="range"
                  min={60}
                  max={140}
                  value={tempoBpm}
                  onChange={(e) => {
                    clearPlayback();
                    setTempoBpm(Number(e.target.value));
                  }}
                  className="w-20 accent-amber-500 cursor-pointer"
                />
              </div>

              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBackingStrum}
                  onChange={(e) => setIncludeBackingStrum(e.target.checked)}
                  className="accent-emerald-500"
                />
                Chord
              </label>

              <button
                type="button"
                onClick={() => setLoopExercise((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border transition-colors ${
                  loopExercise
                    ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                    : 'bg-stone-950 border-stone-800 text-stone-400'
                }`}
              >
                <Repeat className="w-3 h-3" />
                Loop
              </button>
            </div>
          </div>

          {/* Target Scale Palette in This Key */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-900/50 border border-stone-800 rounded-xl px-3 py-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 mr-1">
                Target Tones ({exercise.chordRoot}):
              </span>
              {exercise.scaleNotes.map((tone) => (
                <button
                  key={`${tone.pitchClass}-${tone.degree}`}
                  type="button"
                  onClick={() => {
                    const midi = 60 + tone.pitchClass;
                    const freq = 440 * Math.pow(2, (midi - 69) / 12);
                    audioSynth.playGuitarPluck(freq, 1.2, 0.86, { vibratoDepthCents: 6 });
                  }}
                  className={`px-2 py-1 rounded-md border font-mono text-[11px] flex items-center gap-1 transition-colors ${
                    tone.interval === 0
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold'
                      : tone.isChordTone
                      ? 'bg-cyan-500/15 border-cyan-500/50 text-cyan-200 font-bold'
                      : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-emerald-500/50'
                  }`}
                  title={tone.isChordTone ? 'Chord Target Tone (Safe landing note)' : 'Scale Passing Tone'}
                >
                  <span>{tone.noteName}</span>
                  <span className="text-[9px] opacity-80">{tone.degree}</span>
                  <span className="text-[10px] text-emerald-300">{tone.bengaliSymbol}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[10px] font-mono text-stone-400">
              <span className="text-amber-300">■ Root</span>
              <span className="text-cyan-300">■ Chord Tone</span>
              <span className="text-stone-300">■ Scale Color</span>
            </div>
          </div>

          {/* 4-Bar Exercise Measure Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {exercise.bars.map((bar) => {
              const isBarActive = isPlayingImprov && activeBarNum === bar.barNumber;
              return (
                <div
                  key={bar.barNumber}
                  className={`rounded-xl p-3 border transition-all space-y-2.5 ${
                    isBarActive
                      ? 'bg-emerald-950/25 border-emerald-400 shadow-md shadow-emerald-950/30'
                      : 'bg-stone-900/70 border-stone-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-200 font-mono">
                      {bar.focusLabel}
                    </span>
                    <span className="text-[10px] font-mono text-amber-300 bg-stone-950 px-2 py-0.5 rounded border border-stone-800">
                      Chord: {exercise.chordSymbol}
                    </span>
                  </div>

                  {/* Notes inside this Bar */}
                  <div className="flex flex-wrap gap-1.5">
                    {bar.notes.map((note) => {
                      const isPlayingThis = isPlayingImprov && activeNoteIdx === note.indexInExercise;
                      return (
                        <button
                          key={note.id}
                          type="button"
                          onClick={() => playSingleExerciseNote(note)}
                          className={`px-2 py-1.5 rounded-lg border text-left transition-all min-w-[62px] flex flex-col justify-between ${
                            isPlayingThis
                              ? 'bg-amber-400 text-stone-950 border-white scale-105 shadow-lg'
                              : note.isChordTone
                              ? 'bg-stone-950 border-cyan-500/40 hover:border-amber-400 text-stone-100'
                              : 'bg-stone-950 border-stone-800 hover:border-emerald-400 text-stone-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                            <span
                              className={`font-black ${
                                isPlayingThis
                                  ? 'text-stone-950'
                                  : note.degree === '1'
                                  ? 'text-amber-400'
                                  : note.isChordTone
                                  ? 'text-cyan-300'
                                  : 'text-emerald-300'
                              }`}
                            >
                              {note.noteName}
                            </span>
                            <span className="opacity-75 text-[9px]">{note.bengaliSymbol}</span>
                          </div>

                          <div
                            className={`text-[9px] font-mono mt-0.5 ${
                              isPlayingThis ? 'text-stone-900 font-bold' : 'text-stone-400'
                            }`}
                          >
                            S{note.stringNumber}·f{note.fret} ({note.degree})
                          </div>

                          <div
                            className={`text-[8.5px] font-mono ${
                              isPlayingThis ? 'text-stone-900' : 'text-stone-500'
                            }`}
                          >
                            {note.duration}b
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Synced Fretboard Preview */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-stone-400">
                Interactive Neck Position · Click any fret to improvise freely in{' '}
                <strong className="text-amber-300">{exercise.exerciseScaleName}</strong>
              </span>
              <button
                type="button"
                onClick={() => setShowBoxOnly((prev) => !prev)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-mono font-bold transition-colors border ${
                  showBoxOnly
                    ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                    : 'bg-stone-900 border-stone-700 text-stone-300'
                }`}
              >
                {showBoxOnly
                  ? `Focused Box (${exercise.boxRange.minFret}–${exercise.boxRange.maxFret}fr)`
                  : 'Full Neck (0–15fr)'}
              </button>
            </div>

            <InteractiveGuitarNeck
              rootPitchClass={exercise.chordRootPc}
              highlightedPitchClasses={neckHighlightMap}
              activeCells={activeCells}
              minFretWindow={showBoxOnly ? exercise.boxRange.minFret : 0}
              maxFretWindow={showBoxOnly ? exercise.boxRange.maxFret : 15}
              title={`${exercise.chordSymbol} · ${exercise.exerciseScaleName}`}
              subtitle="Amber = Chord Root · Cyan = Chord Tones · Emerald = Scale Notes · Glowing Ring = Current Exercise Note"
            />
          </div>
        </div>
      )}
    </div>
  );
};

void CHROMATIC_NOTES;
