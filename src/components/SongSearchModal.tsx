/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { Search, X, Music, Play, Tag, Sparkles, BookOpen, Plus } from 'lucide-react';
import { ExtendedSongTranscription, SAMPLE_SONGS, getSongLanguage } from '../musicology/songDatabase';
import { createNotationNote } from '../musicology/transcriptionEngine';
import { SwaraName } from '../musicology/swaraCalculator';

interface SongSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectSong: (song: ExtendedSongTranscription) => void;
  currentSongId: string;
}

export const SongSearchModal: React.FC<SongSearchModalProps> = ({
  isOpen,
  onClose,
  onSelectSong,
  currentSongId,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = [
    'All',
    'Bangla Band & Rock',
    'Bangla Classic & Modern',
    'Rabindra Sangeet',
    'Bollywood & Modern',
    'Classical Ragas',
    'Western',
  ];

  const filteredSongs = useMemo(() => {
    return SAMPLE_SONGS.filter((song) => {
      if (selectedCategory !== 'All' && song.category !== selectedCategory) {
        return false;
      }

      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase().trim();
      const inTitle = song.title.toLowerCase().includes(q);
      const inBengali = song.titleBengali ? song.titleBengali.toLowerCase().includes(q) : false;
      const inArtist = song.artistOrSource ? song.artistOrSource.toLowerCase().includes(q) : false;
      const inLang = getSongLanguage(song).toLowerCase().includes(q);
      const inRaga = song.raga ? song.raga.toLowerCase().includes(q) : false;
      const inThaat = song.thaat.toLowerCase().includes(q);
      const inTags = song.tags.some((t) => t.toLowerCase().includes(q));
      const inLyrics = song.notes.some((n) => n.lyrics && n.lyrics.toLowerCase().includes(q));

      return inTitle || inBengali || inArtist || inLang || inRaga || inThaat || inTags || inLyrics;
    });
  }, [searchQuery, selectedCategory]);

  const handleInstantGenerateFromQuery = () => {
    if (!searchQuery.trim()) return;

    const scaleSwaras: SwaraName[] = ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'];
    const notes = [
      createNotationNote('gen-1', 'Sa', 'Madhya', 0, 1, searchQuery.slice(0, 10), 'C', 'C'),
      createNotationNote('gen-2', 'Re', 'Madhya', 0, 1, 'Melody', 'G', 'C'),
      createNotationNote('gen-3', 'Ga', 'Madhya', 0, 1.5, 'Sargam', 'C', 'C'),
      createNotationNote('gen-4', 'Ma', 'Madhya', 0, 0.5, 'Note', 'F', 'C'),
      createNotationNote('gen-5', 'Pa', 'Madhya', 0, 2, 'Chord', 'G', 'C'),
    ];

    const generated: ExtendedSongTranscription = {
      id: `gen-${Date.now()}`,
      title: searchQuery,
      titleBengali: searchQuery,
      artistOrSource: 'Instant Musicologist Generator',
      thaat: 'Bilawal Thaat (Major)',
      raga: 'bilawal',
      category: 'Bollywood & Modern',
      tags: ['Custom', 'Requested Song'],
      timeSignature: '4/4',
      tempo: 90,
      rootKey: 'C',
      description: `Instant generated relative notation and chords for ${searchQuery}.`,
      notes,
    };

    onSelectSong(generated);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-stone-950/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-stone-900 border border-stone-800 rounded-t-2xl sm:rounded-2xl w-full max-w-2xl max-h-[92vh] sm:max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Search Header */}
        <div className="p-3.5 sm:p-4 border-b border-stone-800 bg-stone-950">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <Search className="w-5 h-5 text-amber-400 shrink-0" />
              <h3 className="font-bold text-stone-100 text-sm sm:text-base font-serif truncate">
                Search Song Library & Raga Repertoire
              </h3>
            </div>
            <button
              onClick={onClose}
              aria-label="Close song search modal"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800 transition-colors shrink-0"
            >
              <X className="w-5 h-5 sm:w-4 sm:h-4" />
            </button>
          </div>

          {/* Search Input Box */}
          <div className="relative">
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search song or band (e.g. Purnota, Warfaze, LRB, Aurthohin, Pilu)..."
              className="w-full bg-stone-900 border border-stone-700 rounded-xl px-4 py-3 sm:py-2.5 pl-10 pr-14 text-base sm:text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-500"
            />
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] px-2 text-stone-400 hover:text-stone-200 text-xs font-medium"
              >
                Clear
              </button>
            )}
          </div>

          {/* Category Filter Chips */}
          <div className="flex items-center justify-between gap-2 mt-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 min-w-0 flex-1">
              {categories.map((cat) => {
                const count =
                  cat === 'All'
                    ? SAMPLE_SONGS.length
                    : SAMPLE_SONGS.filter((s) => s.category === cat).length;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3 py-1.5 sm:px-2.5 sm:py-1 min-h-[38px] sm:min-h-0 rounded-lg text-xs sm:text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      selectedCategory === cat
                        ? 'bg-amber-500 text-stone-950 font-bold'
                        : 'bg-stone-900 text-stone-400 hover:text-stone-200 border border-stone-800'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] text-stone-400 font-mono shrink-0 tabular-nums">
              {filteredSongs.length}/{SAMPLE_SONGS.length}
            </span>
          </div>
        </div>

        {/* Songs List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredSongs.length === 0 ? (
            <div className="py-8 text-center text-stone-400 text-xs space-y-3">
              <p>
                No matching song found for <span className="text-amber-300 font-bold">"{searchQuery}"</span> in the local database.
              </p>
              <div className="bg-stone-950 border border-stone-800 rounded-xl p-4 max-w-md mx-auto space-y-2">
                <span className="text-stone-300 font-medium block">
                  Would you like to auto-generate notation for "{searchQuery}"?
                </span>
                <button
                  onClick={handleInstantGenerateFromQuery}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs inline-flex items-center gap-1.5 shadow-md"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Notation & Load Song</span>
                </button>
              </div>
            </div>
          ) : (
            filteredSongs.map((song) => {
              const isSelected = song.id === currentSongId;
              return (
                <div
                  key={song.id}
                  onClick={() => {
                    onSelectSong(song);
                    onClose();
                  }}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all flex flex-col justify-between group ${
                    isSelected
                      ? 'bg-amber-500/15 border-amber-500/80 shadow-md shadow-amber-500/5'
                      : 'bg-stone-950/70 border-stone-800/80 hover:border-stone-700 hover:bg-stone-950'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-stone-100 text-sm group-hover:text-amber-300 transition-colors">
                          {song.title}
                        </h4>
                        {isSelected && (
                          <span className="text-[10px] font-mono font-bold bg-amber-500 text-stone-950 px-2 py-0.5 rounded">
                            Loaded
                          </span>
                        )}
                      </div>

                      {song.titleBengali && (
                        <div className="text-xs text-cyan-300 font-medium mt-0.5">
                          {song.titleBengali}
                        </div>
                      )}

                      <div className="text-[11px] text-stone-400 mt-0.5">
                        {getSongLanguage(song)} · {song.artistOrSource || song.category}
                      </div>

                      <p className="text-xs text-stone-400 mt-1 line-clamp-2">
                        {song.description}
                      </p>
                    </div>

                    <div className="text-right flex flex-col items-end shrink-0">
                      <span className="text-[11px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                        {song.thaat}
                      </span>
                      <span className="text-[10px] text-stone-500 font-mono mt-1">
                        {song.notes.length} Swaras · {song.tempo} BPM
                      </span>
                    </div>
                  </div>

                  {/* Tags & Action Footer */}
                  <div className="mt-3 pt-2.5 border-t border-stone-800/60 flex items-center justify-between text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {song.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="text-[10px] bg-stone-900 border border-stone-800 text-stone-400 px-2 py-0.5 rounded"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <button className="text-amber-400 hover:text-amber-300 font-bold text-xs flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      <span>Load Song</span>
                      <span>→</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
