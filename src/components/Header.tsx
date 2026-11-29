/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Search, Play, Square } from 'lucide-react';
import { SAMPLE_SONGS } from '../musicology/songDatabase';

interface HeaderProps {
  rootKey: string;
  onOpenSearchModal: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  currentSongTitle: string;
}

export const Header: React.FC<HeaderProps> = ({
  rootKey,
  onOpenSearchModal,
  isPlaying,
  onTogglePlay,
  currentSongTitle,
}) => {
  return (
    <header className="border-b border-stone-800 bg-stone-950/95 backdrop-blur-md sticky top-0 z-30 w-full max-w-full">
      <div className="max-w-7xl mx-auto px-3 py-2 sm:px-6 sm:py-2.5 flex items-center justify-between gap-2.5 w-full min-w-0">
        {/* Brand / Logo */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-9 h-9 shrink-0 rounded-xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center text-stone-950 font-black shadow-lg shadow-amber-500/20">
            <span className="text-lg font-serif leading-none">সা</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-sm sm:text-lg font-black tracking-tight text-stone-100 font-serif truncate">
                Leen Noise to Notes
              </h1>
              <span className="hidden md:inline text-[11px] font-mono text-amber-400 whitespace-nowrap shrink-0">
                · Multi-Sampled Guitar Studio
              </span>
            </div>
            <div className="text-[11px] text-stone-400 font-mono truncate">
              <span className="sm:hidden">Root {rootKey} · Sa=0</span>
              <span className="hidden sm:inline">
                Root {rootKey} (Sa=0) · Taar +12 / Mandra -12
              </span>
            </div>
          </div>
        </div>

        {/* Quick Play & Search Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            title={currentSongTitle}
            aria-label={isPlaying ? 'Stop playback' : `Play ${currentSongTitle}`}
            className={`flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs transition-colors min-h-[40px] sm:min-h-[36px] min-w-[40px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${
              isPlaying
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50'
                : 'bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-800'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current shrink-0 text-amber-400" />
                <span className="sm:hidden">Play</span>
                <span className="hidden sm:inline truncate max-w-[160px]">{currentSongTitle}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSearchModal}
            aria-label={`Search songs (${SAMPLE_SONGS.length})`}
            className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition-colors shadow-sm shrink-0 min-h-[40px] sm:min-h-[36px] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden tabular-nums">{SAMPLE_SONGS.length}</span>
            <span className="hidden sm:inline tabular-nums">Search ({SAMPLE_SONGS.length})</span>
          </button>
        </div>
      </div>
    </header>
  );
};
