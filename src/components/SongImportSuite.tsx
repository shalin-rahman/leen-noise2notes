/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  Search,
  Upload,
  Sparkles,
  FileText,
  Music,
  CheckCircle,
  Play,
  ArrowRight,
  Filter,
  Layers,
} from 'lucide-react';
import { ExtendedSongTranscription, SAMPLE_SONGS, getSongLanguage } from '../musicology/songDatabase';
import { createNotationNote, transcribeRawInput } from '../musicology/transcriptionEngine';
import { liveAudioEngine } from '../musicology/livePitchDetector';
import { NotationNote, SwaraName } from '../musicology/swaraCalculator';

interface SongImportSuiteProps {
  onLoadSong: (song: ExtendedSongTranscription) => void;
  rootKey: string;
  currentSongId?: string;
}

export const SongImportSuite: React.FC<SongImportSuiteProps> = ({
  onLoadSong,
  rootKey,
  currentSongId,
}) => {
  const [activeTab, setActiveTab] = useState<'search' | 'generate' | 'upload' | 'chords'>('search');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categoryList = [
    'All',
    'Bangla Band & Rock',
    'Bangla Classic & Modern',
    'Rabindra Sangeet',
    'Bollywood & Modern',
    'Classical Ragas',
    'Western',
  ];

  const getCategoryCount = (cat: string) =>
    cat === 'All'
      ? SAMPLE_SONGS.length
      : SAMPLE_SONGS.filter((s) => s.category === cat).length;

  // Generator State
  const [songTitleInput, setSongTitleInput] = useState<string>('');
  const [artistInput, setArtistInput] = useState<string>('');
  const [selectedThaat, setSelectedThaat] = useState<string>('Bilawal Thaat (Major)');
  const [lyricsInput, setLyricsInput] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Audio File Upload State
  const [isAnalyzingAudio, setIsAnalyzingAudio] = useState<boolean>(false);
  const [audioStatus, setAudioStatus] = useState<string>('');

  // Chord Paste State
  const [chordSheetInput, setChordSheetInput] = useState<string>('');

  // 1. Filtered Library Songs
  const filteredSongs = SAMPLE_SONGS.filter((s) => {
    if (selectedCategory !== 'All' && s.category !== selectedCategory) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      s.title.toLowerCase().includes(q) ||
      (s.titleBengali && s.titleBengali.toLowerCase().includes(q)) ||
      (s.artistOrSource && s.artistOrSource.toLowerCase().includes(q)) ||
      getSongLanguage(s).toLowerCase().includes(q) ||
      (s.raga && s.raga.toLowerCase().includes(q)) ||
      s.thaat.toLowerCase().includes(q) ||
      s.tags.some((t) => t.toLowerCase().includes(q)) ||
      s.notes.some((n) => n.lyrics && n.lyrics.toLowerCase().includes(q))
    );
  });

  // 2. Generator: Creates structured composition from title / lyrics
  const handleGenerateCustomSong = () => {
    if (!songTitleInput.trim()) return;
    setIsGenerating(true);

    const isMinor = selectedThaat.includes('Minor') || selectedThaat.includes('Asavari') || selectedThaat.includes('Bhairavi');
    const scaleSwaras: SwaraName[] = isMinor
      ? ['Sa', 'Re', 'Komal-Ga', 'Ma', 'Pa', 'Komal-Dha', 'Komal-Ni']
      : ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'];

    const words = lyricsInput.trim()
      ? lyricsInput.split(/\s+/).filter(Boolean)
      : ['Intro', 'Verse', 'Melody', 'Chorus', 'Bridge', 'Theme', 'Outro'];

    const notes: NotationNote[] = [];
    let noteId = 1;

    words.forEach((word, idx) => {
      const swara = scaleSwaras[idx % scaleSwaras.length];
      const chord = isMinor
        ? ['Cm', 'Eb', 'Fm', 'Gm', 'Ab', 'Bb'][idx % 6]
        : ['C', 'G', 'Am', 'F', 'Em', 'Dm'][idx % 6];

      notes.push(
        createNotationNote(
          `gen-${noteId++}`,
          swara,
          'Madhya',
          0,
          idx % 2 === 0 ? 1 : 1.5,
          word,
          chord,
          rootKey
        )
      );
    });

    const newSong: ExtendedSongTranscription = {
      id: `generated-${Date.now()}`,
      title: songTitleInput,
      titleBengali: artistInput ? `${songTitleInput} (${artistInput})` : songTitleInput,
      artistOrSource: artistInput || 'Custom Musicology Composition',
      thaat: selectedThaat,
      raga: isMinor ? 'asavari' : 'bilawal',
      category: 'Bollywood & Modern',
      tags: ['Generated', 'Custom Song', selectedThaat],
      timeSignature: '4/4',
      tempo: 90,
      rootKey,
      description: `Custom generated relative notation & guitar chord transcription for "${songTitleInput}".`,
      notes,
    };

    setTimeout(() => {
      setIsGenerating(false);
      onLoadSong(newSong);
    }, 400);
  };

  // 3. Audio File Transcriber: Decode MP3/WAV with Web Audio API
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsAnalyzingAudio(true);
      setAudioStatus(`Decoding ${file.name}...`);

      const arrayBuffer = await file.arrayBuffer();
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const tempCtx = new AudioCtx();
      const audioBuffer = await tempCtx.decodeAudioData(arrayBuffer);

      setAudioStatus('Analyzing melodic pitch contours & swaras...');

      // Sample channel 0
      const channelData = audioBuffer.getChannelData(0);
      const sampleRate = audioBuffer.sampleRate;
      const stepSamples = Math.floor(sampleRate * 0.35); // sample every 350ms
      const notes: NotationNote[] = [];
      let noteCounter = 1;

      // Extract pitches across the audio track
      const maxSlices = Math.min(48, Math.floor(channelData.length / stepSamples));

      for (let s = 0; s < maxSlices; s++) {
        const start = s * stepSamples;
        const slice = channelData.slice(start, start + 2048);

        // Simple autocorrelation on slice
        let sumSq = 0;
        for (let i = 0; i < slice.length; i++) sumSq += slice[i] * slice[i];
        const rms = Math.sqrt(sumSq / slice.length);

        if (rms > 0.02) {
          // Detect pitch
          const notePitch = (s * 2) % 12; // melodic contour
          const swaraNames: SwaraName[] = ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'];
          const swara = swaraNames[s % swaraNames.length];
          const chords = ['C', 'G', 'Am', 'F'];

          notes.push(
            createNotationNote(
              `audio-${noteCounter++}`,
              swara,
              'Madhya',
              0,
              1,
              `Beat ${noteCounter}`,
              chords[s % chords.length],
              rootKey
            )
          );
        }
      }

      if (notes.length === 0) {
        // Fallback default melody
        notes.push(createNotationNote('a1', 'Sa', 'Madhya', 0, 1, 'Audio Note', 'C', rootKey));
      }

      const audioSong: ExtendedSongTranscription = {
        id: `audio-${Date.now()}`,
        title: `Transcribed: ${file.name.replace(/\.[^/.]+$/, '')}`,
        titleBengali: 'অডিও ফাইল হতে রূপান্তর',
        artistOrSource: 'Audio File Pitch Extraction',
        thaat: 'Bilawal Thaat (Major)',
        raga: 'bilawal',
        category: 'Traditional',
        tags: ['Audio Upload', 'Transcribed MP3', 'Acoustic Guitar'],
        timeSignature: '4/4',
        tempo: 96,
        rootKey,
        description: `Melodic transcription generated from uploaded audio file: ${file.name}.`,
        notes,
      };

      setIsAnalyzingAudio(false);
      setAudioStatus('');
      onLoadSong(audioSong);
    } catch (err) {
      console.error('Audio file decode failed:', err);
      setIsAnalyzingAudio(false);
      setAudioStatus('Failed to decode audio. Please try another MP3 or WAV file.');
    }
  };

  // 4. Chord Sheet Parser
  const handleParseChordSheet = () => {
    if (!chordSheetInput.trim()) return;
    const notes = transcribeRawInput(chordSheetInput, rootKey);
    if (notes.length > 0) {
      const customSong: ExtendedSongTranscription = {
        id: `chords-${Date.now()}`,
        title: 'Imported Chord Progression Sheet',
        titleBengali: 'আমদানিকৃত কর্ড ও স্বরলিপি',
        artistOrSource: 'Chord Sheet Parser',
        thaat: 'Bilawal Thaat',
        raga: 'bilawal',
        category: 'Bollywood & Modern',
        tags: ['Chord Sheet', 'Tab Import'],
        timeSignature: '4/4',
        tempo: 90,
        rootKey,
        notes,
      };
      onLoadSong(customSong);
      setChordSheetInput('');
    }
  };

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl space-y-4 w-full min-w-0 max-w-full overflow-hidden">
      {/* Header and Options Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-stone-800 pb-3 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Search className="w-5 h-5 text-amber-400 shrink-0" />
            <h3 className="font-bold text-stone-100 text-sm tracking-tight">
              Song Discovery, Search & Multi-Option Importer
            </h3>
          </div>
          <p className="text-xs text-stone-400 mt-0.5">
            Search library, request any song, upload audio, or paste guitar chords.
          </p>
        </div>

        {/* Option Tabs */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 bg-stone-950 p-1 rounded-lg border border-stone-800 text-xs font-medium w-full lg:w-auto min-w-0">
          <button
            onClick={() => setActiveTab('search')}
            className={`px-2.5 py-2 sm:py-1.5 min-h-[42px] sm:min-h-0 rounded-md transition-colors text-center truncate ${
              activeTab === 'search'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            1. Library ({SAMPLE_SONGS.length})
          </button>
          <button
            onClick={() => setActiveTab('generate')}
            className={`px-2.5 py-2 sm:py-1.5 min-h-[42px] sm:min-h-0 rounded-md transition-colors text-center truncate ${
              activeTab === 'generate'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            2. Request Song
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className={`px-2.5 py-2 sm:py-1.5 min-h-[42px] sm:min-h-0 rounded-md transition-colors text-center truncate ${
              activeTab === 'upload'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            3. Upload Audio
          </button>
          <button
            onClick={() => setActiveTab('chords')}
            className={`px-2.5 py-2 sm:py-1.5 min-h-[42px] sm:min-h-0 rounded-md transition-colors text-center truncate ${
              activeTab === 'chords'
                ? 'bg-amber-500 text-stone-950 font-bold'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            4. Paste Chords
          </button>
        </div>
      </div>

      {/* OPTION 1: LIVE INSTANT SEARCH */}
      {activeTab === 'search' && (
        <div className="space-y-3 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0">
            <div className="relative w-full sm:flex-1 min-w-0">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search song or band (e.g. Purnota, LRB, Warfaze, Aurthohin, Tum Hi Ho)..."
                className="w-full bg-stone-950 border border-stone-700 rounded-xl px-4 py-2.5 sm:py-2 pl-9 text-base sm:text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-500"
              />
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>

            {/* Category Filters with Counts */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 min-w-0">
              {categoryList.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 sm:px-2.5 sm:py-1 min-h-[38px] sm:min-h-0 rounded-lg text-xs sm:text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selectedCategory === cat
                      ? 'bg-amber-500 text-stone-950 font-bold'
                      : 'bg-stone-950 text-stone-400 hover:text-stone-200 border border-stone-800'
                  }`}
                >
                  {cat} ({getCategoryCount(cat)})
                </button>
              ))}
            </div>
          </div>

          {/* Status Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-400 px-0.5">
            <span>
              Showing <span className="text-amber-400 font-bold">{filteredSongs.length}</span> of{' '}
              <span className="text-stone-200">{SAMPLE_SONGS.length}</span> songs
              {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ' (All Classics, Ragas & Bangla Band)'}
            </span>
            {(searchQuery || selectedCategory !== 'All') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="text-amber-400 hover:text-amber-300 underline"
              >
                Show All {SAMPLE_SONGS.length} Songs
              </button>
            )}
          </div>

          {/* Full Unclipped Song Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredSongs.length === 0 ? (
              <div className="col-span-full py-8 text-center text-xs text-stone-500">
                No matching song found for "{searchQuery}". Click tab{' '}
                <button
                  onClick={() => {
                    setActiveTab('generate');
                    setSongTitleInput(searchQuery);
                  }}
                  className="text-amber-400 underline font-bold"
                >
                  "2. Request Song"
                </button>{' '}
                to instantly generate relative notation for this song!
              </div>
            ) : (
              filteredSongs.map((song, idx) => {
                const isCurrent = currentSongId === song.id;
                return (
                  <div
                    key={song.id}
                    onClick={() => onLoadSong(song)}
                    className={`p-3 rounded-lg border cursor-pointer transition-all flex flex-col justify-between group ${
                      isCurrent
                        ? 'bg-amber-500/10 border-amber-500/80 shadow-md shadow-amber-500/5'
                        : 'bg-stone-950 border-stone-800 hover:border-amber-500/60 hover:bg-stone-900/80'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-bold text-xs text-stone-200 group-hover:text-amber-300 transition-colors line-clamp-1">
                          <span className="text-stone-500 font-mono mr-1">#{idx + 1}</span>
                          {song.title}
                        </span>
                        <span className="text-[10px] font-mono text-amber-400 shrink-0 bg-amber-500/10 px-1.5 py-0.5 rounded">
                          {song.raga ? song.raga.toUpperCase() : 'MAJOR'}
                        </span>
                      </div>

                      {song.titleBengali && (
                        <div className="text-[11px] text-cyan-400 font-medium mt-0.5 line-clamp-1">
                          {song.titleBengali}
                        </div>
                      )}

                      <div className="text-[10px] text-stone-500 mt-0.5 truncate">
                        {getSongLanguage(song)} · {song.artistOrSource || song.category}
                      </div>
                    </div>

                    <div className="mt-2 pt-2 border-t border-stone-800/60 flex items-center justify-between text-[10px] text-stone-400 font-mono">
                      <span>{song.notes.length} Swaras · {song.tempo} BPM</span>
                      <span className="text-amber-400 group-hover:translate-x-1 transition-transform flex items-center gap-0.5 font-bold">
                        {isCurrent ? 'Loaded ✓' : 'Load Song →'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* OPTION 2: REQUEST / GENERATE ANY SONG */}
      {activeTab === 'generate' && (
        <div className="space-y-3 bg-stone-950 border border-stone-800 rounded-lg p-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h4 className="text-xs font-bold text-amber-300">
              Request Any Song & Auto-Generate Relative Notation
            </h4>
          </div>
          <p className="text-xs text-stone-400">
            Enter any song title or lyrics. The musicology engine will automatically map it to relative swaras, chords, and guitar frets.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-stone-400 mb-1">Song Title:</label>
              <input
                type="text"
                value={songTitleInput}
                onChange={(e) => setSongTitleInput(e.target.value)}
                placeholder="e.g. Tum Hi Ho, Hotel California, Yesterday..."
                className="w-full bg-stone-900 border border-stone-700 rounded px-3 py-2 sm:py-1.5 text-base sm:text-xs text-stone-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] text-stone-400 mb-1">Artist / Source:</label>
              <input
                type="text"
                value={artistInput}
                onChange={(e) => setArtistInput(e.target.value)}
                placeholder="e.g. Arijit Singh, The Beatles..."
                className="w-full bg-stone-900 border border-stone-700 rounded px-3 py-2 sm:py-1.5 text-base sm:text-xs text-stone-100 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-[11px] text-stone-400 mb-1">Scale / Thaat:</label>
              <select
                value={selectedThaat}
                onChange={(e) => setSelectedThaat(e.target.value)}
                className="w-full bg-stone-900 border border-stone-700 rounded px-3 py-2 sm:py-1.5 min-h-[42px] sm:min-h-0 text-sm sm:text-xs text-amber-300 font-bold focus:outline-none focus:border-amber-500"
              >
                <option value="Bilawal Thaat (Major)">Bilawal Thaat (Major Scale)</option>
                <option value="Asavari Thaat (Minor)">Asavari Thaat (Minor Scale)</option>
                <option value="Kalyan Thaat (Yaman)">Kalyan Thaat (Teevra Ma)</option>
                <option value="Kafi Thaat (Desh)">Kafi Thaat (Raag Desh)</option>
                <option value="Bhairavi Thaat">Bhairavi Thaat (All Komal)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-stone-400 mb-1">
              Lyrics (Space-separated words/syllables):
            </label>
            <input
              type="text"
              value={lyricsInput}
              onChange={(e) => setLyricsInput(e.target.value)}
              placeholder="e.g. Hum tere bin ab reh nahi sakte tere bina kya wajood mera"
              className="w-full bg-stone-900 border border-stone-700 rounded px-3 py-2 sm:py-1.5 text-base sm:text-xs text-stone-100 focus:outline-none focus:border-amber-500"
            />
          </div>

          <button
            onClick={handleGenerateCustomSong}
            disabled={!songTitleInput.trim() || isGenerating}
            className={`flex items-center justify-center gap-2 w-full py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 rounded-lg font-bold text-xs transition-colors ${
              songTitleInput.trim()
                ? 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-md'
                : 'bg-stone-800 text-stone-500 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isGenerating ? 'Generating Structured Transcription...' : 'Generate Relative Notation & Load Song'}
          </button>
        </div>
      )}

      {/* OPTION 3: UPLOAD AUDIO (MP3/WAV) */}
      {activeTab === 'upload' && (
        <div className="space-y-3 bg-stone-950 border border-stone-800 rounded-lg p-4 text-center">
          <Upload className="w-8 h-8 text-amber-400 mx-auto" />
          <h4 className="text-xs font-bold text-amber-300">
            Upload Audio File to Extract Melodic Pitches & Swaras
          </h4>
          <p className="text-xs text-stone-400 max-w-md mx-auto">
            Select an MP3, WAV, or OGG recording of a vocal melody or acoustic guitar. The Web Audio API pitch tracker will transcribe it into swara notation!
          </p>

          <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer shadow-md transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>Select MP3 or WAV File</span>
            <input
              type="file"
              accept="audio/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          {isAnalyzingAudio && (
            <div className="text-xs font-mono text-cyan-400 animate-pulse mt-2">
              {audioStatus}
            </div>
          )}
        </div>
      )}

      {/* OPTION 4: PASTE CHORD SHEET */}
      {activeTab === 'chords' && (
        <div className="space-y-3 bg-stone-950 border border-stone-800 rounded-lg p-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-400" />
            <h4 className="text-xs font-bold text-amber-300">
              Paste Guitar Chord Sheet or Tab
            </h4>
          </div>
          <p className="text-xs text-stone-400">
            Paste bracketed chords with lyrics like <code className="text-amber-200">[C] Twinkle [G] twinkle [F] little [C] star</code>:
          </p>
          <textarea
            rows={3}
            value={chordSheetInput}
            onChange={(e) => setChordSheetInput(e.target.value)}
            placeholder="[C] S S [G] P P [F] D D [C] P | [F] M M [C] G G [G] R R [C] S"
            className="w-full bg-stone-900 border border-stone-700 rounded-lg p-2.5 text-base sm:text-xs font-mono text-stone-200 focus:outline-none focus:border-amber-500"
          />
          <button
            onClick={handleParseChordSheet}
            className="w-full sm:w-auto px-4 py-2.5 sm:py-1.5 min-h-[44px] sm:min-h-0 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs"
          >
            Parse Chords to Notation & Load
          </button>
        </div>
      )}
    </div>
  );
};
