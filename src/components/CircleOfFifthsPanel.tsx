/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Disc, Play, Square, Volume2, Sparkles, ArrowRight, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { CHROMATIC_NOTES } from '../musicology/swaraCalculator';
import {
  CIRCLE_OF_FIFTHS,
  CircleOfFifthsEntry,
  buildTheoryChord,
  normalizeKeyToSharp,
} from '../musicology/guitarTheory';
import { audioSynth } from '../musicology/audioPlayer';
import { ChordDiagramCard } from './ChordDiagramCard';
import { InteractiveGuitarNeck } from './InteractiveGuitarNeck';

interface CircleOfFifthsPanelProps {
  rootKey?: string;
  onSelectRootKey?: (key: string) => void;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeAnnularSector(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number
) {
  const outerStart = polarToCartesian(cx, cy, outerR, startDeg);
  const outerEnd = polarToCartesian(cx, cy, outerR, endDeg);
  const innerEnd = polarToCartesian(cx, cy, innerR, endDeg);
  const innerStart = polarToCartesian(cx, cy, innerR, startDeg);

  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const CircleOfFifthsPanel: React.FC<CircleOfFifthsPanelProps> = ({
  rootKey,
  onSelectRootKey,
}) => {
  const initialIndex = useMemo(() => {
    if (!rootKey) return 0;
    const normalized = normalizeKeyToSharp(rootKey);
    const idx = CIRCLE_OF_FIFTHS.findIndex(
      (entry) => entry.majorKey.toUpperCase() === normalized
    );
    return idx >= 0 ? idx : 0;
  }, [rootKey]);

  const [selectedIndex, setSelectedIndex] = useState<number>(initialIndex);
  const [focusMode, setFocusMode] = useState<'major' | 'minor'>('major');
  const [autoSyncStudioKey, setAutoSyncStudioKey] = useState<boolean>(false);
  const [previewChordName, setPreviewChordName] = useState<string>(
    CIRCLE_OF_FIFTHS[initialIndex].majorKey
  );
  const [playingProgName, setPlayingProgName] = useState<string | null>(null);
  const [activeProgStep, setActiveProgStep] = useState<number | null>(null);
  const progTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSelectedIndex(initialIndex);
    const entry = CIRCLE_OF_FIFTHS[initialIndex];
    setPreviewChordName(focusMode === 'major' ? entry.majorKey : entry.minorKey);
  }, [initialIndex]);

  const selectedEntry: CircleOfFifthsEntry = CIRCLE_OF_FIFTHS[selectedIndex];
  const ivNeighborIdx = (selectedIndex + 11) % 12; // Counter-clockwise = IV Subdominant
  const vNeighborIdx = (selectedIndex + 1) % 12; // Clockwise = V Dominant
  const isSyncedWithStudio =
    Boolean(rootKey) && normalizeKeyToSharp(rootKey!) === selectedEntry.majorKey.toUpperCase();

  const stopProgression = () => {
    if (progTimerRef.current !== null) {
      window.clearTimeout(progTimerRef.current);
      progTimerRef.current = null;
    }
    setPlayingProgName(null);
    setActiveProgStep(null);
  };

  useEffect(() => {
    return () => {
      if (progTimerRef.current !== null) {
        window.clearTimeout(progTimerRef.current);
      }
    };
  }, []);

  const handleSelectSlice = (idx: number, mode: 'major' | 'minor') => {
    stopProgression();
    const entry = CIRCLE_OF_FIFTHS[idx];
    setSelectedIndex(idx);
    setFocusMode(mode);
    const chordToPlay = mode === 'major' ? entry.majorKey : entry.minorKey;
    setPreviewChordName(chordToPlay);
    audioSynth.playChordStrum(chordToPlay, 2.0);
    if (autoSyncStudioKey && onSelectRootKey) {
      onSelectRootKey(entry.majorKey);
    }
  };

  const handleSelectChord = (chordName: string) => {
    stopProgression();
    setPreviewChordName(chordName);
    audioSynth.playChordStrum(chordName, 2.0);
  };

