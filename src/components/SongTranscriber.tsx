/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Square,
  Plus,
  Trash2,
  FileText,
  Search,
  ArrowUpDown,
  RotateCcw,
  ShieldCheck,
  Minus,
  Guitar,
  Table2,
} from 'lucide-react';
import {
  CHROMATIC_NOTES,
  NotationNote,
  OctaveName,
  SWARA_INFO,
  SWARA_LIST,
  SwaraName,
  calculatePitch,
} from '../musicology/swaraCalculator';
import { ExtendedSongTranscription, SAMPLE_SONGS } from '../musicology/songDatabase';
import { createNotationNote, transcribeRawInput } from '../musicology/transcriptionEngine';
import { InstrumentTimbre, RhythmStyle, audioSynth } from '../musicology/audioPlayer';
import { RHYTHM_STYLE_OPTIONS } from '../musicology/rhythmEngine';
import {
  TransposeMode,
  resolveRagaDefinition,
  transposeNotesWithRagaLogic,
} from '../musicology/ragaValidator';
import { SyncedLyricsFretboardView } from './SyncedLyricsFretboardView';
import { SearchableSongDropdown } from './SearchableSongDropdown';

interface SongTranscriberProps {
  currentSong: ExtendedSongTranscription;
  onSongChange: (song: ExtendedSongTranscription) => void;
  activeNoteIndex: number | null;
  setActiveNoteIndex: (idx: number | null) => void;
  rootKey: string;
  onRootKeyChange: (key: string) => void;
  onOpenSearchModal: () => void;
}

