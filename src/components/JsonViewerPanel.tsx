/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Copy, Check, Download, Code, FileJson, CheckCircle } from 'lucide-react';
import { NotationNote, SongTranscription } from '../musicology/swaraCalculator';
import { formatAsRawExecutableJson } from '../musicology/transcriptionEngine';
import { analyzeChordProgressions } from '../musicology/chordAnalyzer';

interface JsonViewerPanelProps {
  notes: NotationNote[];
  rootKey: string;
  songTitle: string;
}

export const JsonViewerPanel: React.FC<JsonViewerPanelProps> = ({
  notes,
  rootKey,
  songTitle,
}) => {
  const [formatType, setFormatType] = useState<'standard' | 'chords' | 'full' | 'compact'>('full');
  const [copied, setCopied] = useState<boolean>(false);

  // Generate the clean raw JSON string
  const rawJson = formatAsRawExecutableJson(notes, rootKey, formatType);

  const handleCopy = () => {
    navigator.clipboard.writeText(rawJson);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([rawJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${songTitle.toLowerCase().replace(/[^a-z0-9]/g, '-')}-${formatType}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl w-full min-w-0 max-w-full overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-4 border-b border-stone-800 pb-3 min-w-0">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <FileJson className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-stone-100 text-sm tracking-tight">
                Raw Executable JSON Output
              </h3>
              <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono">
                <CheckCircle className="w-3 h-3" /> Valid JSON
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-0.5">
              Strict relative notation (Sa=0, Re=2, Ga=4...), chord progressions with root, quality, duration, guitar frets, and Bengali swaras.
            </p>
          </div>
        </div>

        {/* Format Selectors and Actions */}
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 min-w-0 w-full lg:w-auto">
          {/* Format Type Selector */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 bg-stone-950 p-1 rounded-lg border border-stone-800 text-xs min-w-0">
            <button
              onClick={() => setFormatType('full')}
              className={`px-2.5 py-1.5 sm:py-1 rounded transition-colors ${
                formatType === 'full'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Full JSON
            </button>
            <button
              onClick={() => setFormatType('chords')}
              className={`px-2.5 py-1.5 sm:py-1 rounded transition-colors ${
                formatType === 'chords'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Chords Only
            </button>
            <button
              onClick={() => setFormatType('standard')}
              className={`px-2.5 py-1.5 sm:py-1 rounded transition-colors ${
                formatType === 'standard'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Notes Array
            </button>
            <button
              onClick={() => setFormatType('compact')}
              className={`px-2.5 py-1.5 sm:py-1 rounded transition-colors ${
                formatType === 'compact'
                  ? 'bg-amber-500 text-stone-950 font-bold'
                  : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              Pitches [0, 2...]
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Copy Button */}
            <button
              onClick={handleCopy}
              className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition-colors shadow-sm"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied Raw JSON' : 'Copy Raw JSON'}
            </button>

            {/* Download Button */}
            <button
              onClick={handleDownload}
              className="flex items-center justify-center gap-1.5 px-3 py-2 sm:py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-xs font-mono transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              .json
            </button>
          </div>
        </div>
      </div>

      {/* Code Area: Raw Valid Executable JSON without markdown backticks */}
      <div className="relative">
        <textarea
          readOnly
          value={rawJson}
          rows={14}
          className="w-full bg-stone-950 border border-stone-800 rounded-lg p-3.5 font-mono text-xs text-amber-200/90 leading-relaxed focus:outline-none focus:border-amber-500/80 resize-y selection:bg-amber-500/30 selection:text-white"
        />
        <div className="absolute top-2 right-4 text-[10px] text-stone-500 font-mono pointer-events-none">
          Raw Executable JSON (Zero Markdown Wrappers)
        </div>
      </div>
    </div>
  );
};
