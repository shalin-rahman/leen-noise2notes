/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  CheckCircle,
  Wand2,
  BookOpen,
  Info,
  Tag,
  ArrowRight,
} from 'lucide-react';
import {
  RAGA_DATABASE,
  RagaDefinition,
  RagaViolation,
  validateCompositionAgainstRaga,
} from '../musicology/ragaValidator';
import { NotationNote, SwaraName, calculatePitch } from '../musicology/swaraCalculator';
import { createNotationNote } from '../musicology/transcriptionEngine';

interface RagaValidatorPanelProps {
  notes: NotationNote[];
  currentRagaId?: string;
  onTagRaga: (ragaId: string) => void;
  onUpdateNotes: (updatedNotes: NotationNote[]) => void;
  rootKey: string;
}

export const RagaValidatorPanel: React.FC<RagaValidatorPanelProps> = ({
  notes,
  currentRagaId = 'bilawal',
  onTagRaga,
  onUpdateNotes,
  rootKey,
}) => {
  const [selectedRagaId, setSelectedRagaId] = useState<string>(currentRagaId || 'bilawal');

  // Validate current notes against selected raga
  const validation = validateCompositionAgainstRaga(notes, selectedRagaId);
  const raga = validation.raga;

  const handleSelectRaga = (id: string) => {
    setSelectedRagaId(id);
    onTagRaga(id);
  };

  const handleFixSingleNote = (violation: RagaViolation) => {
    const updated = [...notes];
    const targetNote = updated[violation.noteIndex];
    if (!targetNote) return;

    const newSwara = violation.suggestion;
    const fixed = createNotationNote(
      targetNote.id,
      newSwara,
      targetNote.octave,
      targetNote.octaveOffset,
      targetNote.duration,
      targetNote.lyrics,
      targetNote.chord,
      rootKey
    );
    updated[violation.noteIndex] = fixed;
    onUpdateNotes(updated);
  };

  const handleFixAllNotes = () => {
    if (validation.violations.length === 0) return;
    const updated = [...notes];

    validation.violations.forEach((violation) => {
      const targetNote = updated[violation.noteIndex];
      if (targetNote) {
        updated[violation.noteIndex] = createNotationNote(
          targetNote.id,
          violation.suggestion,
          targetNote.octave,
          targetNote.octaveOffset,
          targetNote.duration,
          targetNote.lyrics,
          targetNote.chord,
          rootKey
        );
      }
    });

    onUpdateNotes(updated);
  };

  return (
    <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl space-y-4 w-full min-w-0 max-w-full overflow-hidden">
      {/* Header and Raga Tagging Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-stone-800 pb-4 min-w-0">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 shrink-0 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-stone-100 text-sm tracking-tight">
                Raga Tagging & Classical Aroha/Avaroha Validator
              </h3>
              <span className="text-[10px] font-mono text-cyan-300">
                · {raga.thaat}
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-0.5">
              Tag composition with standard Hindustani Ragas and automatically audit all notes against ascent, descent, and varjit rules.
            </p>
          </div>
        </div>

        {/* Tag Raga Dropdown */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 min-w-0 w-full lg:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-stone-400 font-mono shrink-0">
            <Tag className="w-3.5 h-3.5 text-amber-400" />
            <span>Tag Raga:</span>
          </div>
          <select
            value={selectedRagaId}
            onChange={(e) => handleSelectRaga(e.target.value)}
            className="bg-stone-950 border border-stone-700 text-amber-300 font-bold text-xs rounded-lg px-3 py-2 sm:py-1.5 focus:outline-none focus:border-amber-500 w-full sm:w-auto max-w-full min-w-0"
          >
            {Object.values(RAGA_DATABASE).map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {r.bengaliName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Conformance Summary & Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Conformance Score Card */}
        <div className={`p-4 rounded-lg border flex flex-col justify-between ${
          validation.isValid
            ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300'
            : 'bg-amber-950/20 border-amber-500/40 text-amber-300'
        }`}>
          <div>
            <div className="flex items-center justify-between text-xs font-mono uppercase">
              <span>Raga Conformance</span>
              {validation.isValid ? (
                <span className="flex items-center gap-1 text-emerald-400 font-bold">
                  <CheckCircle className="w-3.5 h-3.5" /> 100% Pure
                </span>
              ) : (
                <span className="flex items-center gap-1 text-amber-400 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" /> {validation.violations.length} Vivadi Swaras
                </span>
              )}
            </div>
            <div className="text-3xl font-black mt-2 font-mono">
              {validation.conformancePercentage}%
            </div>
            <div className="text-xs text-stone-400 mt-1">
              {validation.conformingCount} of {validation.totalNotes} notes conform to {raga.name}
            </div>
          </div>

          {!validation.isValid && (
            <button
              onClick={handleFixAllNotes}
              className="mt-3 flex items-center justify-center gap-1.5 w-full py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Auto-Fix All Notes to {raga.name}
            </button>
          )}
        </div>

        {/* Aroha & Avaroha Breakdown */}
        <div className="p-4 rounded-lg bg-stone-950 border border-stone-800 text-xs font-mono space-y-2">
          <span className="text-stone-400 text-[10px] uppercase tracking-wider block">
            Standard Classical Structure
          </span>

          <div>
            <div className="text-stone-400 flex items-center justify-between">
              <span>আৰোহ (Aroha / Ascent):</span>
              <span className="text-cyan-400 font-sans">{raga.arohaBengali}</span>
            </div>
            <div className="text-stone-200 font-bold mt-0.5">{raga.arohaDisplay}</div>
          </div>

          <div>
            <div className="text-stone-400 flex items-center justify-between">
              <span>অৱৰোহ (Avaroha / Descent):</span>
              <span className="text-cyan-400 font-sans">{raga.avarohaBengali}</span>
            </div>
            <div className="text-stone-200 font-bold mt-0.5">{raga.avarohaDisplay}</div>
          </div>
        </div>

        {/* Vadi, Samvadi & Characteristics */}
        <div className="p-4 rounded-lg bg-stone-950 border border-stone-800 text-xs space-y-2">
          <span className="text-stone-400 text-[10px] uppercase tracking-wider block font-mono">
            Raga Grammar & Prahar
          </span>

          <div className="flex items-center justify-between">
            <span className="text-stone-400">Vadi (King Note):</span>
            <span className="font-bold text-amber-300 font-mono">
              {raga.vadi} ({raga.vadiBengali})
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-stone-400">Samvadi (Queen):</span>
            <span className="font-bold text-cyan-300 font-mono">
              {raga.samvadi} ({raga.samvadiBengali})
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-stone-400">Time (সময়):</span>
            <span className="text-stone-200 text-[11px]">{raga.timeOfDay}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-stone-400">Jati (Category):</span>
            <span className="text-stone-300 font-mono text-[11px]">{raga.jati}</span>
          </div>
        </div>
      </div>

      {/* Violations / Non-Conforming Notes List */}
      {validation.violations.length > 0 && (
        <div className="bg-stone-950 border border-stone-800 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Detected Vivadi / Disallowed Swaras ({validation.violations.length})
            </span>
            <span className="text-[11px] text-stone-500 font-mono">
              Click Auto-Fix to snap notes to the closest allowed swara
            </span>
          </div>

          <div className="divide-y divide-stone-800/80 max-h-52 overflow-y-auto">
            {validation.violations.map((violation, i) => (
              <div
                key={`${violation.noteId}-${i}`}
                className="py-2 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className="text-stone-500 font-mono w-6">#{violation.noteIndex + 1}</span>
                  <span className="px-2 py-0.5 rounded bg-rose-950/60 text-rose-300 border border-rose-800/40 font-mono font-bold">
                    {violation.swara} ({violation.bengaliSwara})
                  </span>
                  <span className="text-stone-400">{violation.reason}</span>
                </div>

                <div className="flex items-center gap-2 font-mono">
                  <span className="text-stone-500 text-[11px]">Suggest:</span>
                  <span className="text-emerald-400 font-bold">
                    {violation.suggestion} ({violation.suggestionBengali})
                  </span>
                  <button
                    onClick={() => handleFixSingleNote(violation)}
                    className="px-2 py-1 rounded bg-stone-800 hover:bg-emerald-600 hover:text-stone-950 text-stone-200 text-[11px] transition-colors"
                  >
                    Fix Note
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
