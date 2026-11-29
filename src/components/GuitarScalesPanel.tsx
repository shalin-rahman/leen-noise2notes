/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Music2, Play, Square, Volume2, Sparkles, Check } from 'lucide-react';
import {
  CHROMATIC_NOTES,
  GUITAR_TUNING_MIDI,
  midiToNoteName,
} from '../musicology/swaraCalculator';
import {
  GUITAR_SCALES,
  GuitarScaleDef,
  WATCH_KEY_LABELS,
  getScaleBoxWindows,
  normalizeKeyToSharp,
} from '../musicology/guitarTheory';
import { audioSynth } from '../musicology/audioPlayer';
import { InteractiveGuitarNeck } from './InteractiveGuitarNeck';

interface GuitarScalesPanelProps {
  initialRootKey?: string;
  onSelectRootKey?: (key: string) => void;
}

type ScaleLabelView = 'note' | 'degree' | 'swara';

export const GuitarScalesPanel: React.FC<GuitarScalesPanelProps> = ({
  initialRootKey = 'C',
  onSelectRootKey,
}) => {
  const normalizedInitRoot = normalizeKeyToSharp(initialRootKey);

  const [rootKey, setRootKey] = useState<string>(normalizedInitRoot);
  const [selectedScaleId, setSelectedScaleId] = useState<GuitarScaleDef['id']>('major-pentatonic');
  const [selectedBoxId, setSelectedBoxId] = useState<string>('all');
  const [labelView, setLabelView] = useState<ScaleLabelView>('note');
  const [playSpeedBpm, setPlaySpeedBpm] = useState<number>(102);
  const [includeBackingChord, setIncludeBackingChord] = useState<boolean>(true);
  const [isPlayingScale, setIsPlayingScale] = useState<boolean>(false);
  const [activeCells, setActiveCells] = useState<Array<{ stringNumber: number; fret: number }>>([]);
  const [activeDegreeIdx, setActiveDegreeIdx] = useState<number | null>(null);

  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setIsPlayingScale(false);
    setActiveCells([]);
    setActiveDegreeIdx(null);
  };

  useEffect(() => {
    setRootKey(normalizedInitRoot);
  }, [normalizedInitRoot]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const scaleDef = GUITAR_SCALES.find((s) => s.id === selectedScaleId) || GUITAR_SCALES[0];
  const rootPc = Math.max(0, CHROMATIC_NOTES.indexOf(rootKey));
  const boxWindows = useMemo(() => getScaleBoxWindows(rootKey), [rootKey]);
  const activeBox = boxWindows.find((b) => b.id === selectedBoxId) || boxWindows[0];

  // Build pitch-class lookup for InteractiveGuitarNeck
  const highlightedPitchClasses = useMemo(() => {
    const map = new Map<number, { label: string; isRoot?: boolean; isAccent?: boolean }>();
    scaleDef.intervals.forEach((semi, idx) => {
      const pc = (rootPc + semi) % 12;
      const label =
        labelView === 'note'
          ? CHROMATIC_NOTES[pc]
          : labelView === 'degree'
          ? scaleDef.degreeLabels[idx]
          : scaleDef.swaraLabels[idx];

      map.set(pc, {
        label,
        isRoot: idx === 0,
        isAccent: semi === 6 || semi === 3 || semi === 4, // highlight 3rd or blue note
      });
    });
    return map;
  }, [scaleDef, rootPc, labelView]);

  // Build playable sequence of frets inside the chosen box window (or natural octave run)
  const playableSequence = useMemo(() => {
    const minFret = activeBox.id === 'all' ? 0 : activeBox.minFret;
    const maxFret = activeBox.id === 'all' ? 12 : activeBox.maxFret;

    const candidates: Array<{
      stringNumber: number;
      fret: number;
      midi: number;
      noteName: string;
      degreeIdx: number;
    }> = [];

    const scalePcSet = new Map<number, number>();
    scaleDef.intervals.forEach((semi, idx) => {
      scalePcSet.set((rootPc + semi) % 12, idx);
    });

    // Collect scale notes ordered strictly by ascending pitch (string 6 -> 1)
    for (const sInfo of [...GUITAR_TUNING_MIDI].sort((a, b) => b.stringNumber - a.stringNumber)) {
      for (let f = minFret; f <= maxFret; f++) {
        const midi = sInfo.midi + f;
        const pc = midi % 12;
        const degIdx = scalePcSet.get(pc);
        if (degIdx !== undefined) {
          candidates.push({
            stringNumber: sInfo.stringNumber,
            fret: f,
            midi,
            noteName: midiToNoteName(midi),
            degreeIdx: degIdx,
          });
        }
      }
    }

    // Deduplicate identical MIDI pitches preferring comfortable box strings
    const uniqueByMidi = new Map<number, (typeof candidates)[0]>();
    for (const c of candidates) {
      if (!uniqueByMidi.has(c.midi)) {
        uniqueByMidi.set(c.midi, c);
      }
    }

    const sorted = Array.from(uniqueByMidi.values()).sort((a, b) => a.midi - b.midi);

    // If Full Neck, start cleanly on first Root note and span up ~2 octaves so it sounds musical
    if (activeBox.id === 'all') {
      const firstRootIdx = sorted.findIndex((n) => n.degreeIdx === 0);
      if (firstRootIdx >= 0) {
        const rootMidi = sorted[firstRootIdx].midi;
        return sorted.filter((n) => n.midi >= rootMidi && n.midi <= rootMidi + 24);
      }
    }

    return sorted;
  }, [activeBox, scaleDef, rootPc]);

  const backingChordSymbol = useMemo(() => {
    const isMinorLike =
      selectedScaleId === 'minor-pentatonic' ||
      selectedScaleId === 'natural-minor' ||
      selectedScaleId === 'blues' ||
      selectedScaleId === 'dorian' ||
      selectedScaleId === 'harmonic-minor';
    return isMinorLike ? `${rootKey}m` : rootKey;
  }, [rootKey, selectedScaleId]);

  const handlePlayScale = (direction: 'up' | 'down' | 'updown') => {
    if (isPlayingScale) {
      clearTimers();
      return;
    }
    if (playableSequence.length === 0) return;
    clearTimers();
    setIsPlayingScale(true);

    const sequence =
      direction === 'up'
        ? playableSequence
        : direction === 'down'
        ? [...playableSequence].reverse()
        : [...playableSequence, ...[...playableSequence].reverse().slice(1)];

    const stepMs = (60 / playSpeedBpm) * 500; // eighth-note scale run feel

    if (includeBackingChord) {
      audioSynth.playChordStrum(backingChordSymbol, 2.4);
    }

    sequence.forEach((item, idx) => {
      const t = window.setTimeout(() => {
        setActiveCells([{ stringNumber: item.stringNumber, fret: item.fret }]);
        setActiveDegreeIdx(item.degreeIdx);
        const freq = 440 * Math.pow(2, (item.midi - 69) / 12);
        const isLast = idx === sequence.length - 1;
        audioSynth.playGuitarPluck(freq, isLast ? 1.8 : 0.75, item.degreeIdx === 0 ? 0.92 : 0.82, {
          stringNumber: item.stringNumber,
          sustainPedal: true,
          pluckSoftness: 0.22,
          vibratoDepthCents: isLast ? 8 : 4,
        });

        // Re-strum backing chord gently halfway through up-down run
        if (includeBackingChord && idx > 0 && idx % 8 === 0) {
          audioSynth.playChordStrum(backingChordSymbol, 2.2);
        }

        if (isLast) {
          const endT = window.setTimeout(() => {
            clearTimers();
          }, 950);
          timersRef.current.push(endT);
        }
      }, idx * stepMs + (includeBackingChord ? 120 : 0));
      timersRef.current.push(t);
    });
  };

  // Relative Major/Minor info badge
  const relativeInfo = useMemo(() => {
    const isMajorFamily =
      selectedScaleId === 'major' ||
      selectedScaleId === 'major-pentatonic' ||
      selectedScaleId === 'mixolydian';
    if (isMajorFamily) {
      const relMinor = CHROMATIC_NOTES[(rootPc + 9) % 12];
      return `Shares exact notes with ${relMinor} Minor${
        selectedScaleId === 'major-pentatonic' ? ' Pentatonic' : ''
      }`;
    }
    const relMajor = CHROMATIC_NOTES[(rootPc + 3) % 12];
    return `Shares exact notes with ${relMajor} Major${
      selectedScaleId === 'minor-pentatonic' ? ' Pentatonic' : ''
    }`;
  }, [selectedScaleId, rootPc]);

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl space-y-4 w-full min-w-0 max-w-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-stone-800 pb-3">
        <div className="flex items-start sm:items-center gap-2.5">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Music2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-stone-100 text-sm tracking-tight">
                Major, Pentatonic &amp; Modal Guitar Scales Explorer
              </h3>
              <span className="text-[11px] font-mono text-cyan-400">
                · {rootKey} {scaleDef.name} ({scaleDef.ragaHint})
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-0.5">{scaleDef.description}</p>
          </div>
        </div>

        {/* Display Label Mode */}
        <div className="flex items-center gap-1 bg-stone-950 p-1 rounded-lg border border-stone-800 self-start lg:self-auto shrink-0">
          {(
            [
              { id: 'note', label: 'Notes' },
              { id: 'degree', label: 'Degrees' },
              { id: 'swara', label: 'Swaras (সা)' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setLabelView(mode.id)}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${
                labelView === mode.id
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Controls: Root Key + Scale Selector + Box Position */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Root Key */}
        <div className="lg:col-span-5 bg-stone-950 border border-stone-800 rounded-xl p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
              1. Root Key (All 12 Keys)
            </span>
            {onSelectRootKey && (
              <button
                type="button"
                onClick={() => onSelectRootKey(rootKey)}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold transition-colors border ${
                  normalizedInitRoot === rootKey
                    ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                    : 'bg-stone-900 hover:bg-stone-800 border-amber-500/50 text-amber-300'
                }`}
              >
                {normalizedInitRoot === rootKey ? (
                  <>
                    <Check className="w-3 h-3" />
                    Studio Key: {rootKey}
                  </>
                ) : (
                  <>Set Studio Key → {rootKey}</>
                )}
              </button>
            )}
          </div>
          <div className="grid grid-cols-6 gap-1">
            {WATCH_KEY_LABELS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  clearTimers();
                  setRootKey(item.key);
                }}
                className={`py-1.5 rounded-lg font-mono text-xs font-bold transition-colors ${
                  rootKey === item.key
                    ? 'bg-amber-500 text-stone-950'
                    : 'bg-stone-900 border border-stone-800 text-stone-300 hover:border-amber-500/50'
                }`}
                title={item.display}
              >
                {item.short}
              </button>
            ))}
          </div>
          <div className="text-[10px] font-mono text-emerald-400">{relativeInfo}</div>
        </div>

        {/* Scale Type Selector */}
        <div className="lg:col-span-7 bg-stone-950 border border-stone-800 rounded-xl p-3 space-y-2">
          <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
            2. Scale / Pentatonic Pattern
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {GUITAR_SCALES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  clearTimers();
                  setSelectedScaleId(s.id);
                }}
                className={`p-2 rounded-lg border text-left transition-colors ${
                  selectedScaleId === s.id
                    ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200'
                    : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                }`}
              >
                <div className="text-xs font-bold truncate">{s.name}</div>
                <div className="text-[10px] font-mono text-stone-400 truncate">{s.ragaHint}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Box Position, Formula Strip & Interactive Playback Bar */}
      <div className="bg-stone-950 border border-stone-800 rounded-xl p-3 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          {/* CAGED Box Window Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400 mr-1">
              Fretboard Box:
            </span>
            {boxWindows.map((box) => (
              <button
                key={box.id}
                type="button"
                onClick={() => {
                  clearTimers();
                  setSelectedBoxId(box.id);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-colors ${
                  selectedBoxId === box.id
                    ? 'bg-cyan-500 text-stone-950'
                    : 'bg-stone-900 border border-stone-800 text-stone-300 hover:border-stone-600'
                }`}
              >
                {box.label}
              </button>
            ))}
          </div>

          {/* Interactive Scale Playback Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handlePlayScale('up')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                isPlayingScale
                  ? 'bg-rose-500 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
              }`}
            >
              {isPlayingScale ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Play Ascending
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handlePlayScale('down')}
              disabled={isPlayingScale}
              className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 hover:border-amber-400 text-stone-200 text-xs font-bold disabled:opacity-40 transition-colors"
            >
              Descending
            </button>

            <button
              type="button"
              onClick={() => handlePlayScale('updown')}
              disabled={isPlayingScale}
              className="px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 hover:border-emerald-400 text-stone-200 text-xs font-bold disabled:opacity-40 transition-colors"
            >
              Up &amp; Down
            </button>

            <button
              type="button"
              onClick={() => audioSynth.playChordStrum(backingChordSymbol, 2.2)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/70 text-xs font-bold transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Strum {backingChordSymbol}
            </button>

            <label className="inline-flex items-center gap-1.5 text-[11px] font-mono text-stone-300 ml-1 cursor-pointer">
              <input
                type="checkbox"
                checked={includeBackingChord}
                onChange={(e) => setIncludeBackingChord(e.target.checked)}
                className="accent-emerald-500"
              />
              Chord Backing
            </label>

            <div className="flex items-center gap-1.5 text-[11px] font-mono text-stone-400">
              <span>{playSpeedBpm} BPM</span>
              <input
                type="range"
                min={65}
                max={150}
                value={playSpeedBpm}
                onChange={(e) => setPlaySpeedBpm(Number(e.target.value))}
                className="w-20 accent-amber-500 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Scale Notes & Step Formula Strip */}
        <div className="pt-2 border-t border-stone-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {scaleDef.intervals.map((semi, idx) => {
              const pc = (rootPc + semi) % 12;
              const noteName = CHROMATIC_NOTES[pc];
              const isActiveDeg = activeDegreeIdx === idx;
              return (
                <button
                  key={`${semi}-${idx}`}
                  type="button"
                  onClick={() => {
                    const freq = 440 * Math.pow(2, (60 + pc - 69) / 12);
                    audioSynth.playGuitarPluck(freq, 1.3, 0.85, { vibratoDepthCents: 6 });
                  }}
                  className={`px-2.5 py-1 rounded-lg border font-mono text-xs transition-all flex items-center gap-1.5 ${
                    isActiveDeg
                      ? 'bg-amber-400 text-stone-950 border-white font-black scale-105'
                      : idx === 0
                      ? 'bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold'
                      : 'bg-stone-900 border-stone-800 text-stone-200 hover:border-emerald-400'
                  }`}
                >
                  <span>{noteName}</span>
                  <span className="text-[10px] text-stone-400">{scaleDef.degreeLabels[idx]}</span>
                  <span className="text-[10px] text-cyan-300">{scaleDef.swaraLabels[idx]}</span>
                </button>
              );
            })}
          </div>

          <div className="text-[11px] font-mono text-stone-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Steps: {scaleDef.stepPattern.join(' – ')}</span>
          </div>
        </div>
      </div>

      {/* Interactive Guitar Neck */}
      <InteractiveGuitarNeck
        rootPitchClass={rootPc}
        highlightedPitchClasses={highlightedPitchClasses}
        activeCells={activeCells}
        minFretWindow={activeBox.minFret}
        maxFretWindow={activeBox.maxFret}
        title={`${rootKey} ${scaleDef.name} · ${activeBox.label}`}
        subtitle="Amber = Root Tonic (1 / সা) · Cyan = Characteristic 3rd/Blue Note · Emerald = Scale Tone · Tap any fret to play"
      />
    </div>
  );
};
