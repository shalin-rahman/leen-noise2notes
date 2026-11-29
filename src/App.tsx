/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { BottomNav, StudioTab } from './components/BottomNav';
import { KaraokeSyncBanner } from './components/KaraokeSyncBanner';
import { SongImportSuite } from './components/SongImportSuite';
import { SongTranscriber } from './components/SongTranscriber';
import { LiveAudioTranscriber } from './components/LiveAudioTranscriber';
import { GuitarFretboard } from './components/GuitarFretboard';
import { RagaValidatorPanel } from './components/RagaValidatorPanel';
import { ChordProgressionViewer } from './components/ChordProgressionViewer';
import { CircleOfFifthsPanel } from './components/CircleOfFifthsPanel';
import { TriadsAndTonesPanel } from './components/TriadsAndTonesPanel';
import { GuitarScalesPanel } from './components/GuitarScalesPanel';
import { OctavePitchCalculator } from './components/OctavePitchCalculator';
import { JsonViewerPanel } from './components/JsonViewerPanel';
import { SongSearchModal } from './components/SongSearchModal';
import { ExtendedSongTranscription, SAMPLE_SONGS } from './musicology/songDatabase';
import { NotationNote } from './musicology/swaraCalculator';
import { analyzeChordProgressions } from './musicology/chordAnalyzer';
import { audioSynth } from './musicology/audioPlayer';
import {
  Guitar,
  Layers,
  ShieldCheck,
  Calculator,
  Radio,
  FileJson,
  Music4,
  Disc,
  Shapes,
  Music2,
} from 'lucide-react';

