/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Shapes,
  Play,
  Square,
  Volume2,
  ArrowRightLeft,
  Clock,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  CHROMATIC_NOTES,
  GUITAR_TUNING_MIDI,
  midiToNoteName,
} from '../musicology/swaraCalculator';
import {
  TRIAD_DEFINITIONS,
  TriadInversion,
  TriadStringGroup,
  TriadTypeDef,
  WATCH_KEY_LABELS,
  buildTheoryChord,
  getGuitarTriadVoicing,
  normalizeKeyToSharp,
} from '../musicology/guitarTheory';
import { audioSynth } from '../musicology/audioPlayer';
import { ChordDiagramCard } from './ChordDiagramCard';
import { FretHighlightCell, InteractiveGuitarNeck } from './InteractiveGuitarNeck';

interface TriadsAndTonesPanelProps {
  initialRootKey?: string;
  onSelectRootKey?: (key: string) => void;
}

function watchPolarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function formatSemitonesAsWH(semitones: number): string {
  const wholes = Math.floor(semitones / 2);
  const halves = semitones % 2;
  if (wholes > 0 && halves > 0) {
    return `${wholes === 1 ? 'W' : `${wholes}W`}+H`;
  }
  if (wholes > 0) {
    return `${wholes}W`;
  }
  return `${halves}H`;
}

function decomposeIntoWHSteps(semitones: number): Array<'W' | 'H'> {
  const steps: Array<'W' | 'H'> = [];
  let rem = semitones;
  while (rem >= 2) {
    steps.push('W');
    rem -= 2;
  }
  if (rem === 1) steps.push('H');
  return steps;
}

const STEP_PATTERNS = [
  {
    id: 'major',
    name: 'Major Scale Formula',
    badge: 'W – W – H – W – W – W – H',
    steps: [2, 2, 1, 2, 2, 2, 1],
    labels: ['W', 'W', 'H', 'W', 'W', 'W', 'H'],
  },
  {
    id: 'minor',
    name: 'Natural Minor Formula',
    badge: 'W – H – W – W – H – W – W',
    steps: [2, 1, 2, 2, 1, 2, 2],
    labels: ['W', 'H', 'W', 'W', 'H', 'W', 'W'],
  },
  {
    id: 'wholetone',
    name: 'Whole-Tone Scale',
    badge: 'W – W – W – W – W – W',
    steps: [2, 2, 2, 2, 2, 2],
    labels: ['W', 'W', 'W', 'W', 'W', 'W'],
  },
  {
    id: 'chromatic',
    name: 'Half-Tone (Chromatic)',
    badge: 'H – H – H – H ... (1 fret each)',
    steps: [1, 1, 1, 1, 1, 1, 1, 1],
    labels: ['H', 'H', 'H', 'H', 'H', 'H', 'H', 'H'],
  },
] as const;