export const SongTranscriber: React.FC<SongTranscriberProps> = ({
  currentSong,
  onSongChange,
  activeNoteIndex,
  setActiveNoteIndex,
  rootKey,
  onRootKeyChange,
  onOpenSearchModal,
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [tempo, setTempo] = useState<number>(currentSong.tempo || 90);
  const [instrument, setInstrument] = useState<InstrumentTimbre>('guitar');
  const [sustainPedal, setSustainPedal] = useState<boolean>(audioSynth.getSustainPedal());
  const [legatoMode, setLegatoMode] = useState<boolean>(audioSynth.getLegatoMode());
  const [rhythmEnabled, setRhythmEnabled] = useState<boolean>(audioSynth.getRhythmEnabled());
  const [rhythmStyle, setRhythmStyle] = useState<RhythmStyle>(audioSynth.getRhythmStyle());
  const [rawInputText, setRawInputText] = useState<string>('');
  const [showRawInputModal, setShowRawInputModal] = useState<boolean>(false);
  const [studioSubView, setStudioSubView] = useState<'lyrics-fretboard' | 'table' | 'transpose'>(
    'lyrics-fretboard'
  );

  // Raga-Aware Transposition Utility State
  const [transposeSemitones, setTransposeSemitones] = useState<number>(2);
  const [transposeMode, setTransposeMode] = useState<TransposeMode>('key');
  const [maintainRagaLogic, setMaintainRagaLogic] = useState<boolean>(true);
  const [lastTransposeStatus, setLastTransposeStatus] = useState<string | null>(null);
  const [preTransposeSnapshot, setPreTransposeSnapshot] = useState<{
    songId: string;
    notes: NotationNote[];
    rootKey: string;
  } | null>(null);

  const activeRowRef = useRef<HTMLTableRowElement | null>(null);

  // Sync tempo and clear transpose snapshot when song changes
  useEffect(() => {
    setTempo(currentSong.tempo || 90);
    audioSynth.setTimeSignature(currentSong.timeSignature);
    setLastTransposeStatus(null);
    setPreTransposeSnapshot(null);
  }, [currentSong.id]);

  // Subscribe to central audioSynth state
  useEffect(() => {
    const unsub = audioSynth.subscribe((state) => {
      setIsPlaying(state.isPlaying);
      setActiveNoteIndex(state.currentNoteIndex);
      setSustainPedal(state.sustainPedal);
      setLegatoMode(state.legatoMode);
      setRhythmEnabled(state.rhythmEnabled);
      setRhythmStyle(state.rhythmStyle);
    });
    return () => {
      unsub();
    };
  }, [setActiveNoteIndex]);

  // Auto-scroll table to active note
  useEffect(() => {
    if (activeRowRef.current) {
      activeRowRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [activeNoteIndex]);

  const handlePlay = () => {
    if (isPlaying) {
      audioSynth.stopSequence();
      return;
    }

    audioSynth.playSequence(
      currentSong.notes,
      tempo,
      rootKey,
      instrument,
      (idx) => setActiveNoteIndex(idx),
      undefined,
      currentSong.timeSignature
    );
  };

  const handleStop = () => {
    audioSynth.stopSequence();
  };

  const handleSelectPreset = (songId: string) => {
    handleStop();
    const found = SAMPLE_SONGS.find((s) => s.id === songId);
    if (found) {
      onSongChange(found);
      if (found.rootKey) onRootKeyChange(found.rootKey);
    }
  };

  const handleRawTranscribe = () => {
    if (!rawInputText.trim()) return;
    const parsedNotes = transcribeRawInput(rawInputText, rootKey);
    if (parsedNotes.length > 0) {
      onSongChange({
        id: `custom-${Date.now()}`,
        title: 'Custom Transcription',
        thaat: 'Bilawal Thaat (Major)',
        category: 'Traditional',
        tags: ['Custom', 'User Transcription'],
        timeSignature: '4/4',
        tempo,
        rootKey,
        notes: parsedNotes,
      });
      setShowRawInputModal(false);
      setRawInputText('');
    }
  };

  const handleUpdateNote = (
    index: number,
    field: keyof NotationNote,
    value: string | number
  ) => {
    const updatedNotes = [...currentSong.notes];
    const note = { ...updatedNotes[index] };

    if (field === 'swara') {
      const swara = value as SwaraName;
      note.swara = swara;
      note.pitch = calculatePitch(swara, note.octaveOffset);
      const enriched = createNotationNote(
        note.id,
        swara,
        note.octave,
        note.octaveOffset,
        note.duration,
        note.lyrics,
        note.chord,
        rootKey
      );
      updatedNotes[index] = enriched;
    } else if (field === 'octave') {
      const octave = value as OctaveName;
      const offset =
        octave === 'Taar'
          ? 1
          : octave === 'Mandra'
          ? -1
          : octave === 'Ati-Taar'
          ? 2
          : octave === 'Ati-Mandra'
          ? -2
          : 0;
      note.octave = octave;
      note.octaveOffset = offset;
      note.pitch = calculatePitch(note.swara, offset);
      const enriched = createNotationNote(
        note.id,
        note.swara,
        octave,
        offset,
        note.duration,
        note.lyrics,
        note.chord,
        rootKey
      );
      updatedNotes[index] = enriched;
    } else if (field === 'duration') {
      note.duration = Number(value);
      updatedNotes[index] = note;
    } else if (field === 'lyrics') {
      note.lyrics = String(value);
      updatedNotes[index] = note;
    } else if (field === 'chord') {
      note.chord = String(value);
      updatedNotes[index] = note;
    }

    onSongChange({
      ...currentSong,
      notes: updatedNotes,
    });
  };

  const handleDeleteNote = (index: number) => {
    const updated = currentSong.notes.filter((_, i) => i !== index);
    onSongChange({
      ...currentSong,
      notes: updated,
    });
  };

  const handleAddNote = () => {
    const newNote = createNotationNote(
      `note-${Date.now()}`,
      'Sa',
      'Madhya',
      0,
      1,
      'সা',
      'C',
      rootKey
    );
    onSongChange({
      ...currentSong,
      notes: [...currentSong.notes, newNote],
    });
  };

  // Live preview of Raga-aware transposition
  const activeRagaDef = resolveRagaDefinition(currentSong.raga || currentSong.thaat);
  const transposePreview = transposeNotesWithRagaLogic(
    currentSong.notes,
    transposeSemitones,
    rootKey,
    currentSong.raga || currentSong.thaat,
    transposeMode,
    maintainRagaLogic
  );

  const handleApplyTranspose = () => {
    if (transposeSemitones === 0) return;
    handleStop();

    if (!preTransposeSnapshot || preTransposeSnapshot.songId !== currentSong.id) {
      setPreTransposeSnapshot({
        songId: currentSong.id,
        notes: currentSong.notes,
        rootKey,
      });
    }

    const result = transposeNotesWithRagaLogic(
      currentSong.notes,
      transposeSemitones,
      rootKey,
      currentSong.raga || currentSong.thaat,
      transposeMode,
      maintainRagaLogic
    );

    if (result.newRootKey !== rootKey) {
      onRootKeyChange(result.newRootKey);
    }

    onSongChange({
      ...currentSong,
      rootKey: result.newRootKey,
      notes: result.notes,
    });

    const dirLabel = transposeSemitones > 0 ? `+${transposeSemitones}` : `${transposeSemitones}`;
    if (transposeMode === 'key') {
      setLastTransposeStatus(
        `Transposed ${dirLabel} st -> Key ${result.newRootKey} · ${result.raga.name} (${result.conformancePercentage}% conformance)`
      );
    } else {
      setLastTransposeStatus(
        `Shifted melody ${dirLabel} st · ${
          maintainRagaLogic
            ? `${result.snappedCount} note${result.snappedCount === 1 ? '' : 's'} snapped to ${result.raga.name}`
            : 'Chromatic shift'
        } (${result.conformancePercentage}% conformance)`
      );
    }
  };

  const handleResetTranspose = () => {
    if (!preTransposeSnapshot || preTransposeSnapshot.songId !== currentSong.id) return;
    handleStop();
    onRootKeyChange(preTransposeSnapshot.rootKey);
    onSongChange({
      ...currentSong,
      rootKey: preTransposeSnapshot.rootKey,
      notes: preTransposeSnapshot.notes,
    });
    setPreTransposeSnapshot(null);
    setLastTransposeStatus('Restored original key and swara sequence.');
  };

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl space-y-4 sm:space-y-5 w-full min-w-0 max-w-full overflow-visible">
      {/* Top Bar: Song Selection, Search & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-stone-800 pb-4 min-w-0">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
            <span className="text-lg sm:text-xl font-bold text-stone-100 font-serif break-words">
              {currentSong.title}
            </span>
            {currentSong.titleBengali && (
              <span className="text-xs sm:text-sm text-cyan-300 font-medium break-words">
                ({currentSong.titleBengali})
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-400 mt-1 font-mono">
            <span>{currentSong.artistOrSource || 'Musicology Engine'}</span>
            <span>·</span>
            <span className="text-amber-400 font-medium">{currentSong.thaat}</span>
            <span>·</span>
            <span>{currentSong.notes.length} Total Swaras</span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0 w-full lg:w-auto">
          {/* Preset Searchable Dropdown */}
          <SearchableSongDropdown
            songs={SAMPLE_SONGS}
            currentSong={currentSong}
            onSelectSong={handleSelectPreset}
          />

          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            {/* Search Library Button */}
            <button
              onClick={onOpenSearchModal}
              className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[44px] sm:min-h-[36px] rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition-colors shadow-sm shrink-0 whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span>Search ({SAMPLE_SONGS.length})</span>
            </button>

            {/* Raw Input Modal Trigger */}
            <button
              onClick={() => setShowRawInputModal(!showRawInputModal)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 min-h-[44px] sm:min-h-[36px] rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs transition-colors shrink-0 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Transcribe Lyrics</span>
            </button>
          </div>
        </div>
      </div>

      {/* Playback & Audio Settings Ribbon */}
      <div className="bg-stone-950/80 border border-stone-800 rounded-lg p-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 min-w-0">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2">
            <button
              onClick={handlePlay}
              className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-[38px] rounded-lg font-bold text-xs transition-all shadow-md ${
                isPlaying
                  ? 'bg-amber-400 text-stone-950 ring-2 ring-amber-300 animate-pulse'
                  : 'bg-amber-500 hover:bg-amber-400 text-stone-950'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              {isPlaying ? 'Pause Song' : 'Play Complete Song'}
            </button>

            <button
              onClick={handleStop}
              disabled={!isPlaying}
              className={`min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[38px] flex items-center justify-center p-2.5 sm:p-2 rounded-lg border text-xs transition-colors shrink-0 ${
                isPlaying
                  ? 'bg-stone-900 border-stone-700 text-rose-400 hover:bg-stone-800'
                  : 'bg-stone-900/40 border-stone-800/40 text-stone-600 cursor-not-allowed'
              }`}
              title="Stop Playback"
              aria-label="Stop Playback"
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          </div>

          {/* Instrument Selector */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 bg-stone-900 p-1 rounded-lg border border-stone-800 text-xs min-w-0">
            <span className="hidden sm:inline text-[10px] text-stone-500 uppercase px-1.5 font-mono">Timbre:</span>
            <button
              onClick={() => setInstrument('guitar')}
              className={`px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded transition-colors ${
                instrument === 'guitar'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Acoustic Guitar
            </button>
            <button
              onClick={() => setInstrument('harmonium')}
              className={`px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded transition-colors ${
                instrument === 'harmonium'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Harmonium
            </button>
            <button
              onClick={() => setInstrument('piano')}
              className={`px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded transition-colors ${
                instrument === 'piano'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Piano
            </button>
            <button
              onClick={() => setInstrument('flute')}
              className={`px-2 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded transition-colors ${
                instrument === 'flute'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Flute
            </button>
          </div>
        </div>

        {/* Articulation, Root Key & Tempo Controls */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs font-mono min-w-0">
          {/* Sustain, Legato & Rhythm Toggles */}
          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 bg-stone-900 p-1 rounded-lg border border-stone-800 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => audioSynth.setSustainPedal(!sustainPedal)}
              aria-pressed={sustainPedal}
              title="Toggle Sustain Pedal (sympathetic string ring & extended decay)"
              className={`px-2 py-2 sm:px-2.5 sm:py-1 min-h-[40px] sm:min-h-0 flex items-center justify-center rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                sustainPedal
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              }`}
            >
              Sustain: {sustainPedal ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => audioSynth.setLegatoMode(!legatoMode)}
              aria-pressed={legatoMode}
              title="Toggle Legato Playback (smooth hammer-on / slide phrasing without re-picking)"
              className={`px-2 py-2 sm:px-2.5 sm:py-1 min-h-[40px] sm:min-h-0 flex items-center justify-center rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                legatoMode
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              }`}
            >
              Legato: {legatoMode ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => audioSynth.setRhythmEnabled(!rhythmEnabled)}
              aria-pressed={rhythmEnabled}
              title="Enable or disable percussion rhythm groove live while playing"
              className={`px-2 py-2 sm:px-2.5 sm:py-1 min-h-[40px] sm:min-h-0 flex items-center justify-center rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                rhythmEnabled
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                  : 'text-stone-400 hover:text-stone-200 border border-transparent'
              }`}
            >
              Rhythm: {rhythmEnabled ? 'ON' : 'OFF'}
            </button>
            {rhythmEnabled && (
              <select
                value={rhythmStyle}
                onChange={(e) => audioSynth.setRhythmStyle(e.target.value as RhythmStyle)}
                aria-label="Rhythm groove style"
                className="col-span-3 sm:col-span-1 bg-stone-950 border border-stone-700 text-amber-300 text-xs sm:text-[11px] font-bold rounded px-2 py-2 sm:px-1.5 sm:py-0.5 min-h-[38px] sm:min-h-0 focus:outline-none focus:border-amber-500"
              >
                {RHYTHM_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-stone-400">Root Key (Sa):</span>
            <select
              value={rootKey}
              onChange={(e) => onRootKeyChange(e.target.value)}
              className="bg-stone-900 border border-stone-700 text-amber-300 font-bold rounded px-2.5 py-2 sm:px-2 sm:py-1 min-h-[40px] sm:min-h-0 text-sm sm:text-xs focus:outline-none focus:border-amber-500"
            >
              {CHROMATIC_NOTES.map((k) => (
                <option key={k} value={k}>
                  {k}4
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial min-w-[180px] min-h-[40px] sm:min-h-0">
            <span className="text-stone-400">Tempo:</span>
            <input
              type="range"
              min="40"
              max="200"
              value={tempo}
              onChange={(e) => {
                const nextTempo = Number(e.target.value);
                setTempo(nextTempo);
                audioSynth.setLiveTempo(nextTempo);
              }}
              aria-label="Tempo BPM"
              className="flex-1 sm:w-24 h-2 accent-amber-500 cursor-pointer"
            />
            <span className="text-stone-200 font-bold w-16 text-right tabular-nums">{tempo} BPM</span>
          </div>
        </div>
      </div>

      {/* Studio Sub-View Switcher: Synced Lyrics + Guitar Frets | Edit Notes Table | Transpose & Raga */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-800 pb-3">
        <div
          className="grid grid-cols-3 sm:flex items-center gap-1 bg-stone-950 p-1 rounded-lg border border-stone-800 text-xs w-full sm:w-auto"
          role="tablist"
          aria-label="Studio workspace views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={studioSubView === 'lyrics-fretboard'}
            onClick={() => setStudioSubView('lyrics-fretboard')}
            className={`flex items-center justify-center gap-1.5 px-2 py-2 sm:px-3 sm:py-1.5 min-h-[44px] sm:min-h-[36px] rounded-md transition-colors whitespace-nowrap ${
              studioSubView === 'lyrics-fretboard'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <Guitar className="w-3.5 h-3.5 shrink-0" />
            <span>Lyrics &amp; Frets</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioSubView === 'table'}
            onClick={() => setStudioSubView('table')}
            className={`flex items-center justify-center gap-1.5 px-2 py-2 sm:px-3 sm:py-1.5 min-h-[44px] sm:min-h-[36px] rounded-md transition-colors whitespace-nowrap ${
              studioSubView === 'table'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <Table2 className="w-3.5 h-3.5 shrink-0" />
            <span>Notes ({currentSong.notes.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={studioSubView === 'transpose'}
            onClick={() => setStudioSubView('transpose')}
            className={`flex items-center justify-center gap-1.5 px-2 py-2 sm:px-3 sm:py-1.5 min-h-[44px] sm:min-h-[36px] rounded-md transition-colors whitespace-nowrap ${
              studioSubView === 'transpose'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <ArrowUpDown className="w-3.5 h-3.5 shrink-0" />
            <span>Transpose</span>
          </button>
        </div>

        <span className="text-[11px] font-mono text-stone-400 hidden md:inline">
          {studioSubView === 'lyrics-fretboard'
            ? 'Synced full lyrics, above-line notes & live side guitar fretboard'
            : studioSubView === 'table'
            ? 'Edit swaras, lyrics, chords, and beat durations'
            : `Transpose key or melody while preserving ${activeRagaDef.name}`}
        </span>
      </div>

      {/* Raw Input Modal */}
      {showRawInputModal && (
        <div className="bg-stone-950 border border-amber-500/40 rounded-lg p-4 animate-in fade-in">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-bold text-amber-300">
              Raw Song Request / Lyrics & Sargam Transcriber
            </h4>
            <span className="text-[10px] text-stone-500 font-mono">
              Supports: [Chord], Bengali (সা রে গ ম), Hindustani (S R G M), word(S)
            </span>
          </div>
          <p className="text-xs text-stone-400 mb-2">
            Type or paste lyrics with chords or swaras. Example:{' '}
            <code className="text-amber-200">
              [C] পু-(.P) রা-(S) নো(S) সেই(G) [G] দি-(R) নের(S) ক-(R) থা(G)
            </code>
          </p>
          <textarea
            rows={4}
            value={rawInputText}
            onChange={(e) => setRawInputText(e.target.value)}
            placeholder="[C] S S P P [F] D D [C] P | [F] M M [C] G G [G] R R [C] S"
            className="w-full bg-stone-900 border border-stone-800 rounded-lg p-3 text-base sm:text-xs font-mono text-stone-200 focus:outline-none focus:border-amber-500"
          />
          <div className="flex items-center justify-end gap-2 mt-2">
            <button
              onClick={() => setShowRawInputModal(false)}
              className="px-3 py-2 sm:py-1 min-h-[40px] sm:min-h-0 rounded text-xs text-stone-400 hover:text-stone-200"
            >
              Cancel
            </button>
            <button
              onClick={handleRawTranscribe}
              className="px-4 py-2 sm:py-1.5 min-h-[40px] sm:min-h-0 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs"
            >
              Transcribe & Replace Song
            </button>
          </div>
        </div>
      )}

      {/* VIEW 1 (DEFAULT): SYNCED FULL LYRICS WITH ABOVE-LINE NOTES + SIDE GUITAR FRETS */}
      {studioSubView === 'lyrics-fretboard' && (
        <SyncedLyricsFretboardView
          notes={currentSong.notes}
          activeNoteIndex={activeNoteIndex}
          onSelectNote={(idx) => setActiveNoteIndex(idx)}
          rootKey={rootKey}
          songRootKey={currentSong.rootKey}
          instrument={instrument}
          isPlaying={isPlaying}
        />
      )}

      {/* VIEW 3: RAGA-AWARE TRANSPOSITION UTILITY */}
      {studioSubView === 'transpose' && (
      <div className="bg-stone-950/80 border border-stone-800 rounded-lg p-3 space-y-2.5 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <ArrowUpDown className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-bold text-stone-100">Raga-Aware Transposition Utility</span>
            <span className="text-stone-500 font-mono text-[11px] hidden sm:inline">
              · {activeRagaDef.name} ({activeRagaDef.thaat})
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] font-mono text-cyan-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              {transposeMode === 'key'
                ? `${rootKey} → ${transposePreview.newRootKey} (${transposePreview.conformancePercentage}% Raga preserved)`
                : `${transposePreview.snappedCount} swara snap${transposePreview.snappedCount === 1 ? '' : 's'} · ${transposePreview.conformancePercentage}% conformance`}
            </span>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          {/* Semitone Stepper + Quick Interval Chips */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="flex items-center bg-stone-900 border border-stone-700 rounded-lg overflow-hidden">
              <button
                onClick={() => setTransposeSemitones((s) => Math.max(-12, s - 1))}
                className="px-2.5 py-1.5 text-stone-300 hover:bg-stone-800 hover:text-amber-300 transition-colors"
                title="Decrease 1 semitone"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-3 py-1 font-mono text-xs font-bold text-amber-300 min-w-[74px] text-center">
                {transposeSemitones > 0 ? `+${transposeSemitones}` : transposeSemitones} st
              </span>
              <button
                onClick={() => setTransposeSemitones((s) => Math.min(12, s + 1))}
                className="px-2.5 py-1.5 text-stone-300 hover:bg-stone-800 hover:text-amber-300 transition-colors"
                title="Increase 1 semitone"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {[-12, -5, -2, -1, 1, 2, 5, 7, 12].map((st) => (
                <button
                  key={st}
                  onClick={() => setTransposeSemitones(st)}
                  className={`px-2 py-1 rounded text-[11px] font-mono transition-colors ${
                    transposeSemitones === st
                      ? 'bg-amber-500 text-stone-950 font-bold'
                      : 'bg-stone-900 text-stone-400 hover:text-stone-200 border border-stone-800'
                  }`}
                >
                  {st > 0 ? `+${st}` : st}
                </button>
              ))}
            </div>
          </div>

          {/* Mode Toggle, Raga Snap Checkbox & Apply / Reset Buttons */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="flex items-center gap-1 bg-stone-900 p-1 rounded-lg border border-stone-800 text-[11px]">
              <button
                onClick={() => setTransposeMode('key')}
                className={`px-2.5 py-1 rounded transition-colors ${
                  transposeMode === 'key'
                    ? 'bg-amber-500 text-stone-950 font-bold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Shift Key & Chords
              </button>
              <button
                onClick={() => setTransposeMode('melody')}
                className={`px-2.5 py-1 rounded transition-colors ${
                  transposeMode === 'melody'
                    ? 'bg-amber-500 text-stone-950 font-bold'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Shift Melody Swaras
              </button>
            </div>

            {transposeMode === 'melody' && (
              <label className="flex items-center gap-1.5 text-[11px] text-stone-300 cursor-pointer select-none px-1.5">
                <input
                  type="checkbox"
                  checked={maintainRagaLogic}
                  onChange={(e) => setMaintainRagaLogic(e.target.checked)}
                  className="accent-amber-500 rounded"
                />
                <span>Maintain Raga Logic</span>
              </label>
            )}

            <button
              onClick={handleApplyTranspose}
              disabled={transposeSemitones === 0}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                transposeSemitones !== 0
                  ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-sm'
                  : 'bg-stone-800 text-stone-500 cursor-not-allowed'
              }`}
            >
              Apply Transpose
            </button>

            {preTransposeSnapshot && preTransposeSnapshot.songId === currentSong.id && (
              <button
                onClick={handleResetTranspose}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs transition-colors"
                title="Restore original key & swaras"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {lastTransposeStatus && (
          <div className="text-[11px] font-mono text-emerald-400 pt-1 border-t border-stone-800/80">
            {lastTransposeStatus}
          </div>
        )}
      </div>
      )}

      {/* VIEW 2: NOTE-BY-NOTE INTERACTIVE TIMELINE TABLE */}
      {studioSubView === 'table' && (
      <div className="min-w-0 max-w-full">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
            Notation Notes Timeline ({currentSong.notes.length} total notes)
          </span>
          <button
            onClick={handleAddNote}
            className="flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 font-mono shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Add Note
          </button>
        </div>

        <div className="overflow-x-auto max-h-[360px] overflow-y-auto border border-stone-800 rounded-lg w-full max-w-full">
          <table className="w-full text-xs text-left border-collapse font-mono min-w-[760px]">
            <thead className="sticky top-0 bg-stone-950 border-b border-stone-800 text-stone-400 z-10">
              <tr>
                <th className="py-2 px-2.5 w-10">#</th>
                <th className="py-2 px-2.5">Lyric</th>
                <th className="py-2 px-2.5">Chord</th>
                <th className="py-2 px-2.5">Swara</th>
                <th className="py-2 px-2.5">বাংলা (Bengali)</th>
                <th className="py-2 px-2.5">Octave</th>
                <th className="py-2 px-2.5 text-amber-300">Relative Pitch</th>
                <th className="py-2 px-2.5 text-emerald-400">Guitar Note</th>
                <th className="py-2 px-2.5 text-cyan-300">Guitar Fret</th>
                <th className="py-2 px-2.5 w-16">Beats</th>
                <th className="py-2 px-2.5 w-12 text-center">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-800/60 bg-stone-900/60">
              {currentSong.notes.map((note, index) => {
                const isActive = activeNoteIndex === index;
                return (
                  <tr
                    key={note.id || index}
                    ref={isActive ? activeRowRef : null}
                    className={`transition-colors ${
                      isActive
                        ? 'bg-amber-500/25 text-amber-100 border-l-4 border-l-amber-400 font-bold'
                        : 'hover:bg-stone-800/40 text-stone-300'
                    }`}
                  >
                    <td className="py-1.5 px-2.5 text-stone-500 text-[11px]">
                      {index + 1}
                    </td>

                    {/* Lyric syllable */}
                    <td className="py-1.5 px-2.5">
                      <input
                        type="text"
                        value={note.lyrics || ''}
                        onChange={(e) => handleUpdateNote(index, 'lyrics', e.target.value)}
                        className="bg-transparent border-b border-dashed border-stone-700 hover:border-stone-500 focus:border-amber-400 focus:outline-none w-24 px-1 py-0.5 text-stone-100 font-sans font-medium"
                      />
                    </td>

                    {/* Chord */}
                    <td className="py-1.5 px-2.5">
                      <input
                        type="text"
                        value={note.chord || ''}
                        placeholder="--"
                        onChange={(e) => handleUpdateNote(index, 'chord', e.target.value)}
                        className="bg-stone-950/60 border border-stone-800 rounded px-1.5 py-0.5 text-amber-300 font-bold w-14 text-center focus:outline-none focus:border-amber-500"
                      />
                    </td>

                    {/* Swara Selector */}
                    <td className="py-1.5 px-2.5">
                      <select
                        value={note.swara}
                        onChange={(e) => handleUpdateNote(index, 'swara', e.target.value)}
                        className="bg-stone-950 border border-stone-700 rounded px-1.5 py-0.5 text-stone-200 focus:outline-none focus:border-amber-500"
                      >
                        {SWARA_LIST.map((s) => (
                          <option key={s} value={s}>
                            {s} ({SWARA_INFO[s].symbol})
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Bengali representation */}
                    <td className="py-1.5 px-2.5 font-sans font-semibold text-rose-300">
                      {note.bengaliSymbol} · {note.bengaliSwara}
                    </td>

                    {/* Octave Selector */}
                    <td className="py-1.5 px-2.5">
                      <select
                        value={note.octave}
                        onChange={(e) => handleUpdateNote(index, 'octave', e.target.value)}
                        className="bg-stone-950 border border-stone-700 rounded px-1.5 py-0.5 text-stone-200 focus:outline-none focus:border-amber-500 text-[11px]"
                      >
                        <option value="Mandra">Mandra (-12)</option>
                        <option value="Madhya">Madhya (0)</option>
                        <option value="Taar">Taar (+12)</option>
                      </select>
                    </td>

                    {/* Pitch Integer */}
                    <td className="py-1.5 px-2.5 font-bold text-amber-400">
                      {note.pitch >= 0 ? `+${note.pitch}` : note.pitch}
                    </td>

                    {/* Guitar Note */}
                    <td className="py-1.5 px-2.5 font-bold text-emerald-400">
                      {note.guitarNote || '--'}
                    </td>

                    {/* Guitar Fret position */}
                    <td className="py-1.5 px-2.5 text-cyan-400 text-[11px]">
                      {note.guitarPosition
                        ? `Str ${note.guitarPosition.stringNumber}, Fret ${note.guitarPosition.fret}`
                        : '--'}
                    </td>

                    {/* Duration in Beats */}
                    <td className="py-1.5 px-2.5">
                      <input
                        type="number"
                        step="0.25"
                        min="0.25"
                        max="8"
                        value={note.duration}
                        onChange={(e) => handleUpdateNote(index, 'duration', e.target.value)}
                        className="bg-stone-950 border border-stone-800 rounded px-1.5 py-0.5 text-stone-200 w-14 text-center focus:outline-none focus:border-amber-500"
                      />
                    </td>

                    {/* Delete button */}
                    <td className="py-1.5 px-2.5 text-center">
                      <button
                        onClick={() => handleDeleteNote(index)}
                        className="text-stone-500 hover:text-rose-400 transition-colors"
                        title="Delete note"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
};
