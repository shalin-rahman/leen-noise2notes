/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  ExtendedSongTranscription,
  SongLanguage,
  getSongLanguage,
  sortSongsByLanguageAndArtist,
} from '../musicology/songDatabase';

interface SearchableSongDropdownProps {
  songs: ExtendedSongTranscription[];
  currentSong: ExtendedSongTranscription;
  onSelectSong: (songId: string) => void;
}

const LANGUAGE_FILTERS: Array<{ id: 'All' | SongLanguage; label: string }> = [
  { id: 'All', label: 'All' },
  { id: 'Bengali', label: 'Bengali' },
  { id: 'English', label: 'English' },
  { id: 'Hindi', label: 'Hindi' },
  { id: 'Hindustani Classical', label: 'Classical' },
];

export const SearchableSongDropdown: React.FC<SearchableSongDropdownProps> = ({
  songs,
  currentSong,
  onSelectSong,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [query, setQuery] = useState<string>('');
  const [languageFilter, setLanguageFilter] = useState<'All' | SongLanguage>('All');
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const sortedSongs = useMemo(() => sortSongsByLanguageAndArtist(songs), [songs]);

  const filteredSongs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedSongs.filter((song) => {
      const lang = getSongLanguage(song);
      if (languageFilter !== 'All' && lang !== languageFilter) {
        return false;
      }
      if (!q) return true;
      return (
        song.title.toLowerCase().includes(q) ||
        (song.titleBengali && song.titleBengali.toLowerCase().includes(q)) ||
        (song.artistOrSource && song.artistOrSource.toLowerCase().includes(q)) ||
        lang.toLowerCase().includes(q) ||
        song.category.toLowerCase().includes(q) ||
        song.thaat.toLowerCase().includes(q) ||
        (song.raga && song.raga.toLowerCase().includes(q)) ||
        song.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [sortedSongs, query, languageFilter]);

  const groupedSongs = useMemo(() => {
    const groups: Array<{ language: SongLanguage; items: ExtendedSongTranscription[] }> = [];
    for (const song of filteredSongs) {
      const lang = getSongLanguage(song);
      const last = groups[groups.length - 1];
      if (!last || last.language !== lang) {
        groups.push({ language: lang, items: [song] });
      } else {
        last.items.push(song);
      }
    }
    return groups;
  }, [filteredSongs]);

  // Flat index lookup for keyboard navigation
  const flatIndexById = useMemo(() => {
    const map = new Map<string, number>();
    filteredSongs.forEach((s, i) => map.set(s.id, i));
    return map;
  }, [filteredSongs]);

  // Focus search input when opening & reset highlight to current song
  useEffect(() => {
    if (!isOpen) return;
    const currentIdx = filteredSongs.findIndex((s) => s.id === currentSong.id);
    setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
    const raf = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  // Keep highlighted index valid when search query / filter changes
  useEffect(() => {
    if (!isOpen) return;
    if (filteredSongs.length === 0) {
      setHighlightedIndex(-1);
    } else if (highlightedIndex < 0 || highlightedIndex >= filteredSongs.length) {
      setHighlightedIndex(0);
    }
  }, [filteredSongs.length, isOpen]);

  // Scroll highlighted option into view
  useEffect(() => {
    if (!isOpen || highlightedIndex < 0) return;
    optionRefs.current[highlightedIndex]?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIndex, isOpen]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleMouseDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [isOpen]);

  const handleSelect = (songId: string) => {
    onSelectSong(songId);
    setIsOpen(false);
    setQuery('');
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredSongs.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % filteredSongs.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredSongs.length > 0) {
        setHighlightedIndex((prev) => (prev - 1 + filteredSongs.length) % filteredSongs.length);
      }
    } else if (e.key === 'Enter') {
      if (highlightedIndex >= 0 && filteredSongs[highlightedIndex]) {
        e.preventDefault();
        handleSelect(filteredSongs[highlightedIndex].id);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      onKeyDown={handleKeyDown}
      className="relative w-full sm:w-[250px] min-w-0"
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Select song"
        className={`w-full min-h-[44px] sm:min-h-[36px] flex items-center justify-between gap-2 bg-stone-950 border text-stone-200 text-sm sm:text-xs rounded-lg px-3 py-2 sm:py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
          isOpen ? 'border-amber-500' : 'border-stone-700 hover:border-stone-500'
        }`}
      >
        <span className="truncate whitespace-nowrap text-left min-w-0">{currentSong.title}</span>
        <ChevronDown
          className={`w-4 h-4 sm:w-3.5 sm:h-3.5 text-stone-400 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-amber-400' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Song selection list"
          className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-full sm:w-[390px] z-50 bg-stone-950 border border-stone-700 rounded-xl shadow-2xl overflow-hidden flex flex-col"
        >
          {/* Sticky Search Input & Language Filters */}
          <div className="p-2.5 border-b border-stone-800 bg-stone-900/90 space-y-2">
            <div className="relative">
              <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightedIndex(0);
                }}
                placeholder="Search title, artist, or language..."
                aria-label="Search songs in dropdown"
                className="w-full bg-stone-950 border border-stone-700 rounded-lg pl-8 pr-9 py-2 sm:py-1.5 text-base sm:text-xs text-stone-100 placeholder-stone-500 focus:outline-none focus:border-amber-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="absolute right-1 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-200 min-w-[36px] min-h-[36px] flex items-center justify-center"
                >
                  <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-1 overflow-x-auto no-scrollbar">
              {LANGUAGE_FILTERS.map((lang) => {
                const isActive = languageFilter === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => {
                      setLanguageFilter(lang.id);
                      setHighlightedIndex(0);
                      searchInputRef.current?.focus();
                    }}
                    className={`px-2.5 py-1.5 sm:px-2 sm:py-1 min-h-[36px] sm:min-h-0 rounded-md text-xs sm:text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      isActive
                        ? 'bg-amber-500 text-stone-950 font-bold'
                        : 'bg-stone-950 text-stone-400 hover:text-stone-200 border border-stone-800'
                    }`}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Grouped List */}
          <div className="max-h-[55vh] sm:max-h-[340px] overflow-y-auto divide-y divide-stone-900">
            {filteredSongs.length === 0 ? (
              <div className="py-6 px-4 text-center text-xs text-stone-400">
                No songs match <span className="text-amber-300 font-medium">"{query}"</span>
              </div>
            ) : (
              groupedSongs.map((group) => (
                <div key={group.language}>
                  <div className="sticky top-0 z-10 bg-stone-900/95 backdrop-blur-sm px-3 py-1.5 border-b border-stone-800/80 flex items-center justify-between text-[11px] font-medium text-amber-400">
                    <span>{group.language}</span>
                    <span className="text-stone-500 tabular-nums">{group.items.length}</span>
                  </div>

                  <div className="py-1">
                    {group.items.map((song) => {
                      const flatIdx = flatIndexById.get(song.id) ?? -1;
                      const isSelected = song.id === currentSong.id;
                      const isHighlighted = flatIdx === highlightedIndex;

                      return (
                        <button
                          key={song.id}
                          ref={(el) => {
                            if (flatIdx >= 0) optionRefs.current[flatIdx] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => {
                            if (flatIdx >= 0) setHighlightedIndex(flatIdx);
                          }}
                          onClick={() => handleSelect(song.id)}
                          className={`w-full min-h-[48px] text-left px-3 py-2.5 sm:py-2 flex items-center justify-between gap-2 transition-colors ${
                            isSelected
                              ? 'bg-amber-500/15 text-amber-200'
                              : isHighlighted
                              ? 'bg-stone-800/90 text-stone-100'
                              : 'text-stone-200 hover:bg-stone-900'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-sm sm:text-xs font-medium truncate">{song.title}</div>
                            <div className="text-xs sm:text-[11px] text-stone-400 truncate mt-0.5">
                              {song.artistOrSource || 'Musicology Engine'}
                              <span className="mx-1.5 text-stone-600" aria-hidden="true">
                                ·
                              </span>
                              <span>{song.category}</span>
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