export const TriadsAndTonesPanel: React.FC<TriadsAndTonesPanelProps> = ({
  initialRootKey = 'C',
  onSelectRootKey,
}) => {
  const normalizedInitRoot = normalizeKeyToSharp(initialRootKey);

  // Section 1: Whole & Half Tone Explorer State
  const [toneStringNum, setToneStringNum] = useState<number>(3); // String 3 (G)
  const [toneStartFret, setToneStartFret] = useState<number>(2); // A3
  const [selectedFormulaId, setSelectedFormulaId] = useState<string>('major');
  const [activeToneStepFret, setActiveToneStepFret] = useState<number | null>(null);
  const toneTimerRef = useRef<number | null>(null);

  // Section 2: Triad Builder & Triad Watch State
  const [triadRoot, setTriadRoot] = useState<string>(normalizedInitRoot);
  const [triadQuality, setTriadQuality] = useState<TriadTypeDef['id']>('major');
  const [stringGroup, setStringGroup] = useState<TriadStringGroup>('1-2-3');
  const [inversion, setInversion] = useState<TriadInversion>('root');
  const [showAllNeckTriadTones, setShowAllNeckTriadTones] = useState<boolean>(false);
  const [autoSyncStudioKey, setAutoSyncStudioKey] = useState<boolean>(false);
  const [activeTriadCells, setActiveTriadCells] = useState<
    Array<{ stringNumber: number; fret: number }>
  >([]);
  const [isPlayingArp, setIsPlayingArp] = useState<boolean>(false);
  const arpTimersRef = useRef<number[]>([]);

  useEffect(() => {
    setTriadRoot(normalizedInitRoot);
  }, [normalizedInitRoot]);

  useEffect(() => {
    return () => {
      if (toneTimerRef.current !== null) window.clearTimeout(toneTimerRef.current);
      arpTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const clearToneTimers = () => {
    if (toneTimerRef.current !== null) {
      window.clearTimeout(toneTimerRef.current);
      toneTimerRef.current = null;
    }
    arpTimersRef.current.forEach((id) => window.clearTimeout(id));
    arpTimersRef.current = [];
    setIsPlayingArp(false);
    setActiveToneStepFret(null);
  };

  // --- Whole Tone & Half Tone Calculations ---
  const selectedStringInfo =
    GUITAR_TUNING_MIDI.find((s) => s.stringNumber === toneStringNum) || GUITAR_TUNING_MIDI[2];
  const selectedFormula =
    STEP_PATTERNS.find((f) => f.id === selectedFormulaId) || STEP_PATTERNS[0];

  const formulaFrets = useMemo(() => {
    const frets: Array<{ fret: number; noteName: string; midi: number; stepLabel: string }> = [];
    let current = toneStartFret;
    frets.push({
      fret: current,
      midi: selectedStringInfo.midi + current,
      noteName: midiToNoteName(selectedStringInfo.midi + current),
      stepLabel: 'R',
    });
    for (let i = 0; i < selectedFormula.steps.length; i++) {
      const next = current + selectedFormula.steps[i];
      if (next > 15) break;
      current = next;
      frets.push({
        fret: current,
        midi: selectedStringInfo.midi + current,
        noteName: midiToNoteName(selectedStringInfo.midi + current),
        stepLabel: selectedFormula.labels[i],
      });
    }
    return frets;
  }, [toneStartFret, selectedStringInfo.midi, selectedFormula]);

  const toneNeckCells = useMemo<FretHighlightCell[]>(() => {
    const cells: FretHighlightCell[] = [];
    // Show formula notes on chosen string
    formulaFrets.forEach((item, idx) => {
      cells.push({
        stringNumber: toneStringNum,
        fret: item.fret,
        label: item.stepLabel,
        isRoot: idx === 0,
        isAccent: item.stepLabel === 'H',
      });
    });
    return cells;
  }, [formulaFrets, toneStringNum]);

  const playGuitarMidi = (midi: number, stringNumber: number, dur: number = 1.1) => {
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    audioSynth.playGuitarPluck(freq, dur, 0.88, {
      stringNumber,
      sustainPedal: true,
      pluckSoftness: 0.2,
      vibratoDepthCents: 6,
    });
  };

  const playHalfOrWholeComparison = (semitones: 1 | 2) => {
    clearToneTimers();
    const startMidi = selectedStringInfo.midi + toneStartFret;
    const targetFret = Math.min(15, toneStartFret + semitones);
    const targetMidi = selectedStringInfo.midi + targetFret;

    setActiveToneStepFret(toneStartFret);
    playGuitarMidi(startMidi, toneStringNum, 1.0);

    const t1 = window.setTimeout(() => {
      setActiveToneStepFret(targetFret);
      playGuitarMidi(targetMidi, toneStringNum, 1.3);
    }, 520);
    const t2 = window.setTimeout(() => {
      setActiveToneStepFret(null);
    }, 1500);
    arpTimersRef.current.push(t1, t2);
  };

  const playFormulaSequence = () => {
    clearToneTimers();
    setIsPlayingArp(true);
    formulaFrets.forEach((item, idx) => {
      const t = window.setTimeout(() => {
        setActiveToneStepFret(item.fret);
        playGuitarMidi(item.midi, toneStringNum, idx === formulaFrets.length - 1 ? 1.5 : 0.8);
        if (idx === formulaFrets.length - 1) {
          const endT = window.setTimeout(() => {
            setActiveToneStepFret(null);
            setIsPlayingArp(false);
          }, 700);
          arpTimersRef.current.push(endT);
        }
      }, idx * 420);
      arpTimersRef.current.push(t);
    });
  };

  // --- Triad Calculations ---
  const triadDef = TRIAD_DEFINITIONS.find((t) => t.id === triadQuality) || TRIAD_DEFINITIONS[0];
  const triadRootPc = Math.max(0, CHROMATIC_NOTES.indexOf(triadRoot));
  const triadSymbol = `${triadRoot}${triadDef.symbolSuffix}`;

  const triadShape = useMemo(
    () => getGuitarTriadVoicing(triadRoot, triadQuality, stringGroup, inversion),
    [triadRoot, triadQuality, stringGroup, inversion]
  );

  const triadAllNeckMap = useMemo(() => {
    const map = new Map<number, { label: string; isRoot?: boolean; isAccent?: boolean }>();
    triadDef.intervals.forEach((semi, idx) => {
      const pc = (triadRootPc + semi) % 12;
      map.set(pc, {
        label: idx === 0 ? 'R' : triadDef.degreeLabels[idx].split(' ')[0],
        isRoot: idx === 0,
        isAccent: idx === 1,
      });
    });
    return map;
  }, [triadDef, triadRootPc]);

  const triadExplicitCells = useMemo<FretHighlightCell[]>(
    () =>
      triadShape.map((pos) => ({
        stringNumber: pos.stringNumber,
        fret: pos.fret,
        label: pos.degreeLabel.split(' ')[0],
        isRoot: pos.degreeLabel.startsWith('R'),
        isAccent: pos.degreeLabel.includes('3') || pos.degreeLabel.includes('2') || pos.degreeLabel.includes('4'),
      })),
    [triadShape]
  );

  const handleArpeggiateTriad = () => {
    clearToneTimers();
    if (triadShape.length === 0) return;
    setIsPlayingArp(true);
    triadShape.forEach((pos, idx) => {
      const t = window.setTimeout(() => {
        setActiveTriadCells([{ stringNumber: pos.stringNumber, fret: pos.fret }]);
        playGuitarMidi(pos.midi, pos.stringNumber, 1.4);
      }, idx * 360);
      arpTimersRef.current.push(t);
    });
    // Strum all 3 notes together at end
    const strumT = window.setTimeout(() => {
      setActiveTriadCells(triadShape.map((p) => ({ stringNumber: p.stringNumber, fret: p.fret })));
      triadShape.forEach((pos, idx) => {
        const freq = 440 * Math.pow(2, (pos.midi - 69) / 12);
        audioSynth.playGuitarPluck(freq, 1.8, 0.72, {
          stringNumber: pos.stringNumber,
          sustainPedal: true,
          startDelaySec: idx * 0.025,
        });
      });
    }, triadShape.length * 360 + 180);

    const endT = window.setTimeout(() => {
      setActiveTriadCells([]);
      setIsPlayingArp(false);
    }, triadShape.length * 360 + 1500);
    arpTimersRef.current.push(strumT, endT);
  };

  const handleStrumTriad = () => {
    clearToneTimers();
    if (triadShape.length === 0) return;
    setActiveTriadCells(triadShape.map((p) => ({ stringNumber: p.stringNumber, fret: p.fret })));
    triadShape.forEach((pos, idx) => {
      const freq = 440 * Math.pow(2, (pos.midi - 69) / 12);
      audioSynth.playGuitarPluck(freq, 2.0, 0.76, {
        stringNumber: pos.stringNumber,
        sustainPedal: true,
        startDelaySec: idx * 0.026,
      });
    });
    const endT = window.setTimeout(() => setActiveTriadCells([]), 900);
    arpTimersRef.current.push(endT);
  };

  const fullChordForCard = useMemo(
    () => buildTheoryChord(triadSymbol, triadRoot),
    [triadSymbol, triadRoot]
  );

  const [activeBridgeSemitone, setActiveBridgeSemitone] = useState<number | null>(null);

  // Triad Watch pitch classes & geometry
  const watchVertices = useMemo(() => {
    const [i0, i1, i2] = triadDef.intervals;
    const pcs = [
      (triadRootPc + i0) % 12,
      (triadRootPc + i1) % 12,
      (triadRootPc + i2) % 12,
    ];
    const pts = pcs.map((pc) => watchPolarToCartesian(190, 190, 108, pc * 30));
    const hands = pcs.map((pc) => watchPolarToCartesian(190, 190, 98, pc * 30));
    const span1 = i1 - i0;
    const span2 = i2 - i1;
    return {
      pcs,
      pts,
      hands,
      span1,
      span2,
      step1Label: `${formatSemitonesAsWH(span1)} (${span1}H)`,
      step2Label: `${formatSemitonesAsWH(span2)} (${span2}H)`,
      mid01: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 },
      mid12: { x: (pts[1].x + pts[2].x) / 2, y: (pts[1].y + pts[2].y) / 2 },
    };
  }, [triadDef.intervals, triadRootPc]);

  const whBridge = useMemo(() => {
    const [i0, i1, i2] = triadDef.intervals;
    const leg1Steps = decomposeIntoWHSteps(i1 - i0);
    const leg2Steps = decomposeIntoWHSteps(i2 - i1);
    const baseMidi = 60 + triadRootPc; // Middle octave C4..B4 for crisp interval demo
    return {
      i0,
      i1,
      i2,
      leg1Steps,
      leg2Steps,
      leg1WH: formatSemitonesAsWH(i1 - i0),
      leg2WH: formatSemitonesAsWH(i2 - i1),
      totalWH: formatSemitonesAsWH(i2 - i0),
      baseMidi,
    };
  }, [triadDef.intervals, triadRootPc]);

  const playWHBridgeWalk = () => {
    clearToneTimers();
    const { i0, i1, i2, baseMidi } = whBridge;
    const stepOffsets = [i0, i1, i2];
    stepOffsets.forEach((semi, idx) => {
      const t = window.setTimeout(() => {
        setActiveBridgeSemitone(semi);
        const freq = 440 * Math.pow(2, (baseMidi + semi - 69) / 12);
        audioSynth.playGuitarPluck(freq, idx === 2 ? 1.5 : 0.9, 0.88, {
          sustainPedal: true,
          vibratoDepthCents: 6,
        });
      }, idx * 450);
      arpTimersRef.current.push(t);
    });

    const strumT = window.setTimeout(() => {
      setActiveBridgeSemitone(null);
      audioSynth.playChordStrum(triadSymbol, 1.9);
    }, 1500);
    arpTimersRef.current.push(strumT);
  };

  const handleSelectTriadKey = (newKey: string, playAudio: boolean = true) => {
    const normalized = normalizeKeyToSharp(newKey);
    clearToneTimers();
    setTriadRoot(normalized);
    if (autoSyncStudioKey && onSelectRootKey) {
      onSelectRootKey(normalized);
    }
    if (playAudio) {
      const symbol = `${normalized}${triadDef.symbolSuffix}`;
      audioSynth.playChordStrum(symbol, 1.85);
    }
  };

  const handleRotateTriadKey = (semitones: number) => {
    const nextPc = ((triadRootPc + semitones) % 12 + 12) % 12;
    handleSelectTriadKey(CHROMATIC_NOTES[nextPc], true);
  };

  const isSyncedWithStudio = normalizedInitRoot === triadRoot;

  return (
    <div className="space-y-5 w-full min-w-0 max-w-full">
      {/* SECTION 1: WHOLE TONE & HALF TONE INTERACTIVE LAB */}
      <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-800 pb-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="w-8 h-8 shrink-0 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-stone-100 text-sm tracking-tight">
                Whole Tone (2 Frets) &amp; Half Tone (1 Fret) Guitar Lab
              </h3>
              <p className="text-xs text-stone-400 mt-0.5">
                On guitar, moving <span className="text-cyan-300 font-bold">1 fret = Half Tone (H)</span> and moving{' '}
                <span className="text-emerald-300 font-bold">2 frets = Whole Tone (W)</span>. Hear and see step formulas along any string.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => playHalfOrWholeComparison(1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-500 hover:text-stone-950 text-xs font-bold transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Hear Half Tone (+1 Fret)
            </button>
            <button
              type="button"
              onClick={() => playHalfOrWholeComparison(2)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500 hover:text-stone-950 text-xs font-bold transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Hear Whole Tone (+2 Frets)
            </button>
          </div>
        </div>

        {/* String, Start Fret, & Formula Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4 bg-stone-950 border border-stone-800 rounded-xl p-2.5 space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
              Guitar String &amp; Starting Fret
            </div>
            <div className="flex flex-wrap gap-1">
              {[6, 5, 4, 3, 2, 1].map((sNum) => {
                const info = GUITAR_TUNING_MIDI.find((s) => s.stringNumber === sNum)!;
                return (
                  <button
                    key={sNum}
                    type="button"
                    onClick={() => setToneStringNum(sNum)}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-bold transition-colors ${
                      toneStringNum === sNum
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-stone-900 text-stone-300 border border-stone-800 hover:border-stone-600'
                    }`}
                  >
                    {sNum}·{info.name.replace(/\d/, '')}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs text-stone-400 font-mono">
                Start Fret: <strong className="text-amber-400">{toneStartFret}</strong> (
                {midiToNoteName(selectedStringInfo.midi + toneStartFret)})
              </span>
              <input
                type="range"
                min={0}
                max={7}
                value={toneStartFret}
                onChange={(e) => setToneStartFret(Number(e.target.value))}
                className="w-28 accent-amber-500 cursor-pointer"
              />
            </div>
          </div>

          <div className="md:col-span-8 bg-stone-950 border border-stone-800 rounded-xl p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {STEP_PATTERNS.map((pat) => (
                  <button
                    key={pat.id}
                    type="button"
                    onClick={() => setSelectedFormulaId(pat.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                      selectedFormulaId === pat.id
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-stone-900 text-stone-300 border border-stone-800 hover:text-stone-100'
                    }`}
                  >
                    {pat.name}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={isPlayingArp ? clearToneTimers : playFormulaSequence}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  isPlayingArp
                    ? 'bg-rose-500 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-stone-950'
                }`}
              >
                {isPlayingArp ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    Play Steps
                  </>
                )}
              </button>
            </div>

            {/* Step Pill Sequence */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {formulaFrets.map((item, idx) => {
                const isActive = activeToneStepFret === item.fret;
                return (
                  <button
                    key={`${item.fret}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveToneStepFret(item.fret);
                      playGuitarMidi(item.midi, toneStringNum, 1.1);
                      window.setTimeout(() => setActiveToneStepFret(null), 450);
                    }}
                    className={`px-2 py-1 rounded-lg border font-mono text-[11px] transition-all flex items-center gap-1 ${
                      isActive
                        ? 'bg-amber-400 text-stone-950 border-white font-black scale-105'
                        : idx === 0
                        ? 'bg-amber-950/60 border-amber-500/60 text-amber-300 font-bold'
                        : item.stepLabel === 'H'
                        ? 'bg-cyan-950/50 border-cyan-500/50 text-cyan-300 font-bold'
                        : 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300 font-bold'
                    }`}
                  >
                    <span className="opacity-75 text-[9px]">{item.stepLabel}</span>
                    <span>{item.noteName}</span>
                    <span className="text-[9px] text-stone-400">f{item.fret}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <InteractiveGuitarNeck
          rootPitchClass={(selectedStringInfo.midi + toneStartFret) % 12}
          explicitCells={toneNeckCells}
          activeCells={
            activeToneStepFret !== null
              ? [{ stringNumber: toneStringNum, fret: activeToneStepFret }]
              : []
          }
          title={`String ${toneStringNum} (${selectedStringInfo.name}) · ${selectedFormula.name}: ${selectedFormula.badge}`}
          subtitle="Amber = Start Root · Cyan = Half Tone (1 fret) · Emerald = Whole Tone (2 frets)"
        />
      </div>

      {/* BRIDGE SECTION: HOW WHOLE & HALF TONES BUILD EVERY TRIAD */}
      <div className="bg-stone-900 border border-amber-500/30 rounded-xl p-3.5 sm:p-5 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-stone-800 pb-3">
          <div>
            <h3 className="font-bold text-stone-100 text-sm tracking-tight flex flex-wrap items-center gap-2">
              <span>How Whole (W) &amp; Half (H) Tones Build</span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-mono text-xs">
                {triadSymbol} ({triadDef.name})
              </span>
            </h3>
            <p className="text-xs text-stone-400 mt-0.5">
              Every triad is just stacked <span className="text-emerald-300 font-bold">Whole (2-fret)</span> and{' '}
              <span className="text-cyan-300 font-bold">Half (1-fret)</span> steps. Shift a single note by 1 Half Tone (1 fret) to morph chord quality.
            </p>
          </div>

          <button
            type="button"
            onClick={playWHBridgeWalk}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors shrink-0 self-start sm:self-auto"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Hear W/H Stack → {triadSymbol}
          </button>
        </div>

        {/* Visual Step Equation: Root --[W/H]--> 3rd --[W/H]--> 5th */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div className="lg:col-span-7 bg-stone-950 border border-stone-800 rounded-xl p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                9-Half-Tone Guitar String Ruler from {triadRoot}
              </span>
              <span className="text-[11px] font-mono text-emerald-300 font-bold">
                {whBridge.leg1WH} ({whBridge.i1}H) + {whBridge.leg2WH} ({whBridge.i2 - whBridge.i1}H) = {whBridge.totalWH} ({whBridge.i2}H)
              </span>
            </div>

            {/* 0..8 Semitone Ruler */}
            <div className="grid grid-cols-9 gap-1">
              {Array.from({ length: 9 }).map((_, semi) => {
                const pc = (triadRootPc + semi) % 12;
                const noteLabel = CHROMATIC_NOTES[pc];
                const isR = semi === whBridge.i0;
                const isMid = semi === whBridge.i1;
                const isTop = semi === whBridge.i2;
                const isActive = activeBridgeSemitone === semi;
                return (
                  <button
                    key={semi}
                    type="button"
                    onClick={() => {
                      setActiveBridgeSemitone(semi);
                      const freq = 440 * Math.pow(2, (whBridge.baseMidi + semi - 69) / 12);
                      audioSynth.playGuitarPluck(freq, 1.0, 0.85, { sustainPedal: true });
                      window.setTimeout(() => setActiveBridgeSemitone(null), 450);
                    }}
                    className={`rounded-lg p-1.5 border text-center font-mono transition-all flex flex-col items-center justify-between min-h-[62px] ${
                      isActive
                        ? 'bg-amber-400 text-stone-950 border-white scale-105 font-black'
                        : isR
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300 font-bold'
                        : isMid
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                        : isTop
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                        : 'bg-stone-900 border-stone-800 text-stone-500 hover:text-stone-200 hover:border-stone-600'
                    }`}
                  >
                    <span className="text-[9px] opacity-80">+{semi}H</span>
                    <span className="text-xs font-black">{noteLabel}</span>
                    <span className="text-[8.5px] leading-none">
                      {isR
                        ? 'Root'
                        : isMid
                        ? triadDef.degreeLabels[1].split(' ')[0]
                        : isTop
                        ? triadDef.degreeLabels[2].split(' ')[0]
                        : '·'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* W / H Hops Breakdown */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono pt-1">
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                {CHROMATIC_NOTES[watchVertices.pcs[0]]} (R)
              </span>
              {whBridge.leg1Steps.map((st, idx) => (
                <React.Fragment key={`l1-${idx}`}>
                  <span className="text-stone-500">→</span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold ${
                      st === 'W'
                        ? 'bg-emerald-950/70 border border-emerald-500/50 text-emerald-300'
                        : 'bg-cyan-950/70 border border-cyan-500/50 text-cyan-300'
                    }`}
                  >
                    {st === 'W' ? 'W (2fr)' : 'H (1fr)'}
                  </span>
                </React.Fragment>
              ))}
              <span className="text-stone-500">→</span>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 font-bold">
                {CHROMATIC_NOTES[watchVertices.pcs[1]]} ({triadDef.degreeLabels[1].split(' ')[0]})
              </span>
              {whBridge.leg2Steps.map((st, idx) => (
                <React.Fragment key={`l2-${idx}`}>
                  <span className="text-stone-500">→</span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold ${
                      st === 'W'
                        ? 'bg-emerald-950/70 border border-emerald-500/50 text-emerald-300'
                        : 'bg-cyan-950/70 border border-cyan-500/50 text-cyan-300'
                    }`}
                  >
                    {st === 'W' ? 'W (2fr)' : 'H (1fr)'}
                  </span>
                </React.Fragment>
              ))}
              <span className="text-stone-500">→</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-bold">
                {CHROMATIC_NOTES[watchVertices.pcs[2]]} ({triadDef.degreeLabels[2].split(' ')[0]})
              </span>
            </div>
          </div>

          {/* 1-Half-Tone Triad Morph Switcher */}
          <div className="lg:col-span-5 bg-stone-950 border border-stone-800 rounded-xl p-3 space-y-2.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
              1-Half-Tone (±1 Fret) Triad Morphing
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-mono text-cyan-300">
                Move Middle Tone (2nd / ♭3rd / 3rd / 4th) by 1H:
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: 'sus2', label: 'Sus2', sub: '2H (1W)' },
                    { id: 'minor', label: 'Minor', sub: '3H (W+H)' },
                    { id: 'major', label: 'Major', sub: '4H (2W)' },
                    { id: 'sus4', label: 'Sus4', sub: '5H (2W+H)' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTriadQuality(item.id);
                      audioSynth.playChordStrum(
                        `${triadRoot}${
                          TRIAD_DEFINITIONS.find((d) => d.id === item.id)!.symbolSuffix
                        }`,
                        1.85
                      );
                    }}
                    className={`p-1.5 rounded-lg border text-center transition-colors ${
                      triadQuality === item.id
                        ? 'bg-cyan-500 text-stone-950 border-white font-black'
                        : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-cyan-400/60'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{item.label}</div>
                    <div className="text-[9px] font-mono opacity-80">{item.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-stone-800/80">
              <div className="text-[10px] font-mono text-emerald-300">
                Move Top Tone (♭5th / P5th / ♯5th) by 1H:
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: 'diminished', label: 'Dim (♭5)', sub: '6H (3W)' },
                    { id: 'major', label: 'Perf 5th', sub: '7H (3W+H)' },
                    { id: 'augmented', label: 'Aug (♯5)', sub: '8H (4W)' },
                  ] as const
                ).map((item) => {
                  const isPerfMatch =
                    item.id === 'major' &&
                    triadQuality !== 'diminished' &&
                    triadQuality !== 'augmented';
                  const active = triadQuality === item.id || isPerfMatch;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        const targetId =
                          item.id === 'major' && triadQuality === 'minor' ? 'minor' : item.id;
                        setTriadQuality(targetId);
                        audioSynth.playChordStrum(
                          `${triadRoot}${
                            TRIAD_DEFINITIONS.find((d) => d.id === targetId)!.symbolSuffix
                          }`,
                          1.85
                        );
                      }}
                      className={`p-1.5 rounded-lg border text-center transition-colors ${
                        active
                          ? 'bg-emerald-500 text-stone-950 border-white font-black'
                          : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-emerald-400/60'
                      }`}
                    >
                      <div className="text-[11px] font-bold">{item.label}</div>
                      <div className="text-[9px] font-mono opacity-80">{item.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: 12-KEY TRIAD WATCH DIAGRAM & GUITAR TRIAD BUILDER */}
      <div className="bg-stone-900 border border-stone-800 rounded-xl p-3.5 sm:p-5 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-stone-800 pb-3">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="w-8 h-8 shrink-0 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Shapes className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-stone-100 text-sm tracking-tight">
                12-Key Triad Watch Diagram &amp; Guitar Triad Builder ({triadSymbol})
              </h3>
              <p className="text-xs text-stone-400 mt-0.5">
                Spin the 12-hour chromatic Triad Watch to change keys across all 12 notes, see the Root–3rd–5th triangle rotate, and hear each grip on guitar.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onSelectRootKey && (
              <button
                type="button"
                onClick={() => onSelectRootKey(triadRoot)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
                  isSyncedWithStudio
                    ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300'
                    : 'bg-stone-950 hover:bg-stone-800 border-amber-500/50 text-amber-300'
                }`}
              >
                {isSyncedWithStudio ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Studio Key: {triadRoot}
                  </>
                ) : (
                  <>Set Studio Key → {triadRoot}</>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleArpeggiateTriad}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              Arpeggiate
            </button>
            <button
              type="button"
              onClick={handleStrumTriad}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-bold transition-colors"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Strum {triadSymbol}
            </button>
          </div>
        </div>

        {/* Watch Diagram + Triad Controls + Chord Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Interactive 12-Key Chromatic Triad Watch Diagram */}
          <div className="lg:col-span-5 bg-stone-950 border border-stone-800 rounded-xl p-3.5 flex flex-col items-center space-y-3">
            <div className="w-full flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                <Clock className="w-3.5 h-3.5" />
                12-Key Triad Watch
              </span>
              {onSelectRootKey && (
                <label className="inline-flex items-center gap-1.5 text-[10px] font-mono text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSyncStudioKey}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setAutoSyncStudioKey(checked);
                      if (checked) onSelectRootKey(triadRoot);
                    }}
                    className="accent-amber-500"
                  />
                  Auto-Sync Key
                </label>
              )}
            </div>

            {/* SVG 12-Hour Triad Clock Dial */}
            <svg
              viewBox="0 0 380 380"
              className="w-full max-w-[330px] h-auto select-none"
              role="img"
              aria-label={`Triad Watch showing ${triadSymbol} across all 12 chromatic keys`}
            >
              {/* Outer Watch Bezel */}
              <circle cx="190" cy="190" r="176" fill="#0c0a09" stroke="#292524" strokeWidth="2" />
              <circle
                cx="190"
                cy="190"
                r="142"
                fill="#141210"
                stroke="#44403c"
                strokeWidth="1.2"
                strokeDasharray="3 4"
              />
              <circle cx="190" cy="190" r="110" fill="none" stroke="#292524" strokeWidth="1" />

              {/* 12 Semitone Tick Marks */}
              {Array.from({ length: 12 }).map((_, idx) => {
                const tickOuter = watchPolarToCartesian(190, 190, 138, idx * 30);
                const tickInner = watchPolarToCartesian(190, 190, 129, idx * 30);
                return (
                  <line
                    key={`tick-${idx}`}
                    x1={tickInner.x}
                    y1={tickInner.y}
                    x2={tickOuter.x}
                    y2={tickOuter.y}
                    stroke="#57534e"
                    strokeWidth="1.5"
                  />
                );
              })}

              {/* Geometric Triad Triangle inside Watch */}
              <polygon
                points={watchVertices.pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                fill="rgba(16, 185, 129, 0.14)"
                stroke="#34d399"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />

              {/* Interval step badges along triangle sides */}
              <g>
                <rect
                  x={watchVertices.mid01.x - 27}
                  y={watchVertices.mid01.y - 9}
                  width="54"
                  height="16"
                  rx="4"
                  fill="#0c0a09"
                  stroke="#22d3ee"
                  strokeWidth="1"
                />
                <text
                  x={watchVertices.mid01.x}
                  y={watchVertices.mid01.y + 3}
                  textAnchor="middle"
                  fill="#67e8f9"
                  fontSize="8"
                  fontWeight="800"
                  fontFamily="ui-monospace, monospace"
                >
                  {watchVertices.step1Label}
                </text>

                <rect
                  x={watchVertices.mid12.x - 27}
                  y={watchVertices.mid12.y - 9}
                  width="54"
                  height="16"
                  rx="4"
                  fill="#0c0a09"
                  stroke="#34d399"
                  strokeWidth="1"
                />
                <text
                  x={watchVertices.mid12.x}
                  y={watchVertices.mid12.y + 3}
                  textAnchor="middle"
                  fill="#6ee7b7"
                  fontSize="8"
                  fontWeight="800"
                  fontFamily="ui-monospace, monospace"
                >
                  {watchVertices.step2Label}
                </text>
              </g>

              {/* Watch Hands: 5th (Emerald), 3rd (Cyan), Root (Amber) */}
              <line
                x1="190"
                y1="190"
                x2={watchVertices.hands[2].x}
                y2={watchVertices.hands[2].y}
                stroke="#10b981"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <line
                x1="190"
                y1="190"
                x2={watchVertices.hands[1].x}
                y2={watchVertices.hands[1].y}
                stroke="#22d3ee"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <line
                x1="190"
                y1="190"
                x2={watchVertices.hands[0].x}
                y2={watchVertices.hands[0].y}
                stroke="#f59e0b"
                strokeWidth="4.5"
                strokeLinecap="round"
              />

              {/* Triad Vertex Dots on Inner Ring */}
              {watchVertices.pts.map((pt, i) => (
                <circle
                  key={`v-${i}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={i === 0 ? 7 : 5.5}
                  fill={i === 0 ? '#f59e0b' : i === 1 ? '#22d3ee' : '#10b981'}
                  stroke="#0c0a09"
                  strokeWidth="1.5"
                />
              ))}

              {/* 12 Clickable Hour Key Nodes */}
              {WATCH_KEY_LABELS.map((item, idx) => {
                const pos = watchPolarToCartesian(190, 190, 152, idx * 30);
                const isRoot = idx === watchVertices.pcs[0];
                const isThird = idx === watchVertices.pcs[1];
                const isFifth = idx === watchVertices.pcs[2];
                const roleBadge = isRoot
                  ? 'R'
                  : isThird
                  ? triadDef.degreeLabels[1].split(' ')[0]
                  : isFifth
                  ? triadDef.degreeLabels[2].split(' ')[0]
                  : null;

                return (
                  <g
                    key={item.key}
                    onClick={() => handleSelectTriadKey(item.key, true)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={isRoot ? 20 : isThird || isFifth ? 18 : 16}
                      fill={
                        isRoot
                          ? '#f59e0b'
                          : isThird
                          ? '#0891b2'
                          : isFifth
                          ? '#059669'
                          : '#1c1917'
                      }
                      stroke={
                        isRoot
                          ? '#fef3c7'
                          : isThird
                          ? '#67e8f9'
                          : isFifth
                          ? '#6ee7b7'
                          : '#44403c'
                      }
                      strokeWidth={isRoot || isThird || isFifth ? 2 : 1.1}
                    />
                    <text
                      x={pos.x}
                      y={roleBadge ? pos.y + 1 : pos.y + 4}
                      textAnchor="middle"
                      fill={isRoot ? '#0c0a09' : isThird || isFifth ? '#ffffff' : '#d6d3d1'}
                      fontSize={item.short.length > 2 ? '9.5' : '11.5'}
                      fontWeight="800"
                      fontFamily="ui-monospace, monospace"
                    >
                      {item.short}
                    </text>
                    {roleBadge && (
                      <text
                        x={pos.x}
                        y={pos.y + 11.5}
                        textAnchor="middle"
                        fill={isRoot ? '#451a03' : '#ecfeff'}
                        fontSize="7.5"
                        fontWeight="800"
                        fontFamily="ui-monospace, monospace"
                      >
                        {roleBadge}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Center Watch Hub */}
              <circle cx="190" cy="190" r="44" fill="#0c0a09" stroke="#f59e0b" strokeWidth="1.8" />
              <text
                x="190"
                y="182"
                textAnchor="middle"
                fill="#fbbf24"
                fontSize={triadSymbol.length > 5 ? '14' : '18'}
                fontWeight="900"
                fontFamily="ui-monospace, monospace"
              >
                {triadSymbol}
              </text>
              <text
                x="190"
                y="198"
                textAnchor="middle"
                fill="#d6d3d1"
                fontSize="8.5"
                fontWeight="600"
              >
                {triadDef.name.replace(' Triad', '')}
              </text>
              <text
                x="190"
                y="213"
                textAnchor="middle"
                fill="#34d399"
                fontSize="9"
                fontWeight="700"
                fontFamily="ui-monospace, monospace"
              >
                {watchVertices.pcs.map((pc) => CHROMATIC_NOTES[pc]).join(' · ')}
              </text>
            </svg>

            {/* Watch Rotation / Key-Change Controls */}
            <div className="w-full grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => handleRotateTriadKey(-1)}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-stone-900 border border-stone-800 hover:border-cyan-400 text-stone-200 text-[11px] font-mono font-bold transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                -1 Half
              </button>
              <button
                type="button"
                onClick={() => handleRotateTriadKey(1)}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-stone-900 border border-stone-800 hover:border-cyan-400 text-stone-200 text-[11px] font-mono font-bold transition-colors"
              >
                +1 Half
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleRotateTriadKey(-7)}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-stone-900 border border-stone-800 hover:border-amber-400 text-amber-300 text-[11px] font-mono font-bold transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                -5th
              </button>
              <button
                type="button"
                onClick={() => handleRotateTriadKey(7)}
                className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-stone-900 border border-stone-800 hover:border-amber-400 text-amber-300 text-[11px] font-mono font-bold transition-colors"
              >
                +5th
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 text-[10px] font-mono text-stone-400 pt-0.5">
              <span className="text-amber-400 font-bold">● Amber = Root</span>
              <span className="text-cyan-400 font-bold">● Cyan = 3rd / Color</span>
              <span className="text-emerald-400 font-bold">● Green = 5th</span>
            </div>
          </div>

          {/* Right: 12-Key Picker + Quality + String/Inversion + Chord Diagram */}
          <div className="lg:col-span-7 space-y-3">
            {/* Root Chromatic Picker */}
            <div className="bg-stone-950 border border-stone-800 rounded-xl p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                  1. Change Key (All 12 Keys)
                </span>
                <span className="text-[10px] font-mono text-amber-300">
                  Notes: {watchVertices.pcs.map((pc) => CHROMATIC_NOTES[pc]).join(' – ')}
                </span>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1">
                {WATCH_KEY_LABELS.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectTriadKey(item.key, true)}
                    className={`py-1.5 px-1 rounded-lg font-mono text-[11px] font-bold transition-colors ${
                      triadRoot === item.key
                        ? 'bg-amber-500 text-stone-950'
                        : 'bg-stone-900 border border-stone-800 text-stone-300 hover:border-amber-500/50'
                    }`}
                    title={item.display}
                  >
                    {item.short}
                  </button>
                ))}
              </div>
            </div>

            {/* Quality Selector */}
            <div className="bg-stone-950 border border-stone-800 rounded-xl p-3">
              <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400 mb-2">
                2. Triad Quality &amp; Interval Formula
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {TRIAD_DEFINITIONS.map((def) => (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => {
                      setTriadQuality(def.id);
                      audioSynth.playChordStrum(`${triadRoot}${def.symbolSuffix}`, 1.85);
                    }}
                    className={`p-2 rounded-lg border text-left transition-colors ${
                      triadQuality === def.id
                        ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200'
                        : 'bg-stone-900 border-stone-800 text-stone-300 hover:border-stone-600'
                    }`}
                  >
                    <div className="text-xs font-bold">
                      {triadRoot}
                      {def.symbolSuffix}{' '}
                      <span className="text-[10px] font-normal text-stone-400">({def.name})</span>
                    </div>
                    <div className="text-[10px] font-mono text-amber-300 mt-0.5">
                      {def.degreeLabels.join(' – ')}
                    </div>
                  </button>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-stone-400 font-mono">
                <span className="text-emerald-400 font-bold">Construction:</span> {triadDef.stepFormula}{' '}
                · <span className="text-stone-300">{triadDef.mood}</span>
              </div>
            </div>

            {/* String Set & Inversion + Chord Diagram Card */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
              <div className="md:col-span-6 space-y-3">
                <div className="bg-stone-950 border border-stone-800 rounded-xl p-3">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-stone-400 mb-2">
                    3. String Set
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['1-2-3', '2-3-4', '3-4-5'] as TriadStringGroup[]).map((grp) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => {
                          setStringGroup(grp);
                          setShowAllNeckTriadTones(false);
                        }}
                        className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-colors ${
                          !showAllNeckTriadTones && stringGroup === grp
                            ? 'bg-amber-500 text-stone-950'
                            : 'bg-stone-900 border border-stone-800 text-stone-300 hover:border-stone-600'
                        }`}
                      >
                        Str {grp}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-stone-950 border border-stone-800 rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                      4. Inversion / Neck View
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAllNeckTriadTones((prev) => !prev)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                        showAllNeckTriadTones
                          ? 'bg-cyan-500 text-stone-950'
                          : 'bg-stone-800 text-stone-300 hover:text-white'
                      }`}
                    >
                      {showAllNeckTriadTones ? 'All Neck: ON' : 'All Neck'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'root', label: 'Root Pos' },
                        { id: 'first', label: '1st Inv' },
                        { id: 'second', label: '2nd Inv' },
                      ] as const
                    ).map((inv) => (
                      <button
                        key={inv.id}
                        type="button"
                        onClick={() => {
                          setInversion(inv.id);
                          setShowAllNeckTriadTones(false);
                        }}
                        className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          !showAllNeckTriadTones && inversion === inv.id
                            ? 'bg-emerald-500 text-stone-950'
                            : 'bg-stone-900 border border-stone-800 text-stone-300 hover:border-stone-600'
                        }`}
                      >
                        {inv.label}
                      </button>
                    ))}
                  </div>
                </div>

                {triadShape.length > 0 && (
                  <div className="bg-stone-950 border border-stone-800 rounded-xl p-3 space-y-1.5 text-xs font-mono">
                    <div className="text-[10px] uppercase tracking-wider text-stone-400">
                      Selected 3-String Triad Grip
                    </div>
                    {triadShape.map((pos) => (
                      <div
                        key={`${pos.stringNumber}-${pos.fret}`}
                        className="flex items-center justify-between text-stone-300 bg-stone-900 px-2.5 py-1 rounded border border-stone-800"
                      >
                        <span>
                          Str {pos.stringNumber} · Fret <strong className="text-amber-300">{pos.fret}</strong>
                        </span>
                        <span className="text-emerald-300 font-bold">
                          {pos.noteName} ({pos.degreeLabel})
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="md:col-span-6">
                <ChordDiagramCard
                  chordInfo={fullChordForCard}
                  isActiveOnNeck={true}
                  isCurrentlyPlaying={isPlayingArp}
                  onSelectForNeck={() => handleStrumTriad()}
                  onStrum={(name) => audioSynth.playChordStrum(name, 2.0)}
                />
              </div>
            </div>
          </div>
        </div>

        <InteractiveGuitarNeck
          rootPitchClass={triadRootPc}
          explicitCells={showAllNeckTriadTones ? undefined : triadExplicitCells}
          highlightedPitchClasses={showAllNeckTriadTones ? triadAllNeckMap : undefined}
          activeCells={activeTriadCells}
          title={
            showAllNeckTriadTones
              ? `All ${triadSymbol} Triad Tones Across Guitar Neck (0–15)`
              : `${triadSymbol} Triad · Strings ${stringGroup} · ${
                  inversion === 'root' ? 'Root Position' : inversion === 'first' ? '1st Inversion' : '2nd Inversion'
                }`
          }
          subtitle="Amber = Root (1) · Cyan = 3rd / Color Tone · Emerald = 5th · Click any fret to pluck"
        />
      </div>
    </div>
  );
};
