/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Guitar, Music2, Volume2 } from 'lucide-react';
import {
  BENGALI_SWARA_MAP,
  GUITAR_TUNING_MIDI,
  GuitarPosition,
  NotationNote,
  SWARA_INFO,
  findGuitarPositionsForMidi,
  getOptimalGuitarPosition,
  getRootMidi,
  midiToNoteName,
  pitchToMidiAndNoteName,
  pitchToSwara,
} from '../musicology/swaraCalculator';
import { COMMON_GUITAR_CHORDS, parseChordComponents } from '../musicology/chordAnalyzer';
import { InstrumentTimbre, IntervalPlayMode, audioSynth } from '../musicology/audioPlayer';

interface SyncedLyricsFretboardViewProps {
  notes: NotationNote[];
  activeNoteIndex: number | null;
  onSelectNote: (index: number) => void;
  rootKey: string;
  songRootKey?: string;
  instrument: InstrumentTimbre;
  isPlaying: boolean;
}

type AboveLyricNoteMode = 'bengali' | 'both' | 'sargam' | 'guitar';

interface LyricLineToken {
  note: NotationNote;
  noteIndex: number;
  displayChord: string | null;
  isHyphenatedJoin: boolean;
  liveGuitarNote: string;
  liveGuitarPosition?: GuitarPosition;
  liveMidi: number;
}

interface LyricLineGroup {
  lineIndex: number;
  sectionLabel?: string;
  tokens: LyricLineToken[];
}

const FRET_MARKERS = [3, 5, 7, 9];

const FRET_GRID_CLASS: Record<number, string> = {
  13: 'grid-cols-[28px_repeat(13,minmax(0,1fr))]',
  14: 'grid-cols-[28px_repeat(14,minmax(0,1fr))]',
  15: 'grid-cols-[28px_repeat(15,minmax(0,1fr))]',
  16: 'grid-cols-[28px_repeat(16,minmax(0,1fr))]',
};

function formatOctaveMark(label: string, octaveOffset: number): string {
  if (octaveOffset >= 2) return `${label}″`;
  if (octaveOffset === 1) return `${label}′`;
  if (octaveOffset === -1) return `.${label}`;
  if (octaveOffset <= -2) return `..${label}`;
  return label;
}

function getChordFretsLookup(chordStr?: string): (number | 'x')[] | null {
  if (!chordStr) return null;
  const trimmed = chordStr.trim();
  if (!trimmed) return null;
  if (COMMON_GUITAR_CHORDS[trimmed]) {
    return COMMON_GUITAR_CHORDS[trimmed].frets;
  }
  const baseChord = trimmed.includes('/') ? trimmed.split('/')[0].trim() : trimmed;
  if (COMMON_GUITAR_CHORDS[baseChord]) {
    return COMMON_GUITAR_CHORDS[baseChord].frets;
  }
  const { root, quality } = parseChordComponents(baseChord);
  const suffix =
    quality === 'Minor'
      ? 'm'
      : quality === 'Dominant 7th'
      ? '7'
      : quality === 'Major 7th'
      ? 'maj7'
      : quality === 'Minor 7th'
      ? 'm7'
      : quality === 'Suspended 4th'
      ? 'sus4'
      : '';
  const key = `${root}${suffix}`;
  return COMMON_GUITAR_CHORDS[key]?.frets || COMMON_GUITAR_CHORDS[root]?.frets || null;
}

