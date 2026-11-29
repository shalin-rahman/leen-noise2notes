/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Guitar, Layers, Volume2, Eye, EyeOff, Radio } from 'lucide-react';
import {
  GUITAR_TUNING_MIDI,
  NotationNote,
  CHROMATIC_NOTES,
  getRootMidi,
  midiToNoteName,
  pitchToSwara,
  getOptimalGuitarPosition,
  BENGALI_SWARA_MAP,
} from '../musicology/swaraCalculator';
import {
  StructuredChord,
  analyzeChordProgressions,
  buildStructuredChord,
} from '../musicology/chordAnalyzer';
import { audioSynth, IntervalPlayMode } from '../musicology/audioPlayer';
import { ChordDiagramCard } from './ChordDiagramCard';
import { LiveIntervalSelector } from './LiveIntervalSelector';

interface GuitarFretboardProps {
  activeNoteIndex: number | null;
  notes: NotationNote[];
  rootKey: string;
  progressions?: StructuredChord[];
  onAddNote?: (swara: string, octaveOffset: number) => void;
}

export type FretboardLabelMode = 'bengali' | 'guitarNote' | 'swara' | 'pitch';

const FINGER_NAMES: Record<number, string> = {
  1: 'Index',
  2: 'Middle',
  3: 'Ring',
  4: 'Pinky',
};

const STRING_ORDER_LABELS = ['6·E', '5·A', '4·D', '3·G', '2·B', '1·e'];

