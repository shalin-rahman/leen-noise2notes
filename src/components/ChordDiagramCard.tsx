/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Volume2 } from 'lucide-react';
import { ChordBarre, StructuredChord } from '../musicology/chordAnalyzer';

interface ChordDiagramCardProps {
  chordInfo: StructuredChord;
  isActiveOnNeck: boolean;
  isCurrentlyPlaying: boolean;
  onSelectForNeck: (chordName: string) => void;
  onStrum: (chordName: string) => void;
  occurrenceCount?: number;
}

const STRING_LABELS = ['E', 'A', 'D', 'G', 'B', 'e'];
const FINGER_NAMES: Record<number, string> = {
  1: 'Index',
  2: 'Middle',
  3: 'Ring',
  4: 'Pinky',
};

function computeBaseFret(frets: (number | 'x')[]): number {
  const fretted = frets.filter((f): f is number => typeof f === 'number' && f > 0);
  if (fretted.length === 0) return 1;
  const maxFret = Math.max(...fretted);
  const minFret = Math.min(...fretted);
  if (maxFret <= 5) return 1;
  return minFret;
}

export const ChordDiagramCard: React.FC<ChordDiagramCardProps> = ({
  chordInfo,
  isActiveOnNeck,
  isCurrentlyPlaying,
  onSelectForNeck,
  onStrum,
  occurrenceCount,
}) => {
  const { chord, romanNumeral, quality, guitarFrets, guitarFingers, guitarBarre, notesInChord } =
    chordInfo;

  const baseFret = computeBaseFret(guitarFrets);
  const startX = 22;
  const stringStep = 16;
  const topY = 26;
  const fretStep = 20;
  const numFretRows = 5;

  const activeFingersUsed = Array.from(
    new Set(
      guitarFingers.filter((f): f is number => typeof f === 'number' && f >= 1 && f <= 4)
    )
  ).sort((a, b) => a - b);

  const renderBarre = (barre?: ChordBarre) => {
    if (!barre) return null;
    const relFret = barre.fret - baseFret + 1;
    if (relFret < 1 || relFret > numFretRows) return null;

    const fromIdx = 6 - barre.fromString;
    const toIdx = 6 - barre.toString;
    const minIdx = Math.max(0, Math.min(fromIdx, toIdx));
    const maxIdx = Math.min(5, Math.max(fromIdx, toIdx));
    const x1 = startX + minIdx * stringStep - 6;
    const x2 = startX + maxIdx * stringStep + 6;
    const cy = topY + (relFret - 0.5) * fretStep;

    return (
      <rect
        x={x1}
        y={cy - 6.5}
        width={x2 - x1}
        height={13}
        rx={6.5}
        fill={isActiveOnNeck ? '#10b981' : '#f59e0b'}
        fillOpacity={0.28}
        stroke={isActiveOnNeck ? '#34d399' : '#fbbf24'}
        strokeWidth={1.2}
      />
    );
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelectForNeck(chord)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectForNeck(chord);
        }
      }}
      aria-pressed={isActiveOnNeck}
      className={`text-left rounded-xl p-3 border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 flex flex-col justify-between ${
        isActiveOnNeck
          ? 'bg-emerald-950/35 border-emerald-500/80 shadow-lg shadow-emerald-950/30'
          : isCurrentlyPlaying
          ? 'bg-amber-950/25 border-amber-500/70'
          : 'bg-stone-950/90 border-stone-800 hover:border-stone-600'
      }`}
    >
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2 mb-1.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-lg font-black font-mono leading-none ${
                  isActiveOnNeck
                    ? 'text-emerald-300'
                    : isCurrentlyPlaying
                    ? 'text-amber-300'
                    : 'text-stone-100'
                }`}
              >
                {chord}
              </span>
              <span className="text-[10px] font-mono font-bold text-stone-400 bg-stone-900 px-1.5 py-0.5 rounded border border-stone-800">
                {romanNumeral}
              </span>
              {occurrenceCount && occurrenceCount > 1 && (
                <span className="text-[10px] font-mono text-stone-500">
                  ×{occurrenceCount}
                </span>
              )}
            </div>
            <div className="text-[10px] text-stone-400 mt-0.5 truncate">
              {quality}
              {guitarBarre ? ` · Barre ${guitarBarre.fret}fr` : ''}
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onStrum(chord);
              onSelectForNeck(chord);
            }}
            title={`Strum ${chord} chord`}
            aria-label={`Strum ${chord} chord`}
            className="p-1.5 rounded-lg bg-stone-900 border border-stone-800 hover:bg-amber-500 hover:text-stone-950 hover:border-amber-400 text-stone-300 transition-colors shrink-0"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* SVG Vertical Chord Box Diagram */}
        <div className="flex justify-center py-1 bg-stone-900/60 rounded-lg border border-stone-800/80">
          <svg
            viewBox="0 0 124 148"
            className="w-32 h-36 select-none"
            role="img"
            aria-label={`${chord} guitar chord diagram`}
          >
            {/* Base Fret Indicator (when higher up the neck) */}
            {baseFret > 1 && (
              <text
                x={4}
                y={topY + fretStep * 0.65}
                fill="#fbbf24"
                fontSize="9"
                fontWeight="700"
                fontFamily="monospace"
              >
                {baseFret}fr
              </text>
            )}

            {/* Nut or Top Fret Wire */}
            <line
              x1={startX - 1}
              y1={topY}
              x2={startX + 5 * stringStep + 1}
              y2={topY}
              stroke={baseFret === 1 ? '#f59e0b' : '#78716c'}
              strokeWidth={baseFret === 1 ? 4 : 1.5}
              strokeLinecap="round"
            />

            {/* Fret Wires 1..5 */}
            {Array.from({ length: numFretRows }).map((_, r) => {
              const y = topY + (r + 1) * fretStep;
              return (
                <line
                  key={`fret-${r}`}
                  x1={startX}
                  y1={y}
                  x2={startX + 5 * stringStep}
                  y2={y}
                  stroke="#44403c"
                  strokeWidth={1.1}
                />
              );
            })}

            {/* 6 Vertical Guitar Strings (6 Low E -> 1 High E) */}
            {guitarFrets.map((fretVal, idx) => {
              const x = startX + idx * stringStep;
              const isMuted = fretVal === 'x';
              const strokeW = idx === 0 ? 1.8 : idx <= 2 ? 1.4 : 1.0;

              return (
                <g key={`str-${idx}`}>
                  <line
                    x1={x}
                    y1={topY}
                    x2={x}
                    y2={topY + numFretRows * fretStep}
                    stroke={isMuted ? '#44403c' : '#a8a29e'}
                    strokeOpacity={isMuted ? 0.45 : 0.75}
                    strokeDasharray={isMuted ? '2 2' : undefined}
                    strokeWidth={strokeW}
                  />

                  {/* Muted (X) or Open (O) marker above the nut */}
                  {fretVal === 'x' && (
                    <text
                      x={x}
                      y={16}
                      textAnchor="middle"
                      fill="#fb7185"
                      fontSize="11"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      ×
                    </text>
                  )}
                  {fretVal === 0 && (
                    <circle
                      cx={x}
                      cy={13}
                      r={4.2}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth={1.6}
                    />
                  )}

                  {/* Bottom String Tuning Letter */}
                  <text
                    x={x}
                    y={141}
                    textAnchor="middle"
                    fill={isMuted ? '#57534e' : '#a8a29e'}
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="monospace"
                  >
                    {STRING_LABELS[idx]}
                  </text>
                </g>
              );
            })}

            {/* Barre Bar if Applicable */}
            {renderBarre(guitarBarre)}

            {/* Fretted Finger Placement Dots with Finger Numbers */}
            {guitarFrets.map((fretVal, idx) => {
              if (typeof fretVal !== 'number' || fretVal <= 0) return null;
              const relFret = fretVal - baseFret + 1;
              if (relFret < 1 || relFret > numFretRows) return null;

              const cx = startX + idx * stringStep;
              const cy = topY + (relFret - 0.5) * fretStep;
              const finger = guitarFingers[idx];

              return (
                <g key={`dot-${idx}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={7}
                    fill={isActiveOnNeck ? '#34d399' : '#f59e0b'}
                    stroke="#0c0a09"
                    strokeWidth={1.2}
                  />
                  <text
                    x={cx}
                    y={cy + 3.2}
                    textAnchor="middle"
                    fill="#0c0a09"
                    fontSize="9"
                    fontWeight="900"
                    fontFamily="monospace"
                  >
                    {finger === 'x' ? '' : finger}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Footer Info: Frets + Notes + Finger Legend */}
      <div className="mt-2 space-y-1 text-[10px] font-mono">
        <div className="flex items-center justify-between text-stone-300">
          <span className="text-stone-500">Frets:</span>
          <span className="font-bold tracking-wider">{guitarFrets.join(' ')}</span>
        </div>
        <div className="flex items-center justify-between text-stone-300">
          <span className="text-stone-500">Notes:</span>
          <span className="text-cyan-300 font-bold">{notesInChord.join(' · ')}</span>
        </div>
        {activeFingersUsed.length > 0 && (
          <div className="text-[9px] text-stone-400 truncate pt-0.5 border-t border-stone-800/70">
            {activeFingersUsed.map((f) => `${f}:${FINGER_NAMES[f]}`).join(' · ')}
          </div>
        )}
      </div>
    </div>
  );
};
