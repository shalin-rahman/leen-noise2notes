/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Volume2, Music, Calculator, Check, Play, BookOpen, Sparkles } from 'lucide-react';
import {
  ASAVARI_SCALE_SWARAS,
  BASE_SWARA_VALUES,
  BILAWAL_SCALE_SWARAS,
  SWARA_INFO,
  SWARA_LIST,
  SwaraName,
  calculateAsavariPitch,
  calculatePitch,
  pitchToFrequency,
} from '../musicology/swaraCalculator';
import { audioSynth } from '../musicology/audioPlayer';

interface OctavePitchCalculatorProps {
  rootKey: string;
}

export const OctavePitchCalculator: React.FC<OctavePitchCalculatorProps> = ({ rootKey }) => {
  const [thaatMode, setThaatMode] = useState<'Bilawal' | 'Asavari'>('Bilawal');
  const [selectedSwara, setSelectedSwara] = useState<SwaraName>('Sa');
  const [selectedOctaveOffset, setSelectedOctaveOffset] = useState<number>(0);
  const [customOctaveInput, setCustomOctaveInput] = useState<string>('0');
  const [isCopied, setIsCopied] = useState<boolean>(false);

  // Compute pitch using both functions
  const computedPitch =
    thaatMode === 'Asavari'
      ? calculateAsavariPitch(selectedSwara, selectedOctaveOffset)
      : calculatePitch(selectedSwara, selectedOctaveOffset);

  const baseValue = BASE_SWARA_VALUES[selectedSwara];
  const octaveShift = selectedOctaveOffset * 12;
  const frequencyHz = pitchToFrequency(computedPitch, rootKey).toFixed(2);

  const octavePresets = [
    { label: 'Ati-Mandra Saptak', offset: -2, rule: 'Subtract 24 (-2 × 12)' },
    { label: 'Mandra Saptak', offset: -1, rule: 'Subtract 12 (-1 × 12)' },
    { label: 'Madhya Saptak (Base)', offset: 0, rule: 'Base (0 × 12)' },
    { label: 'Taar Saptak', offset: 1, rule: 'Add 12 (+1 × 12)' },
    { label: 'Ati-Taar Saptak', offset: 2, rule: 'Add 24 (+2 × 12)' },
  ];

  const handleOctaveChange = (offset: number) => {
    setSelectedOctaveOffset(offset);
    setCustomOctaveInput(String(offset));
  };

  const handleCustomOctaveChange = (val: string) => {
    setCustomOctaveInput(val);
    const parsed = parseInt(val, 10);
    if (!isNaN(parsed)) {
      setSelectedOctaveOffset(parsed);
    }
  };

  const handlePlaySound = () => {
    audioSynth.playTone(computedPitch, 0.7, rootKey, 'harmonium');
  };

  const asavariCodeSnippet = `/**
 * Pitch calculation function for Asavari Thaat (Natural Minor Scale)
 * Mapping: Sa=0, Komal-Re=1, Re=2, Komal-Ga=3, Ga=4, Ma=5, Teevra-Ma=6, Pa=7, Komal-Dha=8, Dha=9, Komal-Ni=10, Ni=11
 * Octave shifts: Taar Saptak (+1) add 12; Mandra Saptak (-1) subtract 12.
 */
function calculateAsavariPitch(swara: string, octaveOffset: number = 0): number {
  const baseValues: Record<string, number> = {
    'Sa': 0, 'Komal-Re': 1, 'Re': 2, 'Komal-Ga': 3, 'Ga': 4,
    'Ma': 5, 'Teevra-Ma': 6, 'Pa': 7, 'Komal-Dha': 8, 'Dha': 9,
    'Komal-Ni': 10, 'Ni': 11
  };
  const base = baseValues[swara] ?? 0;
  return base + (octaveOffset * 12);
}

// Example for Asavari Scale swara ${selectedSwara} in octave ${selectedOctaveOffset}:
const pitch = calculateAsavariPitch('${selectedSwara}', ${selectedOctaveOffset}); // => ${computedPitch}`;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(asavariCodeSnippet);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const activeScaleSwaras = thaatMode === 'Asavari' ? ASAVARI_SCALE_SWARAS : BILAWAL_SCALE_SWARAS;

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl w-full min-w-0 max-w-full overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-5 border-b border-stone-800 pb-4 min-w-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-stone-100 tracking-tight">
              Octave Pitch Value Calculator ({thaatMode} Thaat)
            </h2>
          </div>
          <p className="text-xs text-stone-400 mt-1 font-mono">
            Formula: <code className="text-amber-300 font-mono">pitch = baseValue + (octaveOffset × 12)</code>
          </p>
        </div>

        {/* Thaat Mode Selector & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0 w-full lg:w-auto">
          {/* Thaat Switcher */}
          <div className="grid grid-cols-2 sm:flex items-center gap-1 bg-stone-950 p-1 rounded-lg border border-stone-800 text-xs min-w-0">
            <button
              onClick={() => setThaatMode('Bilawal')}
              className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors ${
                thaatMode === 'Bilawal'
                  ? 'bg-amber-500 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Bilawal (Major)
            </button>
            <button
              onClick={() => setThaatMode('Asavari')}
              className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors ${
                thaatMode === 'Asavari'
                  ? 'bg-amber-500 text-stone-950 shadow-sm'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Asavari (Minor)
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePlaySound}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-xs transition-colors shadow-sm"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Audition Note
            </button>
            <button
              onClick={handleCopyCode}
              className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-mono transition-colors"
            >
              {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <BookOpen className="w-3.5 h-3.5" />}
              {isCopied ? 'Copied' : 'Copy Function'}
            </button>
          </div>
        </div>
      </div>

      {/* Thaat Information Banner */}
      <div className="mb-4 bg-stone-950 border border-stone-800 rounded-lg p-3 text-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-bold text-amber-300">
            {thaatMode === 'Asavari' ? 'Asavari Thaat (Natural Minor Scale / আসাবরী ঠাট):' : 'Bilawal Thaat (Natural Major Scale / বিলাবল ঠাট):'}
          </span>
          <span className="text-stone-400 ml-2">
            {thaatMode === 'Asavari'
              ? 'Primary swaras are Sa (0), Re (2), Komal-Ga (3), Ma (5), Pa (7), Komal-Dha (8), Komal-Ni (10).'
              : 'Primary swaras are Sa (0), Re (2), Ga (4), Ma (5), Pa (7), Dha (9), Ni (11).'}
          </span>
        </div>
        <div className="font-mono text-cyan-300 text-[11px]">
          {thaatMode === 'Asavari' ? 'সা - র - জ্ঞ - ম - প - দ - ণ' : 'সা - র - গ - ম - প - ধ - ন'}
        </div>
      </div>

      {/* Swara Selection Grid */}
      <div className="mb-5">
        <label className="block text-xs font-medium text-stone-400 uppercase tracking-wider mb-2">
          1. Select Swara Note:
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
          {SWARA_LIST.map((swara) => {
            const isSelected = selectedSwara === swara;
            const info = SWARA_INFO[swara];
            const isScaleMember = activeScaleSwaras.includes(swara);

            return (
              <button
                key={swara}
                onClick={() => setSelectedSwara(swara)}
                className={`flex flex-col items-center justify-center p-2 rounded-lg border text-left transition-all ${
                  isSelected
                    ? 'bg-amber-500/20 border-amber-500/80 text-amber-300 shadow-sm shadow-amber-500/10'
                    : isScaleMember
                    ? 'bg-stone-800/60 border-stone-700 text-stone-100 hover:border-amber-400/50'
                    : 'bg-stone-950/60 border-stone-800/80 text-stone-400 hover:border-stone-700'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-xs font-mono font-bold">{info.symbol}</span>
                  <span className="text-[10px] font-mono opacity-60">={BASE_SWARA_VALUES[swara]}</span>
                </div>
                <span className="text-[11px] font-medium mt-0.5 truncate w-full text-center">
                  {swara}
                </span>
                <span className="text-[9px] text-stone-400 font-sans truncate">
                  {info.bengali} {isScaleMember ? '★' : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Octave Selection */}
      <div className="mb-5">
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-stone-400 uppercase tracking-wider">
            2. Select Octave (Saptak):
          </label>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-stone-400">Custom Offset N:</span>
            <input
              type="number"
              value={customOctaveInput}
              onChange={(e) => handleCustomOctaveChange(e.target.value)}
              className="w-16 bg-stone-950 border border-stone-700 rounded px-2 py-0.5 font-mono text-center text-xs text-amber-300 focus:outline-none focus:border-amber-500"
              min="-6"
              max="6"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {octavePresets.map((oct) => {
            const isSelected = selectedOctaveOffset === oct.offset;
            return (
              <button
                key={oct.offset}
                onClick={() => handleOctaveChange(oct.offset)}
                className={`p-2.5 rounded-lg border text-left transition-all ${
                  isSelected
                    ? 'bg-amber-500/20 border-amber-500 text-amber-200'
                    : 'bg-stone-950/40 border-stone-800/80 text-stone-300 hover:border-stone-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">{oct.label}</span>
                  <span className="text-[10px] font-mono text-amber-400/80">
                    {oct.offset > 0 ? `+${oct.offset}` : oct.offset}
                  </span>
                </div>
                <div className="text-[10px] text-stone-400 mt-1 font-mono">
                  {oct.rule}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Calculation Result Card */}
      <div className="bg-stone-950/80 border border-stone-800 rounded-lg p-4 font-mono">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
          <div>
            <div className="text-[10px] text-stone-500 uppercase tracking-wider">Base Swara Value</div>
            <div className="text-lg font-bold text-stone-200">
              {selectedSwara} = <span className="text-amber-400">{baseValue}</span>
            </div>
            <div className="text-[11px] text-cyan-300 mt-0.5 font-sans">
              {SWARA_INFO[selectedSwara].bengali} ({SWARA_INFO[selectedSwara].nature})
            </div>
          </div>

          <div>
            <div className="text-[10px] text-stone-500 uppercase tracking-wider">Octave Modifier</div>
            <div className="text-lg font-bold text-stone-200">
              {selectedOctaveOffset > 0 ? `+${octaveShift}` : octaveShift}
            </div>
            <div className="text-[11px] text-stone-400 mt-0.5">
              {selectedOctaveOffset} × 12 semitones
            </div>
          </div>

          <div>
            <div className="text-[10px] text-stone-500 uppercase tracking-wider">
              {thaatMode} Pitch Value
            </div>
            <div className="text-2xl font-black text-amber-400 flex items-center gap-2">
              <span>{computedPitch > 0 ? `+${computedPitch}` : computedPitch}</span>
              <span className="text-xs font-normal text-stone-400">
                ({baseValue} + {octaveShift})
              </span>
            </div>
            <div className="text-[11px] text-stone-400 mt-0.5">
              Relative to Madhya Sa (0)
            </div>
          </div>

          <div className="border-t md:border-t-0 md:border-l border-stone-800 pt-3 md:pt-0 md:pl-4">
            <div className="text-[10px] text-stone-500 uppercase tracking-wider">Acoustic Frequency</div>
            <div className="text-base font-bold text-emerald-400">
              {frequencyHz} Hz
            </div>
            <div className="text-[10px] text-stone-400 mt-0.5">
              Root key {rootKey}4 (12-TET)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
