/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { GUITAR_TUNING_MIDI, midiToNoteName, CHROMATIC_NOTES } from '../musicology/swaraCalculator';
import { audioSynth } from '../musicology/audioPlayer';

export interface FretHighlightCell {
  stringNumber: number; // 1 (High E) .. 6 (Low E)
  fret: number;
  label?: string;
  subLabel?: string;
  isRoot?: boolean;
  isAccent?: boolean; // e.g., blue note or Whole/Half step target
}

interface InteractiveGuitarNeckProps {
  rootPitchClass: number; // 0 = C .. 11 = B
  highlightedPitchClasses?: Map<number, { label: string; isRoot?: boolean; isAccent?: boolean }>;
  explicitCells?: FretHighlightCell[];
  activeCells?: Array<{ stringNumber: number; fret: number }>;
  minFretWindow?: number;
  maxFretWindow?: number;
  numFrets?: number;
  labelMode?: 'note' | 'degree' | 'swara';
  onFretTapped?: (info: { stringNumber: number; fret: number; noteName: string; midi: number }) => void;
  title?: string;
  subtitle?: string;
}

const FRET_MARKERS = [3, 5, 7, 9, 15];

export const InteractiveGuitarNeck: React.FC<InteractiveGuitarNeckProps> = ({
  rootPitchClass,
  highlightedPitchClasses,
  explicitCells,
  activeCells = [],
  minFretWindow = 0,
  maxFretWindow = 15,
  numFrets = 16,
  onFretTapped,
  title,
  subtitle,
}) => {
  const [lastTapped, setLastTapped] = useState<{
    stringNumber: number;
    fret: number;
    noteName: string;
    freq: number;
  } | null>(null);

  const explicitLookup = new Map<string, FretHighlightCell>();
  if (explicitCells) {
    for (const cell of explicitCells) {
      explicitLookup.set(`${cell.stringNumber}-${cell.fret}`, cell);
    }
  }

  const activeSet = new Set(activeCells.map((c) => `${c.stringNumber}-${c.fret}`));

  const handlePluckFret = (stringNumber: number, fret: number, midi: number, noteName: string) => {
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    // Use audioSynth.playGuitarPluck which initializes AudioContext & multiSampledGuitar safely
    audioSynth.playGuitarPluck(freq, 1.5, 0.86, {
      stringNumber,
      sustainPedal: audioSynth.getSustainPedal(),
      pluckSoftness: 0.22,
      vibratoDepthCents: 6,
    });
    setLastTapped({ stringNumber, fret, noteName, freq });
    if (onFretTapped) {
      onFretTapped({ stringNumber, fret, noteName, midi });
    }
  };

  return (
    <div className="bg-stone-950 border border-stone-800 rounded-xl p-3 sm:p-4 shadow-inner w-full min-w-0 max-w-full">
      {(title || lastTapped) && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="min-w-0">
            {title && (
              <div className="text-xs font-bold text-stone-200 tracking-tight">{title}</div>
            )}
            {subtitle && <div className="text-[11px] text-stone-400">{subtitle}</div>}
          </div>
          {lastTapped && (
            <div className="text-[11px] font-mono bg-stone-900 border border-stone-800 px-2.5 py-1 rounded-lg text-stone-300 shrink-0">
              <span className="text-amber-400 font-bold">{lastTapped.noteName}</span>
              <span className="text-stone-500"> · Str {lastTapped.stringNumber}, Fr {lastTapped.fret}</span>
              <span className="text-stone-500"> · {lastTapped.freq.toFixed(1)} Hz</span>
            </div>
          )}
        </div>
      )}

      <div className="overflow-x-auto pb-1.5 w-full max-w-full">
        <div className="min-w-[880px] select-none bg-stone-950/90 rounded-lg p-2 border border-stone-900">
          {/* Fret Numbers */}
          <div
            className="grid gap-0 text-center font-mono text-[10px] text-stone-400 mb-1"
            style={{ gridTemplateColumns: `46px repeat(${numFrets}, minmax(0, 1fr))` }}
          >
            <div className="text-stone-500">Str</div>
            {Array.from({ length: numFrets }).map((_, f) => {
              const inWindow = f >= minFretWindow && f <= maxFretWindow;
              return (
                <div
                  key={f}
                  className={`flex flex-col items-center justify-center ${
                    inWindow ? '' : 'opacity-35'
                  }`}
                >
                  <span
                    className={
                      f === 12 || FRET_MARKERS.includes(f)
                        ? 'text-amber-400 font-bold'
                        : 'text-stone-400'
                    }
                  >
                    {f === 0 ? 'Open' : f}
                  </span>
                </div>
              );
            })}
          </div>

          {/* 6 Strings */}
          <div className="flex flex-col gap-1.5 relative py-1">
            {GUITAR_TUNING_MIDI.map((stringInfo) => {
              const thicknessClass =
                stringInfo.stringNumber === 6
                  ? 'h-1.5'
                  : stringInfo.stringNumber >= 4
                  ? 'h-1'
                  : 'h-0.5';

              return (
                <div
                  key={stringInfo.stringNumber}
                  className="grid items-center relative"
                  style={{ gridTemplateColumns: `46px repeat(${numFrets}, minmax(0, 1fr))` }}
                >
                  <div className="flex items-center gap-1 font-mono text-[11px] font-bold text-stone-400 pr-1.5">
                    <span className="text-[10px] text-stone-500 w-3">{stringInfo.stringNumber}</span>
                    <span className="text-amber-300">{stringInfo.name}</span>
                  </div>

                  {/* Acoustic String Wire */}
                  <div
                    className={`absolute left-[46px] right-0 ${thicknessClass} bg-gradient-to-r from-amber-700/60 via-stone-400 to-amber-700/60 pointer-events-none z-0 rounded`}
                  />

                  {Array.from({ length: numFrets }).map((_, fret) => {
                    const midi = stringInfo.midi + fret;
                    const noteName = midiToNoteName(midi);
                    const noteBase = CHROMATIC_NOTES[midi % 12];
                    const pc = midi % 12;
                    const inWindow = fret >= minFretWindow && fret <= maxFretWindow;

                    const explicit = explicitLookup.get(`${stringInfo.stringNumber}-${fret}`);
                    const pcMatch =
                      !explicitCells && inWindow ? highlightedPitchClasses?.get(pc) : undefined;

                    const isMatched = Boolean(explicit || pcMatch);
                    const isRoot = explicit ? explicit.isRoot : pcMatch ? pcMatch.isRoot : pc === rootPitchClass;
                    const isAccent = explicit ? explicit.isAccent : pcMatch?.isAccent;
                    const isActiveNow = activeSet.has(`${stringInfo.stringNumber}-${fret}`);

                    const displayLabel = explicit?.label ?? pcMatch?.label ?? noteBase;

                    return (
                      <button
                        key={fret}
                        type="button"
                        onClick={() => handlePluckFret(stringInfo.stringNumber, fret, midi, noteName)}
                        title={`String ${stringInfo.stringNumber}, Fret ${fret} · ${noteName}`}
                        className={`h-8 flex items-center justify-center relative cursor-pointer z-10 border-r border-stone-800/80 transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 ${
                          fret === 0
                            ? 'bg-stone-900/85 border-r-2 border-r-amber-500/45'
                            : inWindow
                            ? 'hover:bg-amber-500/10'
                            : 'opacity-40 hover:opacity-80'
                        }`}
                      >
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-mono transition-all ${
                            isActiveNow
                              ? 'bg-amber-300 text-stone-950 font-black scale-125 ring-2 ring-white shadow-lg shadow-amber-400/60'
                              : isMatched && isRoot
                              ? 'bg-amber-500 text-stone-950 font-black ring-2 ring-amber-300/70 shadow-md shadow-amber-500/30'
                              : isMatched && isAccent
                              ? 'bg-cyan-500 text-stone-950 font-black ring-1 ring-cyan-200 shadow-md shadow-cyan-500/30'
                              : isMatched
                              ? 'bg-emerald-500 text-stone-950 font-bold ring-1 ring-emerald-300/70'
                              : 'bg-stone-900/90 border border-stone-800 text-stone-500 hover:border-amber-400/60 hover:text-stone-200'
                          }`}
                        >
                          {isMatched ? displayLabel : noteBase}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Fret Dots */}
          <div
            className="grid gap-0 text-center font-mono text-[9px] text-stone-600 mt-1"
            style={{ gridTemplateColumns: `46px repeat(${numFrets}, minmax(0, 1fr))` }}
          >
            <div></div>
            {Array.from({ length: numFrets }).map((_, f) => (
              <div key={f} className="flex justify-center">
                {FRET_MARKERS.includes(f) && (
                  <div className="w-1.5 h-1.5 rounded-full bg-stone-700" />
                )}
                {f === 12 && (
                  <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