export default function App() {
  const [currentSong, setCurrentSong] = useState<ExtendedSongTranscription>(SAMPLE_SONGS[0]);
  const [activeNoteIndex, setActiveNoteIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [rootKey, setRootKey] = useState<string>(SAMPLE_SONGS[0]?.rootKey || 'C');
  const [activeTab, setActiveTab] = useState<StudioTab>('transcriber');
  const [guitarSubTab, setGuitarSubTab] = useState<
    'fretboard' | 'chords' | 'circle' | 'triads' | 'scales'
  >('fretboard');
  const [ragaSubTab, setRagaSubTab] = useState<'validator' | 'calculator'>('validator');
  const [toolsSubTab, setToolsSubTab] = useState<'live' | 'json'>('live');
  const [isSearchModalOpen, setIsSearchModalOpen] = useState<boolean>(false);

  // Subscribe to central audio synthesizer state
  useEffect(() => {
    const unsub = audioSynth.subscribe((state) => {
      setIsPlaying(state.isPlaying);
      setActiveNoteIndex(state.currentNoteIndex);
    });
    return () => {
      unsub();
    };
  }, []);

  const chordProgressions = analyzeChordProgressions(currentSong.notes, rootKey);

  const handleTogglePlay = () => {
    if (isPlaying) {
      audioSynth.stopSequence();
    } else {
      audioSynth.playSequence(
        currentSong.notes,
        currentSong.tempo || 90,
        rootKey,
        'guitar',
        (idx) => setActiveNoteIndex(idx),
        undefined,
        currentSong.timeSignature
      );
    }
  };

  const handleLiveNoteRecorded = (newNote: NotationNote) => {
    setCurrentSong((prev) => ({
      ...prev,
      notes: [...prev.notes, newNote],
    }));
    setActiveNoteIndex(currentSong.notes.length);
  };

  const handleTagRaga = (ragaId: string) => {
    setCurrentSong((prev) => ({
      ...prev,
      raga: ragaId,
    }));
  };

  const handleUpdateNotes = (updatedNotes: NotationNote[]) => {
    setCurrentSong((prev) => ({
      ...prev,
      notes: updatedNotes,
    }));
  };

  const handleSelectBottomTab = (tab: StudioTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadSongFromSuite = (song: ExtendedSongTranscription) => {
    audioSynth.stopSequence();
    setCurrentSong(song);
    if (song.rootKey) setRootKey(song.rootKey);
    setActiveTab('transcriber');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-stone-950 text-stone-100 flex flex-col font-sans selection:bg-amber-500/20 selection:text-amber-200 pb-24 sm:pb-24">
      {/* Compact Sticky Header */}
      <Header
        rootKey={rootKey}
        onOpenSearchModal={() => setIsSearchModalOpen(true)}
        isPlaying={isPlaying}
        onTogglePlay={handleTogglePlay}
        currentSongTitle={currentSong.title}
      />

      {/* Main Parted Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 py-3.5 sm:px-6 sm:py-5 space-y-4 min-w-0">
        {/* Compact Active Song Context Bar when outside Studio tab */}
        {activeTab !== 'transcriber' && (
          <div className="bg-stone-900/90 border border-stone-800 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <span className="font-mono text-amber-400 font-bold truncate max-w-[220px] sm:max-w-md">
                ♫ {currentSong.title}
              </span>
              <span className="text-stone-500">·</span>
              <span className="text-stone-400 font-mono">
                Key {rootKey} · {currentSong.notes.length} Swaras
              </span>
              {currentSong.raga && (
                <>
                  <span className="text-stone-500">·</span>
                  <span className="text-cyan-400 font-mono">Raag {currentSong.raga.toUpperCase()}</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => handleSelectBottomTab('transcriber')}
              className="flex items-center gap-1 text-amber-400 hover:text-amber-300 font-bold shrink-0"
            >
              <Music4 className="w-3.5 h-3.5" />
              <span>Open Studio →</span>
            </button>
          </div>
        )}

        {/* PART 1: FULL SONGS LIBRARY & IMPORTER */}
        {activeTab === 'discover' && (
          <section id="discover" className="min-w-0 max-w-full">
            <SongImportSuite
              onLoadSong={handleLoadSongFromSuite}
              rootKey={rootKey}
              currentSongId={currentSong.id}
            />
          </section>
        )}

        {/* PART 2: STUDIO (KARAOKE WAVE + TRANSCRIBER + SUSTAIN/LEGATO + TRANSPOSE) */}
        {activeTab === 'transcriber' && (
          <div className="space-y-4 min-w-0 max-w-full">
            <KaraokeSyncBanner
              notes={currentSong.notes}
              activeNoteIndex={activeNoteIndex}
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              rootKey={rootKey}
            />

            <section id="transcriber" className="min-w-0 max-w-full">
              <SongTranscriber
                currentSong={currentSong}
                onSongChange={setCurrentSong}
                activeNoteIndex={activeNoteIndex}
                setActiveNoteIndex={setActiveNoteIndex}
                rootKey={rootKey}
                onRootKeyChange={setRootKey}
                onOpenSearchModal={() => setIsSearchModalOpen(true)}
              />
            </section>
          </div>
        )}

        {/* PART 3: GUITAR FRETBOARD, CHORDS & INTERACTIVE THEORY */}
        {activeTab === 'guitar' && (
          <div className="space-y-4 min-w-0 max-w-full">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 bg-stone-900 p-1 rounded-xl border border-stone-800 w-full">
              <button
                type="button"
                onClick={() => setGuitarSubTab('fretboard')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  guitarSubTab === 'fretboard'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Guitar className="w-3.5 h-3.5" />
                Fretboard
              </button>
              <button
                type="button"
                onClick={() => setGuitarSubTab('chords')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  guitarSubTab === 'chords'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Chord Progressions
              </button>
              <button
                type="button"
                onClick={() => setGuitarSubTab('circle')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  guitarSubTab === 'circle'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Disc className="w-3.5 h-3.5" />
                Circle of Fifths
              </button>
              <button
                type="button"
                onClick={() => setGuitarSubTab('triads')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  guitarSubTab === 'triads'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Shapes className="w-3.5 h-3.5" />
                Triads &amp; Tones
              </button>
              <button
                type="button"
                onClick={() => setGuitarSubTab('scales')}
                className={`col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  guitarSubTab === 'scales'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Music2 className="w-3.5 h-3.5" />
                Major &amp; Pentatonic
              </button>
            </div>

            {guitarSubTab === 'fretboard' && (
              <section id="fretboard" className="min-w-0 max-w-full">
                <GuitarFretboard
                  activeNoteIndex={activeNoteIndex}
                  notes={currentSong.notes}
                  rootKey={rootKey}
                  progressions={chordProgressions}
                />
              </section>
            )}
            {guitarSubTab === 'chords' && (
              <section id="chords" className="min-w-0 max-w-full">
                <ChordProgressionViewer
                  progressions={chordProgressions}
                  rootKey={rootKey}
                  songTitle={currentSong.title}
                  songRaga={currentSong.raga}
                  songThaat={currentSong.thaat}
                  songNotes={currentSong.notes}
                  songTempo={currentSong.tempo}
                  timeSignature={currentSong.timeSignature}
                />
              </section>
            )}
            {guitarSubTab === 'circle' && (
              <section id="circle-of-fifths" className="min-w-0 max-w-full">
                <CircleOfFifthsPanel rootKey={rootKey} onSelectRootKey={setRootKey} />
              </section>
            )}
            {guitarSubTab === 'triads' && (
              <section id="triads-tones" className="min-w-0 max-w-full">
                <TriadsAndTonesPanel
                  initialRootKey={rootKey}
                  onSelectRootKey={setRootKey}
                />
              </section>
            )}
            {guitarSubTab === 'scales' && (
              <section id="guitar-scales" className="min-w-0 max-w-full">
                <GuitarScalesPanel
                  initialRootKey={rootKey}
                  onSelectRootKey={setRootKey}
                />
              </section>
            )}
          </div>
        )}

        {/* PART 4: RAGA VALIDATOR & OCTAVE PITCH CALCULATOR */}
        {activeTab === 'raga' && (
          <div className="space-y-4 min-w-0 max-w-full">
            <div className="grid grid-cols-2 gap-1.5 bg-stone-900 p-1 rounded-xl border border-stone-800 max-w-md">
              <button
                type="button"
                onClick={() => setRagaSubTab('validator')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  ragaSubTab === 'validator'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Raga Validator
              </button>
              <button
                type="button"
                onClick={() => setRagaSubTab('calculator')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  ragaSubTab === 'calculator'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                Pitch Calculator
              </button>
            </div>

            {ragaSubTab === 'validator' ? (
              <section id="raga" className="min-w-0 max-w-full">
                <RagaValidatorPanel
                  notes={currentSong.notes}
                  currentRagaId={currentSong.raga}
                  onTagRaga={handleTagRaga}
                  onUpdateNotes={handleUpdateNotes}
                  rootKey={rootKey}
                />
              </section>
            ) : (
              <section id="calculator" className="min-w-0 max-w-full">
                <OctavePitchCalculator rootKey={rootKey} />
              </section>
            )}
          </div>
        )}

        {/* PART 5: LIVE MIC TRANSCRIBER & JSON OUTPUT */}
        {activeTab === 'tools' && (
          <div className="space-y-4 min-w-0 max-w-full">
            <div className="grid grid-cols-2 gap-1.5 bg-stone-900 p-1 rounded-xl border border-stone-800 max-w-md">
              <button
                type="button"
                onClick={() => setToolsSubTab('live')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  toolsSubTab === 'live'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <Radio className="w-3.5 h-3.5" />
                Live Mic Feed
              </button>
              <button
                type="button"
                onClick={() => setToolsSubTab('json')}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  toolsSubTab === 'json'
                    ? 'bg-amber-500 text-stone-950'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <FileJson className="w-3.5 h-3.5" />
                JSON Output
              </button>
            </div>

            {toolsSubTab === 'live' ? (
              <section id="live" className="min-w-0 max-w-full">
                <LiveAudioTranscriber
                  rootKey={rootKey}
                  onNoteDetectedAndRecorded={handleLiveNoteRecorded}
                />
              </section>
            ) : (
              <section id="json" className="min-w-0 max-w-full">
                <JsonViewerPanel
                  notes={currentSong.notes}
                  rootKey={rootKey}
                  songTitle={currentSong.title}
                />
              </section>
            )}
          </div>
        )}
      </main>

      {/* Song Search Modal */}
      <SongSearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        onSelectSong={handleLoadSongFromSuite}
        currentSongId={currentSong.id}
      />

      {/* Footer */}
      <footer className="border-t border-stone-800 bg-stone-950 py-3.5 mt-4 text-left sm:text-center text-xs text-stone-500 font-mono w-full">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
          <span>
            Leen Noise to Notes · Classical Raga Aroha/Avaroha Validation
          </span>
          <span className="text-amber-400 font-bold">
            Multi-Sampled 7-Zone PCM · Sustain & Legato Engine
          </span>
        </div>
      </footer>

      {/* Fixed Bottom Navigation Menu */}
      <BottomNav activeTab={activeTab} onSelectTab={handleSelectBottomTab} />
    </div>
  );
}