export const GuitarFretboard: React.FC<GuitarFretboardProps> = ({
  activeNoteIndex,
  notes,
  rootKey,
  progressions,
}) => {
  const [labelMode, setLabelMode] = useState<FretboardLabelMode>('guitarNote');
  const [showChordOnNeck, setShowChordOnNeck] = useState<boolean>(true);
  const [followPlayingChord, setFollowPlayingChord] = useState<boolean>(true);
  const [selectedChordName, setSelectedChordName] = useState<string | null>(null);
  const [intervalSemitones, setIntervalSemitones] = useState<number>(
    audioSynth.getIntervalSemitones()
  );
  const [intervalMode, setIntervalMode] = useState<IntervalPlayMode>(
    audioSynth.getIntervalMode()
  );

  useEffect(() => {
    const unsub = audioSynth.subscribe((state) => {
      setIntervalSemitones(state.intervalSemitones);
      setIntervalMode(state.intervalMode);
    });
    return () => {
      unsub();
    };
  }, []);
  const [selectedFretInfo, setSelectedFretInfo] = useState<{
    stringNumber: number;
    fret: number;
    guitarNote: string;
    bengali: string;
    swara: string;
    pitch: number;
  } | null>(null);

  const numFrets = 13; // Frets 0 (open) to 12 (octave)
  const fretMarkerDots = [3, 5, 7, 9];
  const rootMidi = getRootMidi(rootKey);

  const currentPlayingNote =
    activeNoteIndex !== null && notes[activeNoteIndex] ? notes[activeNoteIndex] : null;
  const currentPlayingChordName = currentPlayingNote?.chord?.trim() || null;

  const detectedProgressions = useMemo(
    () => progressions ?? analyzeChordProgressions(notes, rootKey),
    [progressions, notes, rootKey]
  );

  // Deduplicate progression chords in order of first appearance
  const uniqueChords = useMemo(() => {
    const map = new Map<string, { info: StructuredChord; count: number }>();
    for (const prog of detectedProgressions) {
      const key = prog.chord.trim();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { info: prog, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [detectedProgressions]);

  // Resolve which chord fingering is currently rendered onto the horizontal guitar neck
  const activeNeckChord = useMemo<StructuredChord | null>(() => {
    if (!showChordOnNeck) return null;

    if (followPlayingChord) {
      if (currentPlayingChordName) {
        const matched = uniqueChords.find(
          (c) => c.info.chord.toLowerCase() === currentPlayingChordName.toLowerCase()
        );
        if (matched) return matched.info;
        const rootIdx = CHROMATIC_NOTES.indexOf(rootKey.toUpperCase());
        return buildStructuredChord(
          currentPlayingChordName,
          1,
          0,
          rootIdx === -1 ? 0 : rootIdx
        );
      }
      if (selectedChordName) {
        const pinned = uniqueChords.find((c) => c.info.chord === selectedChordName);
        if (pinned) return pinned.info;
      }
      return uniqueChords[0]?.info ?? null;
    }

    if (selectedChordName) {
      const pinned = uniqueChords.find((c) => c.info.chord === selectedChordName);
      if (pinned) return pinned.info;
    }
    return uniqueChords[0]?.info ?? null;
  }, [
    showChordOnNeck,
    followPlayingChord,
    currentPlayingChordName,
    selectedChordName,
    uniqueChords,
    rootKey,
  ]);

  // Calculate note data for any string and fret
  const getFretData = (stringNumber: number, fret: number) => {
    const stringInfo = GUITAR_TUNING_MIDI.find((s) => s.stringNumber === stringNumber)!;
    const noteMidi = stringInfo.midi + fret;
    const guitarNote = midiToNoteName(noteMidi);
    const relativePitch = noteMidi - rootMidi;
    const { swara, octave, octaveOffset } = pitchToSwara(relativePitch);
    const bengali = BENGALI_SWARA_MAP[swara]?.symbol || swara;

    return {
      noteMidi,
      guitarNote,
      relativePitch,
      swara,
      octave,
      octaveOffset,
      bengali,
    };
  };

  const handleFretClick = (stringNumber: number, fret: number) => {
    const data = getFretData(stringNumber, fret);
    audioSynth.playTone(data.relativePitch, 0.8, rootKey, 'guitar');
    setSelectedFretInfo({
      stringNumber,
      fret,
      guitarNote: data.guitarNote,
      bengali: data.bengali,
      swara: data.swara,
      pitch: data.relativePitch,
    });
  };

  const handleSelectChordForNeck = (chordName: string) => {
    setSelectedChordName(chordName);
    setFollowPlayingChord(false);
    setShowChordOnNeck(true);
  };

  const handleStrumChord = (chordName: string) => {
    audioSynth.playChordStrum(chordName);
  };

  // Determine if a fret is currently playing
  const isFretActive = (stringNumber: number, fret: number) => {
    if (!currentPlayingNote) return false;
    if (currentPlayingNote.guitarPosition) {
      return (
        currentPlayingNote.guitarPosition.stringNumber === stringNumber &&
        currentPlayingNote.guitarPosition.fret === fret
      );
    }
    const data = getFretData(stringNumber, fret);
    return data.relativePitch === currentPlayingNote.pitch;
  };

  // Live interval target fret when an interval (!== 0) is active
  const intervalTargetPos = useMemo(() => {
    if (!currentPlayingNote || intervalSemitones === 0) return null;
    return getOptimalGuitarPosition(currentPlayingNote.pitch + intervalSemitones, rootKey) ?? null;
  }, [currentPlayingNote, intervalSemitones, rootKey]);

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl w-full min-w-0 max-w-full overflow-hidden">
      {/* Header and Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-4 border-b border-stone-800 pb-3 min-w-0">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Guitar className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-stone-100 text-sm tracking-tight">
                Interactive Guitar Fretboard &amp; Chord Fingerings
              </h3>
              <span className="text-[11px] text-amber-400 font-mono">
                · Standard Tuning (EADGBE)
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-0.5">
              Live melody positions synced with exact chord finger placement (1–4), barre grips, and progression chord diagrams.
            </p>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 bg-stone-950 p-1 rounded-lg border border-stone-800 w-full lg:w-auto min-w-0">
          <span className="hidden sm:inline text-[10px] text-stone-500 px-2 uppercase font-mono">Labels:</span>
          <button
            type="button"
            onClick={() => setLabelMode('guitarNote')}
            className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors ${
              labelMode === 'guitarNote'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            English Notes
          </button>
          <button
            type="button"
            onClick={() => setLabelMode('bengali')}
            className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors ${
              labelMode === 'bengali'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            বাংলা (Bengali)
          </button>
          <button
            type="button"
            onClick={() => setLabelMode('swara')}
            className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors ${
              labelMode === 'swara'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Sargam
          </button>
          <button
            type="button"
            onClick={() => setLabelMode('pitch')}
            className={`px-2.5 py-1.5 sm:py-1 text-xs font-medium rounded transition-colors ${
              labelMode === 'pitch'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Relative Pitch
          </button>
        </div>
      </div>

      {/* Active Playing Note & Lyric Banner */}
      <div className="mb-3 bg-stone-950 border border-stone-800 rounded-lg p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0">
              <span className="text-lg font-bold text-amber-300 font-serif">
                {currentPlayingNote ? currentPlayingNote.bengaliSymbol : '♫'}
              </span>
            </div>
            <div>
              <div className="text-[10px] text-stone-400 uppercase tracking-wider font-mono">
                Now Playing on Fretboard
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="text-base font-bold text-amber-400">
                  {currentPlayingNote
                    ? currentPlayingNote.lyrics || currentPlayingNote.swara
                    : 'Press Play to animate notes & chords'}
                </span>
                {currentPlayingNote && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono text-stone-300">
                    <span className="text-stone-500">·</span>
                    <span className="text-emerald-400 font-bold">{currentPlayingNote.guitarNote}</span>
                    <span className="text-stone-500">·</span>
                    <span className="text-cyan-400 font-bold">
                      {currentPlayingNote.bengaliSwara}
                    </span>
                    <span className="text-stone-500">·</span>
                    <span className="text-amber-300">
                      Pitch {currentPlayingNote.pitch >= 0 ? `+${currentPlayingNote.pitch}` : currentPlayingNote.pitch}
                    </span>
                    {currentPlayingNote.guitarPosition && (
                      <span className="bg-stone-800 px-1.5 py-0.5 rounded text-[11px] text-stone-200">
                        String {currentPlayingNote.guitarPosition.stringNumber}, Fret {currentPlayingNote.guitarPosition.fret}
                      </span>
                    )}
                    {currentPlayingChordName && (
                      <span className="bg-emerald-950/80 border border-emerald-500/50 px-1.5 py-0.5 rounded text-[11px] text-emerald-300 font-bold">
                        Chord {currentPlayingChordName}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {selectedFretInfo && (
            <div className="text-right text-xs font-mono bg-stone-900 border border-stone-800 px-3 py-1.5 rounded-lg">
              <span className="text-stone-400">Clicked: </span>
              <span className="text-amber-400 font-bold">
                String {selectedFretInfo.stringNumber}, Fret {selectedFretInfo.fret}
              </span>
              <span className="text-stone-500"> | </span>
              <span className="text-emerald-400 font-bold">{selectedFretInfo.guitarNote}</span>
              <span className="text-stone-500"> | </span>
              <span className="text-cyan-300 font-bold">{selectedFretInfo.bengali}</span>
              <span className="text-stone-500"> | </span>
              <span className="text-stone-300 font-bold">Pitch {selectedFretInfo.pitch}</span>
            </div>
          )}
        </div>
      </div>

      {/* Live Musical Interval Selector while playing */}
      <div className="mb-3">
        <LiveIntervalSelector
          rootKey={rootKey}
          currentPitch={currentPlayingNote ? currentPlayingNote.pitch : null}
          compact
        />
      </div>

      {/* Active Chord Grip Controls & Finger-by-Finger Readout */}
      {uniqueChords.length > 0 && (
        <div className="mb-3 bg-stone-950/90 border border-stone-800 rounded-lg px-3 py-2.5 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                Chord on Neck:
              </span>
              {activeNeckChord ? (
                <>
                  <span className="text-base font-black font-mono text-emerald-300">
                    {activeNeckChord.chord}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-stone-300 bg-stone-900 border border-stone-800 px-1.5 py-0.5 rounded">
                    {activeNeckChord.romanNumeral} · {activeNeckChord.quality}
                  </span>
                  {activeNeckChord.guitarBarre && (
                    <span className="text-[11px] font-mono text-emerald-300 bg-emerald-950/60 border border-emerald-700/50 px-1.5 py-0.5 rounded">
                      Barre Fret {activeNeckChord.guitarBarre.fret} (Str {activeNeckChord.guitarBarre.fromString}→{activeNeckChord.guitarBarre.toString})
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-stone-400">
                    {followPlayingChord ? '· Synced with song' : '· Pinned on neck'}
                  </span>
                </>
              ) : (
                <span className="text-xs text-stone-500 font-mono">
                  Neck chord overlay hidden
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {activeNeckChord && (
                <button
                  type="button"
                  onClick={() => handleStrumChord(activeNeckChord.chord)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-amber-500 text-stone-950 hover:bg-amber-400 transition-colors"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Strum {activeNeckChord.chord}
                </button>
              )}
              {!followPlayingChord && (
                <button
                  type="button"
                  onClick={() => {
                    setFollowPlayingChord(true);
                    setShowChordOnNeck(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-950/70 border border-emerald-600/60 text-emerald-300 hover:bg-emerald-900/70 transition-colors"
                >
                  <Radio className="w-3.5 h-3.5" />
                  Follow Song
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowChordOnNeck((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-stone-900 border border-stone-700 text-stone-300 hover:text-stone-100 hover:border-stone-500 transition-colors"
              >
                {showChordOnNeck ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showChordOnNeck ? 'Hide Neck Chord' : 'Show Neck Chord'}
              </button>
            </div>
          </div>

          {activeNeckChord && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1 border-t border-stone-800/80 text-[10px] font-mono">
              {activeNeckChord.guitarFrets.map((fretVal, idx) => {
                const fingerVal = activeNeckChord.guitarFingers[idx];
                const isMuted = fretVal === 'x';
                const isOpen = fretVal === 0;
                return (
                  <div
                    key={STRING_ORDER_LABELS[idx]}
                    className={`px-2 py-1 rounded border flex items-center justify-between gap-1 ${
                      isMuted
                        ? 'bg-rose-950/30 border-rose-900/50 text-rose-300'
                        : isOpen
                        ? 'bg-emerald-950/30 border-emerald-800/60 text-emerald-300'
                        : 'bg-stone-900 border-emerald-500/40 text-stone-200'
                    }`}
                  >
                    <span className="text-stone-400 font-bold">{STRING_ORDER_LABELS[idx]}</span>
                    {isMuted ? (
                      <span className="font-black text-rose-400">× Mute</span>
                    ) : isOpen ? (
                      <span className="font-bold text-emerald-300">○ Open</span>
                    ) : (
                      <span className="font-bold text-emerald-300">
                        Fr{fretVal}
                        {typeof fingerVal === 'number' && fingerVal > 0
                          ? ` · F${fingerVal}`
                          : ''}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Fretboard Canvas / Grid */}
      <div className="overflow-x-auto pb-2 w-full max-w-full">
        <div className="min-w-[840px] select-none bg-stone-950 border border-stone-800/90 rounded-lg p-3 shadow-inner relative">
          {/* Fret Number Markers Top */}
          <div className="grid grid-cols-[50px_repeat(13,1fr)] gap-0 text-center font-mono text-[10px] text-stone-400 mb-1">
            <div className="text-stone-500">Nut</div>
            {Array.from({ length: numFrets }).map((_, f) => {
              const isBarreFret = activeNeckChord?.guitarBarre?.fret === f;
              return (
                <div key={f} className="flex flex-col items-center justify-center">
                  <span
                    className={
                      isBarreFret
                        ? 'text-emerald-400 font-black'
                        : fretMarkerDots.includes(f) || f === 12
                        ? 'text-amber-400 font-bold'
                        : ''
                    }
                  >
                    {f === 0 ? 'Open' : f}
                  </span>
                  {f === 12 && <span className="text-[8px] text-amber-500">●●</span>}
                  {fretMarkerDots.includes(f) && <span className="text-[8px] text-stone-600">●</span>}
                </div>
              );
            })}
          </div>

          {/* Strings and Frets */}
          <div className="flex flex-col gap-2 relative py-2">
            {GUITAR_TUNING_MIDI.map((stringInfo) => {
              const stringHeight =
                stringInfo.stringNumber === 6
                  ? 'h-1.5'
                  : stringInfo.stringNumber >= 4
                  ? 'h-1'
                  : 'h-0.5';

              // guitarFrets/guitarFingers are indexed [0..5] = String 6 (Low E) -> String 1 (High E)
              const chordIdx = 6 - stringInfo.stringNumber;
              const chordFret = activeNeckChord ? activeNeckChord.guitarFrets[chordIdx] : undefined;
              const chordFinger = activeNeckChord ? activeNeckChord.guitarFingers[chordIdx] : undefined;
              const isMutedByChord = chordFret === 'x';

              return (
                <div
                  key={stringInfo.stringNumber}
                  className="grid grid-cols-[50px_repeat(13,1fr)] items-center relative group"
                >
                  {/* String Tuning Indicator on the Left */}
                  <div className="flex items-center gap-1 font-mono text-xs font-bold text-stone-400 pr-2">
                    <span className="text-[10px] text-stone-500 w-3">{stringInfo.stringNumber}</span>
                    <span className={isMutedByChord ? 'text-stone-600 line-through' : 'text-amber-300'}>
                      {stringInfo.name}
                    </span>
                  </div>

                  {/* Wire line behind frets */}
                  <div
                    className={`absolute left-[50px] right-0 ${stringHeight} bg-gradient-to-r from-amber-700/60 via-stone-400 to-amber-700/60 pointer-events-none z-0 rounded shadow-sm ${
                      isMutedByChord ? 'opacity-30' : 'opacity-100'
                    }`}
                  />

                  {/* Individual Frets for this string */}
                  {Array.from({ length: numFrets }).map((_, fret) => {
                    const data = getFretData(stringInfo.stringNumber, fret);
                    const active = isFretActive(stringInfo.stringNumber, fret);
                    const isRootSa = data.relativePitch === 0;

                    const isOpenByChord = fret === 0 && chordFret === 0;
                    const isMutedCell = fret === 0 && isMutedByChord;
                    const isChordFret =
                      typeof chordFret === 'number' && chordFret > 0 && fret === chordFret;
                    const showFingerBadge =
                      isChordFret && typeof chordFinger === 'number' && chordFinger > 0;
                    const isIntervalCell = Boolean(
                      !active &&
                        intervalTargetPos &&
                        intervalTargetPos.stringNumber === stringInfo.stringNumber &&
                        intervalTargetPos.fret === fret
                    );
                    const isBarreCell = Boolean(
                      activeNeckChord?.guitarBarre &&
                        activeNeckChord.guitarBarre.fret === fret &&
                        stringInfo.stringNumber <= activeNeckChord.guitarBarre.fromString &&
                        stringInfo.stringNumber >= activeNeckChord.guitarBarre.toString
                    );

                    let labelText = '';
                    if (labelMode === 'bengali') labelText = data.bengali;
                    else if (labelMode === 'guitarNote') labelText = data.guitarNote;
                    else if (labelMode === 'swara') labelText = data.swara;
                    else if (labelMode === 'pitch') {
                      labelText =
                        data.relativePitch >= 0 ? `+${data.relativePitch}` : `${data.relativePitch}`;
                    }

                    return (
                      <div
                        key={fret}
                        onClick={() => handleFretClick(stringInfo.stringNumber, fret)}
                        title={
                          showFingerBadge
                            ? `String ${stringInfo.stringNumber}, Fret ${fret} · ${data.guitarNote} · Finger ${chordFinger} (${FINGER_NAMES[chordFinger as number]})`
                            : isMutedCell
                            ? `String ${stringInfo.stringNumber} muted (×) in ${activeNeckChord?.chord}`
                            : isOpenByChord
                            ? `String ${stringInfo.stringNumber} open (○) in ${activeNeckChord?.chord}`
                            : `String ${stringInfo.stringNumber}, Fret ${fret} · ${data.guitarNote}`
                        }
                        className={`h-9 flex items-center justify-center relative cursor-pointer z-10 border-r border-stone-800 transition-all ${
                          fret === 0
                            ? 'bg-stone-900/80 border-r-2 border-r-amber-500/40'
                            : 'hover:bg-amber-500/10'
                        } ${
                          isBarreCell
                            ? 'bg-emerald-500/15 border-x-2 border-x-emerald-400/60'
                            : ''
                        }`}
                      >
                        {/* Note Badge on Fret */}
                        <div
                          className={`relative w-7 h-7 rounded-full flex flex-col items-center justify-center transition-all transform ${
                            active
                              ? 'bg-amber-400 text-stone-950 scale-125 shadow-lg shadow-amber-500/50 ring-2 ring-white ring-offset-1 ring-offset-stone-950 font-bold'
                              : isIntervalCell
                              ? 'bg-violet-500 text-stone-950 scale-115 shadow-md shadow-violet-500/40 ring-2 ring-violet-200 font-black'
                              : isChordFret
                              ? 'bg-emerald-500 text-stone-950 scale-110 shadow-md shadow-emerald-500/35 ring-2 ring-emerald-300/80 font-bold'
                              : isOpenByChord
                              ? 'bg-emerald-950/95 border-2 border-emerald-400 text-emerald-200 font-bold scale-105'
                              : isMutedCell
                              ? 'bg-rose-950/90 border border-rose-500/80 text-rose-300 font-black'
                              : isRootSa
                              ? 'bg-emerald-950/80 border border-emerald-500 text-emerald-300 hover:scale-110'
                              : 'bg-stone-900/90 border border-stone-800 text-stone-300 hover:border-amber-400/60 hover:text-amber-300 hover:scale-105'
                          }`}
                        >
                          <span
                            className={`text-[10px] leading-tight font-sans ${
                              active || isChordFret
                                ? 'font-black'
                                : isRootSa || isOpenByChord
                                ? 'font-bold'
                                : 'font-medium'
                            }`}
                          >
                            {isMutedCell && !active ? '×' : labelText}
                          </span>

                          {/* Exact Finger Placement Number (1=Index, 2=Middle, 3=Ring, 4=Pinky) */}
                          {showFingerBadge && (
                            <span
                              aria-label={`Finger ${chordFinger}`}
                              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-stone-950 border border-emerald-300 text-emerald-300 text-[9px] font-mono font-black flex items-center justify-center shadow"
                            >
                              {chordFinger}
                            </span>
                          )}

                          {/* Open string ○ indicator when chord is displayed */}
                          {isOpenByChord && !active && (
                            <span
                              aria-label="Open chord string"
                              className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-stone-950 border border-emerald-400 text-emerald-300 text-[8px] font-mono font-black flex items-center justify-center"
                            >
                              ○
                            </span>
                          )}
                        </div>

                        {/* Active lyric bubble over the playing fret */}
                        {active && currentPlayingNote?.lyrics && (
                          <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-amber-400 text-stone-950 text-[11px] font-black px-2 py-0.5 rounded shadow-lg whitespace-nowrap animate-bounce z-30">
                            {currentPlayingNote.lyrics}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Fret Inlay Dots on Fretboard Body */}
          <div className="grid grid-cols-[50px_repeat(13,1fr)] gap-0 text-center font-mono text-[9px] text-stone-600 mt-1">
            <div></div>
            {Array.from({ length: numFrets }).map((_, f) => (
              <div key={f} className="flex justify-center">
                {fretMarkerDots.includes(f) && (
                  <div className="w-1.5 h-1.5 rounded-full bg-stone-700"></div>
                )}
                {f === 12 && (
                  <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-600"></div>
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-600"></div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Legend & Bengali Mapping Quick Bar */}
      <div className="mt-3 pt-3 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-stone-400">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-amber-400"></div>
            <span className="text-amber-300 font-medium">Playing Note</span>
          </div>
          {intervalSemitones !== 0 && (
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-violet-500 ring-1 ring-violet-300"></div>
              <span className="text-violet-300 font-medium">
                {intervalMode === 'harmony' ? 'Interval Harmony' : 'Shifted Note'} ({intervalSemitones > 0 ? `+${intervalSemitones}` : intervalSemitones})
              </span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-emerald-500 ring-1 ring-emerald-300"></div>
            <span className="text-emerald-300 font-medium">Chord Finger (1–4)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-emerald-950 border-2 border-emerald-400"></div>
            <span>Open String (○)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-rose-950 border border-rose-500"></div>
            <span>Muted (×)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full bg-emerald-950 border border-emerald-500"></div>
            <span>Sa Root ({rootKey})</span>
          </div>
        </div>

        <div className="text-[11px] text-stone-400 font-mono">
          Fingers: 1=Index · 2=Middle · 3=Ring · 4=Pinky
        </div>
      </div>

      {/* Detected Progression Full Chord Diagrams */}
      <div className="mt-5 pt-4 border-t border-stone-800">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <div>
              <h4 className="font-bold text-stone-100 text-xs sm:text-sm tracking-tight">
                Detected Progression Chord Diagrams
              </h4>
              <p className="text-[11px] text-stone-400">
                Click any chord box to preview its exact finger placement on the guitar neck above, or press speaker to strum.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-mono text-stone-400 shrink-0">
            <span>
              Unique Chords:{' '}
              <span className="text-emerald-400 font-bold">{uniqueChords.length}</span>
            </span>
            <span>
              Progression Bars:{' '}
              <span className="text-amber-400 font-bold">{detectedProgressions.length}</span>
            </span>
          </div>
        </div>

        {uniqueChords.length === 0 ? (
          <div className="bg-stone-950 border border-stone-800 rounded-lg p-4 text-center text-xs text-stone-500">
            No chords detected in this progression yet. Add chord markers like [C], [Am], [F], or [G] to view diagrams.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {uniqueChords.map(({ info, count }) => {
              const isActiveOnNeck =
                activeNeckChord?.chord.toLowerCase() === info.chord.toLowerCase();
              const isCurrentlyPlaying =
                Boolean(currentPlayingChordName) &&
                currentPlayingChordName!.toLowerCase() === info.chord.toLowerCase();

              return (
                <ChordDiagramCard
                  key={info.chord}
                  chordInfo={info}
                  isActiveOnNeck={isActiveOnNeck}
                  isCurrentlyPlaying={isCurrentlyPlaying}
                  onSelectForNeck={handleSelectChordForNeck}
                  onStrum={handleStrumChord}
                  occurrenceCount={count}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