  const handlePlayProgression = (prog: { name: string; chords: string[] }) => {
    if (playingProgName === prog.name) {
      stopProgression();
      return;
    }
    stopProgression();
    setPlayingProgName(prog.name);

    let step = 0;
    const playStep = () => {
      const chordName = prog.chords[step % prog.chords.length];
      setActiveProgStep(step % prog.chords.length);
      setPreviewChordName(chordName);
      audioSynth.playChordStrum(chordName, 1.85);
      step++;
      if (step < prog.chords.length * 2) {
        progTimerRef.current = window.setTimeout(playStep, 1150);
      } else {
        progTimerRef.current = window.setTimeout(() => {
          setPlayingProgName(null);
          setActiveProgStep(null);
        }, 1200);
      }
    };

    playStep();
  };

  // Highlight selected key scale on the neck (Major or Relative Minor)
  const scalePitchMap = useMemo(() => {
    const map = new Map<number, { label: string; isRoot?: boolean; isAccent?: boolean }>();
    const majorPc = Math.max(0, CHROMATIC_NOTES.indexOf(selectedEntry.majorKey.toUpperCase()));
    const rootPc = focusMode === 'major' ? majorPc : (majorPc + 9) % 12;
    const intervals = focusMode === 'major' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
    const degrees =
      focusMode === 'major'
        ? ['1', '2', '3', '4', '5', '6', '7']
        : ['1', '2', '♭3', '4', '5', '♭6', '♭7'];

    intervals.forEach((semi, idx) => {
      const pc = (rootPc + semi) % 12;
      map.set(pc, {
        label: CHROMATIC_NOTES[pc],
        isRoot: idx === 0,
        isAccent: idx === 2 || idx === 4, // 3rd and 5th chord tones
      });
    });
    void degrees;
    return { map, rootPc };
  }, [selectedEntry.majorKey, focusMode]);

