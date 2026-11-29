/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { GitFork, Layers } from 'lucide-react';
import {
  IntervalPlayMode,
  PLAYBACK_INTERVALS,
  audioSynth,
} from '../musicology/audioPlayer';
import {
  BENGALI_SWARA_MAP,
  pitchToMidiAndNoteName,
  pitchToSwara,
} from '../musicology/swaraCalculator';

interface LiveIntervalSelectorProps {
  rootKey: string;
  currentPitch?: number | null;
  compact?: boolean;
}

const QUICK_INTERVAL_VALUES = [-12, 0, 3, 4, 5, 7, 9, 12];

export const LiveIntervalSelector: React.FC<LiveIntervalSelectorProps> = ({
  rootKey,
  currentPitch,
  compact = false,
}) => {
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

  const activeOption =
    PLAYBACK_INTERVALS.find((o) => o.semitones === intervalSemitones) ||
    PLAYBACK_INTERVALS.find((o) => o.semitones === 0)!;

  const targetPitch =
    currentPitch !== null && currentPitch !== undefined
      ? currentPitch + intervalSemitones
      : null;

  const targetInfo =
    targetPitch !== null
      ? (() => {
          const { noteName } = pitchToMidiAndNoteName(targetPitch, rootKey);
          const { swara } = pitchToSwara(targetPitch);
          const bengali = BENGALI_SWARA_MAP[swara]?.symbol || swara;
          return { noteName, bengali };
        })()
      : null;

  const quickOptions = PLAYBACK_INTERVALS.filter((o) =>
    QUICK_INTERVAL_VALUES.includes(o.semitones)
  );

  return (
    <div
      className={`bg-stone-950/90 border border-stone-800 rounded-xl px-3 py-2 flex flex-col gap-2 min-w-0 ${
        compact ? '' : 'shadow-inner'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-stone-300 shrink-0">
            <GitFork className="w-3.5 h-3.5 text-violet-400" />
            <span className="font-bold uppercase tracking-wider text-stone-400">
              Live Interval:
            </span>
          </div>

          <span
            className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded border ${
              intervalSemitones === 0
                ? 'bg-stone-900 border-stone-700 text-stone-300'
                : 'bg-violet-950/80 border-violet-500/60 text-violet-200'
            }`}
          >
            {activeOption.label}
          </span>

          {targetInfo && intervalSemitones !== 0 && (
            <span className="text-[11px] font-mono text-stone-400 flex items-center gap-1">
              <span>→</span>
              <span className="text-rose-300 font-bold">{targetInfo.bengali}</span>
              <span className="text-stone-600">·</span>
              <span className="text-emerald-400 font-bold">{targetInfo.noteName}</span>
            </span>
          )}
        </div>

        {/* Mode Toggle: Harmony Dyad vs Live Pitch Shift + Full Chromatic Dropdown */}
        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
          <div
            className="flex items-center gap-0.5 bg-stone-900 p-0.5 rounded-lg border border-stone-800 text-xs sm:text-[11px] font-mono"
            role="group"
            aria-label="Interval playback mode"
          >
            <button
              type="button"
              onClick={() => audioSynth.setIntervalMode('harmony')}
              title="Layer interval note together with melody (Guitar Dyad / Harmony)"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-2 sm:py-1 min-h-[38px] sm:min-h-0 rounded transition-colors ${
                intervalMode === 'harmony'
                  ? 'bg-violet-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <Layers className="w-3 h-3" />
              Harmony
            </button>
            <button
              type="button"
              onClick={() => audioSynth.setIntervalMode('shift')}
              title="Shift live playing melody & chords by this interval"
              className={`px-2.5 py-1.5 sm:px-2 sm:py-1 min-h-[38px] sm:min-h-0 rounded transition-colors ${
                intervalMode === 'shift'
                  ? 'bg-violet-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Shift Pitch
            </button>
          </div>

          <select
            aria-label="Select any chromatic interval while playing"
            value={intervalSemitones}
            onChange={(e) => audioSynth.setIntervalSemitones(Number(e.target.value))}
            className="flex-1 sm:flex-initial bg-stone-900 border border-stone-700 text-violet-200 font-mono text-xs sm:text-[11px] font-bold rounded-lg px-2.5 py-1.5 sm:px-2 sm:py-1 min-h-[38px] sm:min-h-0 focus:outline-none focus:border-violet-400"
          >
            {PLAYBACK_INTERVALS.map((opt) => (
              <option key={opt.semitones} value={opt.semitones}>
                {opt.label} ({opt.swaraHint})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick 1-Tap Interval Chips for Switching Live During Playback */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
        {quickOptions.map((opt) => {
          const isSelected = intervalSemitones === opt.semitones;
          return (
            <button
              key={opt.semitones}
              type="button"
              onClick={() => audioSynth.setIntervalSemitones(opt.semitones)}
              aria-pressed={isSelected}
              title={opt.label}
              className={`px-2.5 py-1.5 sm:px-2 sm:py-1 min-h-[38px] sm:min-h-0 shrink-0 whitespace-nowrap rounded-md text-xs sm:text-[11px] font-mono transition-all border ${
                isSelected
                  ? opt.semitones === 0
                    ? 'bg-amber-500 text-stone-950 border-amber-400 font-black shadow-sm'
                    : 'bg-violet-500 text-stone-950 border-violet-300 font-black shadow-sm'
                  : 'bg-stone-900/90 border-stone-800 text-stone-300 hover:border-violet-400/60 hover:text-violet-200'
              }`}
            >
              {opt.shortLabel}
              <span className="ml-1 opacity-75 text-[10px]">
                {opt.semitones === 0
                  ? ''
                  : opt.semitones > 0
                  ? `+${opt.semitones}`
                  : opt.semitones}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