export const SyncedLyricsFretboardView: React.FC<SyncedLyricsFretboardViewProps> = ({
  notes,
  activeNoteIndex,
  onSelectNote,
  rootKey,
  songRootKey,
  instrument,
  isPlaying,
}) => {
  const [noteDisplayMode, setNoteDisplayMode] = useState<AboveLyricNoteMode>('both');
  const [fretLabelMode, setFretLabelMode] = useState<'bengali' | 'guitarNote' | 'swara'>('guitarNote');
  const [lastPluckedFret, setLastPluckedFret] = useState<{
    stringNumber: number;
    fret: number;
    noteName: string;
    bengali: string;
  } | null>(null);

  const [intervalSemitones, setIntervalSemitones] = useState<number>(
    audioSynth.getIntervalSemitones()
  );
  const [intervalMode, setIntervalMode] = useState<IntervalPlayMode>(
    audioSynth.getIntervalMode()
  );

  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const fretboardScrollRef = useRef<HTMLDivElement | null>(null);
  const activeFretCellRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const unsub = audioSynth.subscribe((state) => {
      setIntervalSemitones(state.intervalSemitones);
      setIntervalMode(state.intervalMode);
    });
    return () => {
      unsub();
    };
  }, []);

  const rootMidi = useMemo(() => getRootMidi(rootKey), [rootKey]);

  // Group sequential notes into readable lyric lines with chord & live guitar position metadata
  const lyricLines: LyricLineGroup[] = useMemo(() => {
    if (!notes || notes.length === 0) return [];

    const groups: LyricLineGroup[] = [];
    let currentTokens: LyricLineToken[] = [];
    let lastShownChord: string | null = null;
    let lastSection: string | undefined = undefined;
    let pendingSectionHeader: string | undefined = undefined;

    const flushLine = () => {
      if (currentTokens.length > 0) {
        groups.push({
          lineIndex: groups.length,
          sectionLabel: pendingSectionHeader,
          tokens: currentTokens,
        });
        currentTokens = [];
        pendingSectionHeader = undefined;
      }
    };

    notes.forEach((note, idx) => {
      const noteSection = note.section?.trim();
      if (noteSection && noteSection !== lastSection) {
        if (currentTokens.length > 0) {
          flushLine();
        }
        pendingSectionHeader = noteSection;
        lastSection = noteSection;
      }

      const rawLyric = (note.lyrics || '').trim();
      const { midi, noteName } = pitchToMidiAndNoteName(note.pitch, rootKey);
      const useStoredPos =
        songRootKey && songRootKey.toUpperCase() === rootKey.toUpperCase() && note.guitarPosition;
      const livePos = useStoredPos ? note.guitarPosition : getOptimalGuitarPosition(note.pitch, rootKey);

      const chordText = note.chord?.trim() || null;
      const isLineStart = currentTokens.length === 0;
      const displayChord =
        chordText && (isLineStart || chordText !== lastShownChord) ? chordText : null;
      if (chordText) {
        lastShownChord = chordText;
      }

      const isHyphenatedJoin = rawLyric.endsWith('-');

      currentTokens.push({
        note,
        noteIndex: idx,
        displayChord,
        isHyphenatedJoin,
        liveGuitarNote:
          useStoredPos && note.guitarNote ? note.guitarNote : noteName,
        liveGuitarPosition: livePos,
        liveMidi: midi,
      });

      const endsSentence = /[।.?!;]$/.test(rawLyric);
      const endsClauseComma = /,$/.test(rawLyric) && currentTokens.length >= 4;
      const isSoftWordLimit = currentTokens.length >= 8 && !isHyphenatedJoin;
      const isHardLimit = currentTokens.length >= 12;

      if (endsSentence || endsClauseComma || isSoftWordLimit || isHardLimit) {
        flushLine();
      }
    });

    flushLine();
    return groups;
  }, [notes, rootKey, songRootKey]);

  // Determine how many frets to show (at least 0..12, expand up to 15 if any melody note reaches higher)
  const numFrets = useMemo(() => {
    let maxFret = 12;
    for (const line of lyricLines) {
      for (const token of line.tokens) {
        if (token.liveGuitarPosition && token.liveGuitarPosition.fret > maxFret) {
          maxFret = Math.min(15, token.liveGuitarPosition.fret);
        }
      }
    }
    return maxFret + 1;
  }, [lyricLines]);

  const activeToken: LyricLineToken | null = useMemo(() => {
    if (activeNoteIndex === null) return null;
    for (const line of lyricLines) {
      for (const token of line.tokens) {
        if (token.noteIndex === activeNoteIndex) return token;
      }
    }
    return null;
  }, [lyricLines, activeNoteIndex]);

  const activeLineIndex = useMemo(() => {
    if (activeNoteIndex === null) return null;
    for (const line of lyricLines) {
      if (line.tokens.some((t) => t.noteIndex === activeNoteIndex)) {
        return line.lineIndex;
      }
    }
    return null;
  }, [lyricLines, activeNoteIndex]);

  // Alternate fret positions for the currently active MIDI pitch
  const alternatePositions = useMemo(() => {
    if (!activeToken) return [];
    return findGuitarPositionsForMidi(activeToken.liveMidi, numFrets - 1);
  }, [activeToken, numFrets]);

  // Live interval target position (when an interval != 0 is selected)
  const activeIntervalTarget = useMemo(() => {
    if (!activeToken || intervalSemitones === 0) return null;
    const intervalPitch = activeToken.note.pitch + intervalSemitones;
    const { midi, noteName } = pitchToMidiAndNoteName(intervalPitch, rootKey);
    const pos = getOptimalGuitarPosition(intervalPitch, rootKey);
    return { midi, noteName, pos };
  }, [activeToken, intervalSemitones, rootKey]);

  const activeChordFrets = useMemo(
    () => getChordFretsLookup(activeToken?.note.chord),
    [activeToken]
  );

  // Smoothly keep the active lyric line visible during playback
  useEffect(() => {
    if (isPlaying && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [activeLineIndex, isPlaying]);

  // Smoothly scroll the side fretboard horizontally on narrow screens so active fret stays visible
  useEffect(() => {
    if (activeFretCellRef.current && fretboardScrollRef.current) {
      const container = fretboardScrollRef.current;
      const cell = activeFretCellRef.current;
      const containerRect = container.getBoundingClientRect();
      const cellRect = cell.getBoundingClientRect();
      if (cellRect.left < containerRect.left + 28 || cellRect.right > containerRect.right - 12) {
        const targetScrollLeft =
          cell.offsetLeft - container.clientWidth / 2 + cell.clientWidth / 2;
        container.scrollTo({
          left: Math.max(0, targetScrollLeft),
          behavior: 'smooth',
        });
      }
    }
  }, [activeNoteIndex]);

  const getFretData = (stringNumber: number, fret: number) => {
    const stringInfo = GUITAR_TUNING_MIDI.find((s) => s.stringNumber === stringNumber)!;
    const noteMidi = stringInfo.midi + fret;
    const guitarNote = midiToNoteName(noteMidi);
    const relativePitch = noteMidi - rootMidi;
    const { swara } = pitchToSwara(relativePitch);
    const bengali = BENGALI_SWARA_MAP[swara]?.symbol || swara;
    const sargam = SWARA_INFO[swara]?.symbol || swara;

    return {
      noteMidi,
      guitarNote,
      relativePitch,
      swara,
      bengali,
      sargam,
    };
  };

  const handleSyllableClick = (token: LyricLineToken) => {
    onSelectNote(token.noteIndex);
    setLastPluckedFret(null);
    audioSynth.playNoteWithActiveInterval(
      token.note.pitch,
      Math.max(0.55, token.note.duration * 0.65),
      rootKey,
      instrument
    );
  };

  const handleFretClick = (stringNumber: number, fret: number) => {
    const data = getFretData(stringNumber, fret);
    audioSynth.playTone(data.relativePitch, 0.85, rootKey, 'guitar');
    setLastPluckedFret({
      stringNumber,
      fret,
      noteName: data.guitarNote,
      bengali: data.bengali,
    });
  };

  const renderAboveLyricNote = (token: LyricLineToken, isActive: boolean) => {
    const bengaliWithOctave = formatOctaveMark(
      token.note.bengaliSymbol,
      token.note.octaveOffset
    );
    const sargamWithOctave = formatOctaveMark(
      SWARA_INFO[token.note.swara]?.symbol || token.note.swara,
      token.note.octaveOffset
    );

    const bengaliColorClass = isActive
      ? 'text-rose-950 font-black'
      : 'text-rose-300 group-hover:text-rose-200 font-bold';
    const englishColorClass = isActive
      ? 'text-emerald-950 font-black'
      : 'text-emerald-400 group-hover:text-emerald-300 font-bold';
    const sargamColorClass = isActive
      ? 'text-stone-950 font-black'
      : 'text-sky-300 group-hover:text-sky-200 font-bold';
    const sepColorClass = isActive ? 'text-stone-800' : 'text-stone-500';

    if (noteDisplayMode === 'bengali') {
      return <span className={bengaliColorClass}>{bengaliWithOctave}</span>;
    }
    if (noteDisplayMode === 'sargam') {
      return <span className={sargamColorClass}>{sargamWithOctave}</span>;
    }
    if (noteDisplayMode === 'guitar') {
      return <span className={englishColorClass}>{token.liveGuitarNote}</span>;
    }

    return (
      <>
        <span className={bengaliColorClass}>{bengaliWithOctave}</span>
        <span className={sepColorClass}>·</span>
        <span className={englishColorClass}>{token.liveGuitarNote}</span>
      </>
    );
  };

  const fretGridClass = FRET_GRID_CLASS[numFrets] || FRET_GRID_CLASS[13];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.95fr] gap-4 items-start w-full min-w-0 max-w-full">
      {/* LEFT: FULL LYRICS SHEET WITH NOTES & CHORDS ABOVE EACH LINE */}
      <div className="order-2 lg:order-1 bg-stone-950/90 border border-stone-800 rounded-xl p-3 sm:p-4 min-w-0 max-w-full overflow-hidden">
        {/* Lyrics Sheet Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 mb-3 border-b border-stone-800/90">
          <div className="flex items-center gap-2 min-w-0">
            <Music2 className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-stone-100 leading-tight">
                Full Lyrics &amp; Above-Line Notes Sheet
              </h3>
              <p className="text-[11px] text-stone-400 flex flex-wrap items-center gap-x-2">
                <span>Tap any syllable to hear the note and highlight its guitar fret</span>
                <span className="font-mono text-[10px]">
                  <span className="text-amber-400 font-bold">Chord</span>
                  <span className="text-stone-600"> · </span>
                  <span className="text-rose-300 font-bold">বাংলা</span>
                  <span className="text-stone-600"> · </span>
                  <span className="text-emerald-400 font-bold">English</span>
                </span>
              </p>
            </div>
          </div>

          {/* Note Format Toggle above Lyrics */}
          <div
            className="grid grid-cols-4 sm:flex items-center gap-1 bg-stone-900 p-1 rounded-lg border border-stone-800 text-[11px] shrink-0"
            role="group"
            aria-label="Note notation above lyrics"
          >
            <button
              type="button"
              onClick={() => setNoteDisplayMode('both')}
              className={`px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded transition-colors whitespace-nowrap ${
                noteDisplayMode === 'both'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              সা + Note
            </button>
            <button
              type="button"
              onClick={() => setNoteDisplayMode('bengali')}
              className={`px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded transition-colors whitespace-nowrap ${
                noteDisplayMode === 'bengali'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setNoteDisplayMode('sargam')}
              className={`px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded transition-colors whitespace-nowrap ${
                noteDisplayMode === 'sargam'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Sargam
            </button>
            <button
              type="button"
              onClick={() => setNoteDisplayMode('guitar')}
              className={`px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded transition-colors whitespace-nowrap ${
                noteDisplayMode === 'guitar'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              English
            </button>
          </div>
        </div>

        {/* Full Unclipped Lyric Lines */}
        {lyricLines.length === 0 ? (
          <div className="py-10 text-center text-xs text-stone-500">
            No notes or lyrics available for this song yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {lyricLines.map((line) => {
              const isLineActive = activeLineIndex === line.lineIndex;
              return (
                <React.Fragment key={line.lineIndex}>
                  {line.sectionLabel && (
                    <div className="pt-2 first:pt-0 flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                        {line.sectionLabel}
                      </span>
                      <span className="h-px flex-1 bg-stone-800/80" />
                    </div>
                  )}
                  <div
                    ref={isLineActive ? activeLineRef : null}
                    className={`rounded-lg px-2.5 py-2 transition-colors border ${
                      isLineActive
                        ? 'bg-stone-900/95 border-amber-500/50 shadow-sm'
                        : 'bg-stone-900/35 border-stone-800/60 hover:border-stone-700/70'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {/* Line Number */}
                      <span className="text-[10px] font-mono tabular-nums text-stone-500 pt-5 w-5 shrink-0 select-none">
                        {line.lineIndex + 1}
                      </span>

                    {/* Inline-Flex Aligned Chord + Note + Lyric Syllable Columns */}
                    <div className="flex flex-wrap items-end gap-y-2.5 min-w-0 flex-1">
                      {line.tokens.map((token) => {
                        const isActive = activeNoteIndex === token.noteIndex;
                        const lyricText = token.note.lyrics || token.note.swara;

                        return (
                          <button
                            key={`${token.note.id}-${token.noteIndex}`}
                            type="button"
                            onClick={() => handleSyllableClick(token)}
                            title={`${lyricText} · ${token.note.bengaliSwara} · ${token.liveGuitarNote}${
                              token.liveGuitarPosition
                                ? ` (String ${token.liveGuitarPosition.stringNumber}, Fret ${token.liveGuitarPosition.fret})`
                                : ''
                            }`}
                            className={`group flex flex-col items-start text-left rounded-md transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 min-h-[44px] sm:min-h-0 justify-center ${
                              token.isHyphenatedJoin ? 'mr-0.5' : 'mr-2 sm:mr-3'
                            } ${
                              isActive
                                ? 'bg-amber-400 text-stone-950 px-2 py-1 sm:px-1.5 sm:py-0.5 ring-2 ring-white shadow-md scale-[1.03]'
                                : 'px-2 py-1 sm:px-1 sm:py-0.5 hover:bg-stone-800/80'
                            }`}
                          >
                            {/* Chord Line (kept aligned across the row) */}
                            <span
                              className={`text-[10px] font-mono font-bold leading-none h-3.5 flex items-center ${
                                isActive
                                  ? 'text-stone-900'
                                  : token.displayChord
                                  ? 'text-amber-400'
                                  : 'text-transparent select-none'
                              }`}
                            >
                              {token.displayChord ? token.displayChord : '·'}
                            </span>

                            {/* Note Directly On Top of Syllable */}
                            <span className="text-[10px] sm:text-[11px] font-mono leading-tight whitespace-nowrap flex items-center gap-0.5">
                              {renderAboveLyricNote(token, isActive)}
                            </span>

                            {/* Lyric Syllable */}
                            <span
                              className={`text-sm sm:text-[15px] leading-snug tracking-normal ${
                                isActive
                                  ? 'text-stone-950 font-extrabold'
                                  : 'text-stone-100 font-medium'
                              }`}
                            >
                              {lyricText}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>

      {/* RIGHT (SIDE): LIVE SYNCED GUITAR FRETS DISPLAY */}
      <div className="order-1 lg:order-2 bg-stone-950/90 border border-stone-800 rounded-xl p-3 sm:p-4 lg:sticky lg:top-20 min-w-0 max-w-full overflow-hidden">
        {/* Fretboard Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-stone-800/90">
          <div className="flex items-center gap-2 min-w-0">
            <Guitar className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-stone-100 leading-tight">
                Synced Guitar Frets
              </h3>
              <p className="text-[11px] text-stone-400 font-mono">
                Standard EADGBE · Key {rootKey}4
              </p>
            </div>
          </div>

          <div
            className="flex items-center gap-1 bg-stone-900 p-1 rounded-lg border border-stone-800 text-[11px]"
            role="group"
            aria-label="Fretboard label mode"
          >
            <button
              type="button"
              onClick={() => setFretLabelMode('guitarNote')}
              className={`px-2.5 py-1.5 sm:px-2 sm:py-1 min-h-[38px] sm:min-h-0 rounded transition-colors ${
                fretLabelMode === 'guitarNote'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setFretLabelMode('bengali')}
              className={`px-2.5 py-1.5 sm:px-2 sm:py-1 min-h-[38px] sm:min-h-0 rounded transition-colors ${
                fretLabelMode === 'bengali'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              সা
            </button>
            <button
              type="button"
              onClick={() => setFretLabelMode('swara')}
              className={`px-2.5 py-1.5 sm:px-2 sm:py-1 min-h-[38px] sm:min-h-0 rounded transition-colors ${
                fretLabelMode === 'swara'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Sargam
            </button>
          </div>
        </div>

        {/* Currently Playing Note & Fret Readout */}
        <div className="bg-stone-900/90 border border-stone-800 rounded-lg p-2.5 mb-3">
          {activeToken ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 rounded-lg bg-stone-950 border border-amber-400/80 flex flex-col items-center justify-center shrink-0 shadow-sm">
                  <span className="text-sm font-mono font-black leading-none text-emerald-400">
                    {activeToken.liveGuitarNote}
                  </span>
                  <span className="text-[11px] font-serif font-bold leading-none mt-0.5 text-rose-300">
                    {activeToken.note.bengaliSymbol}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-100 truncate">
                    {activeToken.note.lyrics || activeToken.note.swara}
                  </div>
                  <div className="text-[11px] font-mono text-amber-300 font-bold tabular-nums">
                    {activeToken.liveGuitarPosition
                      ? `String ${activeToken.liveGuitarPosition.stringNumber} · Fret ${
                          activeToken.liveGuitarPosition.fret === 0
                            ? 'Open (0)'
                            : activeToken.liveGuitarPosition.fret
                        }`
                      : activeToken.liveGuitarNote}
                  </div>
                </div>
              </div>

              {activeToken.note.chord && (
                <div className="text-right font-mono">
                  <div className="text-xs font-bold text-emerald-400">
                    Chord: {activeToken.note.chord}
                  </div>
                  {activeChordFrets && (
                    <div className="text-[10px] text-stone-400 tabular-nums">
                      [{activeChordFrets.join(' ')}]
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs text-stone-400">
              <span>Press Play or tap any lyric syllable to sync guitar frets</span>
              {lastPluckedFret && (
                <span className="font-mono text-amber-300 font-bold shrink-0">
                  Str {lastPluckedFret.stringNumber}, Fret {lastPluckedFret.fret} ({lastPluckedFret.noteName})
                </span>
              )}
            </div>
          )}
        </div>

        {/* Compact Responsive 6-String Fretboard Grid */}
        <div className="sm:hidden flex items-center justify-end text-[10px] font-mono text-stone-400 mb-1">
          <span>Swipe fretboard →</span>
        </div>
        <div
          ref={fretboardScrollRef}
          className="overflow-x-auto pb-1.5 w-full max-w-full"
        >
          <div className="min-w-[440px] w-full select-none bg-stone-900/60 border border-stone-800 rounded-lg p-2">
            {/* Fret Numbers Top Row */}
            <div
              className={`grid ${fretGridClass} gap-0 text-center font-mono text-[9px] text-stone-400 mb-1 tabular-nums`}
            >
              <div className="text-stone-500">Str</div>
              {Array.from({ length: numFrets }).map((_, f) => (
                <div
                  key={f}
                  className={
                    FRET_MARKERS.includes(f) || f === 12
                      ? 'text-amber-400 font-bold'
                      : 'text-stone-500'
                  }
                >
                  {f}
                </div>
              ))}
            </div>

            {/* 6 Guitar Strings (1 High E4 -> 6 Low E2) */}
            <div className="flex flex-col gap-1.5 relative py-1">
              {GUITAR_TUNING_MIDI.map((stringInfo) => {
                const isStringPlaying =
                  activeToken?.liveGuitarPosition?.stringNumber === stringInfo.stringNumber;
                const stringThickness =
                  stringInfo.stringNumber >= 5
                    ? 'h-[2px]'
                    : stringInfo.stringNumber >= 3
                    ? 'h-[1.5px]'
                    : 'h-[1px]';

                return (
                  <div
                    key={stringInfo.stringNumber}
                    className={`grid ${fretGridClass} items-center relative`}
                  >
                    {/* String Tuning Label */}
                    <div
                      className={`font-mono text-[10px] font-bold pr-1 truncate ${
                        isStringPlaying ? 'text-amber-300' : 'text-stone-400'
                      }`}
                    >
                      {stringInfo.name[0]}
                      <span className="text-[8px] text-stone-500">{stringInfo.stringNumber}</span>
                    </div>

                    {/* Acoustic String Wire */}
                    <div
                      className={`absolute left-[28px] right-0 ${stringThickness} pointer-events-none z-0 transition-colors ${
                        isStringPlaying
                          ? 'bg-amber-400 shadow-sm shadow-amber-400/50'
                          : 'bg-stone-600/70'
                      }`}
                    />

                    {/* Frets 0..numFrets-1 */}
                    {Array.from({ length: numFrets }).map((_, fret) => {
                      const data = getFretData(stringInfo.stringNumber, fret);
                      const isPrimaryActive = activeToken
                        ? activeToken.liveGuitarPosition
                          ? activeToken.liveGuitarPosition.stringNumber === stringInfo.stringNumber &&
                            activeToken.liveGuitarPosition.fret === fret
                          : data.noteMidi === activeToken.liveMidi
                        : false;

                      const isIntervalActive = Boolean(
                        activeIntervalTarget &&
                          (activeIntervalTarget.pos
                            ? activeIntervalTarget.pos.stringNumber === stringInfo.stringNumber &&
                              activeIntervalTarget.pos.fret === fret
                            : data.noteMidi === activeIntervalTarget.midi)
                      );

                      const isAltActive =
                        !isPrimaryActive &&
                        !isIntervalActive &&
                        alternatePositions.some(
                          (p) => p.stringNumber === stringInfo.stringNumber && p.fret === fret
                        );

                      const isRootSa = data.relativePitch === 0;

                      const label =
                        fretLabelMode === 'bengali'
                          ? data.bengali
                          : fretLabelMode === 'guitarNote'
                          ? data.guitarNote.replace(/[0-9]/g, '')
                          : data.sargam;

                      return (
                        <button
                          key={fret}
                          ref={isPrimaryActive ? activeFretCellRef : null}
                          type="button"
                          onClick={() => handleFretClick(stringInfo.stringNumber, fret)}
                          title={`String ${stringInfo.stringNumber} (${stringInfo.name}), Fret ${fret} · ${data.guitarNote} · ${data.bengali}`}
                          className={`h-9 sm:h-8 flex items-center justify-center relative z-10 border-r border-stone-800/80 transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-400 ${
                            fret === 0
                              ? 'bg-stone-950/70 border-r-2 border-r-amber-500/40'
                              : 'hover:bg-amber-500/10'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[10px] sm:text-[9px] leading-none transition-transform ${
                              isPrimaryActive
                                ? 'bg-amber-400 text-stone-950 font-black scale-110 ring-2 ring-white shadow-md shadow-amber-500/50'
                                : isIntervalActive
                                ? 'bg-violet-500 text-stone-950 font-black scale-105 ring-2 ring-violet-300 shadow-md shadow-violet-500/40'
                                : isAltActive
                                ? 'bg-cyan-500/25 border border-cyan-400 text-cyan-200 font-bold'
                                : isRootSa
                                ? 'bg-emerald-950/90 border border-emerald-500/80 text-emerald-300 font-bold'
                                : 'bg-stone-900/95 border border-stone-800 text-stone-400 hover:border-amber-400/60 hover:text-amber-300'
                            }`}
                          >
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Fret Inlay Dots */}
            <div
              className={`grid ${fretGridClass} gap-0 text-center mt-1`}
            >
              <div />
              {Array.from({ length: numFrets }).map((_, f) => (
                <div key={f} className="flex justify-center items-center h-2">
                  {FRET_MARKERS.includes(f) && (
                    <span className="w-1 h-1 rounded-full bg-stone-600" />
                  )}
                  {f === 12 && (
                    <span className="flex gap-0.5">
                      <span className="w-1 h-1 rounded-full bg-amber-500/80" />
                      <span className="w-1 h-1 rounded-full bg-amber-500/80" />
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Compact Legend */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
              <span className="text-amber-300 font-medium">Playing Fret</span>
            </span>
            {intervalSemitones !== 0 && (
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-violet-500 inline-block" />
                <span className="text-violet-300 font-medium">
                  {intervalMode === 'harmony' ? 'Harmony' : 'Shifted'} ({intervalSemitones > 0 ? `+${intervalSemitones}` : intervalSemitones})
                </span>
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-cyan-500/30 border border-cyan-400 inline-block" />
              <span>Alt Position</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-950 border border-emerald-500 inline-block" />
              <span>Sa ({rootKey})</span>
            </span>
          </div>
          <span className="flex items-center gap-1 text-stone-500 font-mono text-[10px]">
            <Volume2 className="w-3 h-3" />
            Tap any fret to pluck
          </span>
        </div>
      </div>
    </div>
  );
};