  const previewChordInfo = useMemo(
    () => buildTheoryChord(previewChordName, selectedEntry.majorKey),
    [previewChordName, selectedEntry.majorKey]
  );

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl space-y-5 w-full min-w-0 max-w-full overflow-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-800 pb-3">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Disc className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-stone-100 text-sm tracking-tight">
              Interactive Circle of Fifths · Keys, Relative Minors &amp; Guitar Progressions
            </h3>
            <p className="text-xs text-stone-400 mt-0.5">
              Tap any Major or Relative Minor slice on the wheel to strum the chord, inspect its IV–I–V harmonic family, and see its fretboard notes.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
          {onSelectRootKey && (
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-stone-950 border border-stone-800 text-[11px] font-mono text-stone-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSyncStudioKey}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAutoSyncStudioKey(checked);
                  if (checked) onSelectRootKey(selectedEntry.majorKey);
                }}
                className="accent-amber-500"
              />
              Auto-Sync Studio Key
            </label>
          )}
          <div className="flex items-center gap-1.5 bg-stone-950 p-1 rounded-lg border border-stone-800">
            <button
              type="button"
              onClick={() => handleSelectSlice(selectedIndex, 'major')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${
                focusMode === 'major'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Major ({selectedEntry.majorLabel})
            </button>
            <button
              type="button"
              onClick={() => handleSelectSlice(selectedIndex, 'minor')}
              className={`px-2.5 py-1 rounded text-xs font-bold transition-colors ${
                focusMode === 'minor'
                  ? 'bg-cyan-500 text-stone-950'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Rel. Minor ({selectedEntry.relativeMinorLabel})
            </button>
          </div>
        </div>
      </div>

      {/* Quick All-12-Key Selector Strip */}
      <div className="bg-stone-950/80 border border-stone-800 rounded-xl p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSelectSlice(ivNeighborIdx, focusMode)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-stone-900 border border-stone-800 hover:border-emerald-500/60 text-stone-300 text-[11px] font-mono font-bold transition-colors"
            title="Step counter-clockwise (+4th)"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            -5th ({CIRCLE_OF_FIFTHS[ivNeighborIdx].majorLabel})
          </button>
          <button
            type="button"
            onClick={() => handleSelectSlice(vNeighborIdx, focusMode)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-stone-900 border border-stone-800 hover:border-amber-500/60 text-stone-300 text-[11px] font-mono font-bold transition-colors"
            title="Step clockwise (+5th)"
          >
            +5th ({CIRCLE_OF_FIFTHS[vNeighborIdx].majorLabel})
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-12 gap-1 flex-1">
          {CIRCLE_OF_FIFTHS.map((entry, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={entry.majorLabel}
                type="button"
                onClick={() => handleSelectSlice(idx, focusMode)}
                className={`py-1 px-1 rounded text-[10px] font-mono font-bold transition-colors truncate ${
                  active
                    ? 'bg-amber-500 text-stone-950'
                    : 'bg-stone-900 border border-stone-800 text-stone-300 hover:border-amber-500/50'
                }`}
                title={`${entry.majorLabel} Major / ${entry.relativeMinorLabel}`}
              >
                {entry.majorLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Wheel + Key Inspector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Interactive SVG Wheel */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center bg-stone-950/90 border border-stone-800 rounded-xl p-3">
          <svg
            viewBox="0 0 360 360"
            className="w-full max-w-[330px] h-auto select-none"
            role="img"
            aria-label="Interactive Circle of Fifths wheel"
          >
            {CIRCLE_OF_FIFTHS.map((entry, idx) => {
              const startDeg = idx * 30 - 15;
              const endDeg = idx * 30 + 15;
              const midDeg = idx * 30;
              const isSelected = idx === selectedIndex;
              const isNeighbor = idx === ivNeighborIdx || idx === vNeighborIdx;

              const outerPath = describeAnnularSector(180, 180, 108, 168, startDeg, endDeg);
              const innerPath = describeAnnularSector(180, 180, 60, 106, startDeg, endDeg);

              const outerLabelPos = polarToCartesian(180, 180, 142, midDeg);
              const sigPos = polarToCartesian(180, 180, 120, midDeg);
              const innerLabelPos = polarToCartesian(180, 180, 83, midDeg);

              return (
                <g key={entry.majorLabel}>
                  {/* Outer Major Ring Wedge */}
                  <path
                    d={outerPath}
                    onClick={() => handleSelectSlice(idx, 'major')}
                    className="cursor-pointer transition-all"
                    fill={
                      isSelected && focusMode === 'major'
                        ? '#f59e0b'
                        : isSelected
                        ? '#78350f'
                        : isNeighbor
                        ? '#1c2b26'
                        : '#1c1917'
                    }
                    stroke={isSelected ? '#fbbf24' : isNeighbor ? '#10b981' : '#292524'}
                    strokeWidth={isSelected ? 2 : 1.2}
                  />
                  <text
                    x={outerLabelPos.x}
                    y={outerLabelPos.y + 4}
                    textAnchor="middle"
                    onClick={() => handleSelectSlice(idx, 'major')}
                    className="cursor-pointer pointer-events-none"
                    fill={
                      isSelected && focusMode === 'major'
                        ? '#0c0a09'
                        : isNeighbor
                        ? '#6ee7b7'
                        : '#f5f5f4'
                    }
                    fontSize={entry.majorLabel.length > 3 ? '10.5' : '13'}
                    fontWeight="800"
                    fontFamily="ui-monospace, monospace"
                  >
                    {entry.majorLabel}
                  </text>
                  <text
                    x={sigPos.x}
                    y={sigPos.y + 3}
                    textAnchor="middle"
                    className="pointer-events-none"
                    fill={isSelected && focusMode === 'major' ? '#451a03' : '#a8a29e'}
                    fontSize="8.5"
                    fontFamily="ui-monospace, monospace"
                  >
                    {entry.accidentals}
                  </text>

                  {/* Inner Relative Minor Ring Wedge */}
                  <path
                    d={innerPath}
                    onClick={() => handleSelectSlice(idx, 'minor')}
                    className="cursor-pointer transition-all"
                    fill={
                      isSelected && focusMode === 'minor'
                        ? '#06b6d4'
                        : isSelected
                        ? '#164e63'
                        : isNeighbor
                        ? '#172554'
                        : '#141210'
                    }
                    stroke={isSelected ? '#22d3ee' : isNeighbor ? '#34d399' : '#292524'}
                    strokeWidth={isSelected ? 1.8 : 1}
                  />
                  <text
                    x={innerLabelPos.x}
                    y={innerLabelPos.y + 3.5}
                    textAnchor="middle"
                    className="pointer-events-none"
                    fill={
                      isSelected && focusMode === 'minor'
                        ? '#083344'
                        : isNeighbor
                        ? '#a5f3fc'
                        : '#a8a29e'
                    }
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="ui-monospace, monospace"
                  >
                    {entry.relativeMinorLabel}
                  </text>
                </g>
              );
            })}

            {/* Center Hub Info */}
            <circle cx="180" cy="180" r="56" fill="#0c0a09" stroke="#44403c" strokeWidth="1.5" />
            <text
              x="180"
              y="168"
              textAnchor="middle"
              fill={focusMode === 'major' ? '#fbbf24' : '#22d3ee'}
              fontSize="20"
              fontWeight="900"
              fontFamily="ui-monospace, monospace"
            >
              {focusMode === 'major' ? selectedEntry.majorLabel : selectedEntry.relativeMinorLabel}
            </text>
            <text
              x="180"
              y="186"
              textAnchor="middle"
              fill="#d6d3d1"
              fontSize="9.5"
              fontWeight="600"
            >
              {focusMode === 'major'
                ? `Rel: ${selectedEntry.relativeMinorLabel}`
                : `Rel: ${selectedEntry.majorLabel}`}
            </text>
            <text
              x="180"
              y="202"
              textAnchor="middle"
              fill="#10b981"
              fontSize="9"
              fontFamily="ui-monospace, monospace"
            >
              IV {CIRCLE_OF_FIFTHS[ivNeighborIdx].majorLabel} · V {CIRCLE_OF_FIFTHS[vNeighborIdx].majorLabel}
            </text>
          </svg>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-3 text-[10px] font-mono text-stone-400">
            <span className="text-amber-400 font-bold">Clockwise = +5th (V)</span>
            <span>·</span>
            <span className="text-emerald-400 font-bold">Counter-CW = +4th (IV)</span>
            <span>·</span>
            <span className="text-cyan-400 font-bold">Inner = Rel Minor (vi)</span>
          </div>
        </div>

        {/* Right Side: Diatonic Chord Family, Progressions & Live Diagram */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          {/* Key Signature Banner */}
          <div className="bg-stone-950 border border-stone-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                Selected Key Signature
              </div>
              <div className="text-sm font-bold text-stone-100 mt-0.5">
                {selectedEntry.majorLabel} Major / {selectedEntry.relativeMinorLabel} Minor{' '}
                <span className="text-amber-400 font-mono">({selectedEntry.accidentalsDetail})</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onSelectRootKey && (
                <button
                  type="button"
                  onClick={() => onSelectRootKey(selectedEntry.majorKey)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
                    isSyncedWithStudio
                      ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                      : 'bg-stone-900 hover:bg-stone-800 border-amber-500/50 text-amber-300'
                  }`}
                >
                  {isSyncedWithStudio ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Studio Key: {selectedEntry.majorLabel}
                    </>
                  ) : (
                    <>Set Studio Key → {selectedEntry.majorLabel}</>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  handleSelectChord(
                    focusMode === 'major' ? selectedEntry.majorKey : selectedEntry.minorKey
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Strum {focusMode === 'major' ? selectedEntry.majorLabel : selectedEntry.relativeMinorLabel}
              </button>
            </div>
          </div>

          {/* All 7 Diatonic Chords */}
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-stone-400 mb-2">
              All 7 Diatonic Chords in {selectedEntry.majorLabel} Major (I – vii° · Tap to Strum &amp; View Fingering)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              {selectedEntry.diatonicRoman.map((item) => {
                const isSelected = previewChordName === item.chord;
                const isMajorChord = item.roman === 'I' || item.roman === 'IV' || item.roman === 'V';
                const isDimChord = item.roman === 'vii°';
                return (
                  <button
                    key={item.roman}
                    type="button"
                    onClick={() => handleSelectChord(item.chord)}
                    className={`rounded-xl p-2 border text-left transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'bg-emerald-950/60 border-emerald-400 shadow-md shadow-emerald-950/40'
                        : 'bg-stone-950 border-stone-800 hover:border-amber-500/60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                          isMajorChord
                            ? 'bg-amber-500/15 text-amber-300'
                            : isDimChord
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-cyan-500/15 text-cyan-300'
                        }`}
                      >
                        {item.roman}
                      </span>
                      <Volume2 className="w-3 h-3 text-stone-500" />
                    </div>
                    <div className="mt-1.5 text-sm font-black font-mono text-stone-100">
                      {item.chord}
                    </div>
                    <div className="text-[9px] text-stone-400 truncate">{item.role}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Progression Strummer + Selected Chord Diagram */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-stretch">
            <div className="md:col-span-7 bg-stone-950 border border-stone-800 rounded-xl p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                Guitar Progression Jammer
              </div>
              <div className="space-y-2">
                {selectedEntry.progressions.map((prog) => {
                  const isPlayingThis = playingProgName === prog.name;
                  return (
                    <div
                      key={prog.name}
                      className={`rounded-lg p-2.5 border transition-colors ${
                        isPlayingThis
                          ? 'bg-emerald-950/30 border-emerald-500/70'
                          : 'bg-stone-900/70 border-stone-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div>
                          <span className="text-xs font-bold text-stone-200">{prog.name}</span>
                          <span className="ml-2 text-[10px] font-mono text-stone-400">
                            {prog.romanLabel}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePlayProgression(prog)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                            isPlayingThis
                              ? 'bg-rose-500 text-white'
                              : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                          }`}
                        >
                          {isPlayingThis ? (
                            <>
                              <Square className="w-3 h-3 fill-current" />
                              Stop
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 fill-current" />
                              Play
                            </>
                          )}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {prog.chords.map((c, idx) => {
                          const isBeatActive = isPlayingThis && activeProgStep === idx;
                          return (
                            <React.Fragment key={`${prog.name}-${idx}`}>
                              <button
                                type="button"
                                onClick={() => handleSelectChord(c)}
                                className={`px-2 py-0.5 rounded font-mono text-xs font-bold transition-all ${
                                  isBeatActive
                                    ? 'bg-amber-400 text-stone-950 scale-110 shadow'
                                    : 'bg-stone-950 border border-stone-800 text-emerald-300 hover:border-amber-500'
                                }`}
                              >
                                {c}
                              </button>
                              {idx < prog.chords.length - 1 && (
                                <ArrowRight className="w-3 h-3 text-stone-600" />
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="md:col-span-5">
              <ChordDiagramCard
                chordInfo={previewChordInfo}
                isActiveOnNeck={true}
                isCurrentlyPlaying={playingProgName !== null}
                onSelectForNeck={(name) => handleSelectChord(name)}
                onStrum={(name) => audioSynth.playChordStrum(name, 2.0)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Synced Interactive Guitar Neck for the Selected Circle Key */}
      <InteractiveGuitarNeck
        rootPitchClass={scalePitchMap.rootPc}
        highlightedPitchClasses={scalePitchMap.map}
        title={`${
          focusMode === 'major'
            ? `${selectedEntry.majorLabel} Major Scale`
            : `${selectedEntry.relativeMinorLabel} Natural Minor Scale`
        } Across the Guitar Neck`}
        subtitle="Amber = Root tonic · Cyan = 3rd & 5th chord tones · Emerald = Diatonic scale notes · Tap any fret to play"
      />
    </div>
  );
};
