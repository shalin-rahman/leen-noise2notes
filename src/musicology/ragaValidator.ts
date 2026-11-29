/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BENGALI_SWARA_MAP,
  NotationNote,
  SwaraName,
  pitchToSwara,
} from './swaraCalculator';
import { createNotationNote } from './transcriptionEngine';
import { transposeChordSymbol, transposeRootKey } from './chordAnalyzer';

export interface RagaDefinition {
  id: string;
  name: string;
  bengaliName: string;
  thaat: string;
  thaatBengali: string;
  timeOfDay: string;
  vadi: SwaraName;
  samvadi: SwaraName;
  vadiBengali: string;
  samvadiBengali: string;
  jati: string; // e.g. "Shadav-Sampurna", "Audav-Audav", "Sampurna-Sampurna"
  arohaSwaras: SwaraName[];
  avarohaSwaras: SwaraName[];
  allAllowedSwaras: SwaraName[];
  varjitAroha?: SwaraName[]; // Omitted in ascent
  varjitAvaroha?: SwaraName[]; // Omitted in descent
  pakad: string; // Characteristic phrase
  pakadBengali: string;
  arohaDisplay: string;
  avarohaDisplay: string;
  arohaBengali: string;
  avarohaBengali: string;
  description: string;
}

export interface RagaViolation {
  noteIndex: number;
  noteId: string;
  swara: SwaraName;
  bengaliSwara: string;
  direction: 'ascent' | 'descent' | 'neutral';
  reason: string;
  suggestion: SwaraName;
  suggestionBengali: string;
}

export interface RagaValidationResult {
  raga: RagaDefinition;
  isValid: boolean;
  conformancePercentage: number;
  totalNotes: number;
  conformingCount: number;
  violations: RagaViolation[];
  presentSwaras: SwaraName[];
  missingCoreSwaras: SwaraName[];
}

export const RAGA_DATABASE: Record<string, RagaDefinition> = {
  'yaman': {
    id: 'yaman',
    name: 'Raag Yaman (Kalyan)',
    bengaliName: 'রাগ ইমন (কল্যাণ)',
    thaat: 'Kalyan Thaat',
    thaatBengali: 'কল্যাণ ঠাট',
    timeOfDay: 'First prahar of night (Evening)',
    vadi: 'Ga',
    samvadi: 'Ni',
    vadiBengali: 'গা (গ)',
    samvadiBengali: 'নি (ন)',
    jati: 'Shadav-Sampurna (Audav-Sampurna in strict ascent)',
    arohaSwaras: ['Ni', 'Re', 'Ga', 'Teevra-Ma', 'Dha', 'Ni', 'Sa'], // .N R G M' D N S'
    avarohaSwaras: ['Sa', 'Ni', 'Dha', 'Pa', 'Teevra-Ma', 'Ga', 'Re', 'Sa'],
    allAllowedSwaras: ['Sa', 'Re', 'Ga', 'Teevra-Ma', 'Pa', 'Dha', 'Ni'],
    varjitAroha: ['Sa', 'Pa'], // Sa and Pa frequently bypassed in ascent
    pakad: ".N R G, M' D N S', S' N D P, M' G R S",
    pakadBengali: ".ন র গ, হ্ম ধ ন সা', সা' ন ধ প, হ্ম গ র সা",
    arohaDisplay: ".N R G M' D N S'",
    avarohaDisplay: "S' N D P M' G R S",
    arohaBengali: ".ন র গ হ্ম ধ ন সা'",
    avarohaBengali: "সা' ন ধ প হ্ম গ র সা",
    description: 'Noble evening raga utilizing Teevra-Ma (6) instead of Shuddha Ma. All other notes are Shuddha.',
  },
  'bhairavi': {
    id: 'bhairavi',
    name: 'Raag Bhairavi',
    bengaliName: 'রাগ ভৈরবী',
    thaat: 'Bhairavi Thaat',
    thaatBengali: 'ভৈরবী ঠাট',
    timeOfDay: 'Morning / Concluding raga of concerts',
    vadi: 'Ma',
    samvadi: 'Sa',
    vadiBengali: 'মা (ম)',
    samvadiBengali: 'সা (সা)',
    jati: 'Sampurna-Sampurna',
    arohaSwaras: ['Sa', 'Komal-Re', 'Komal-Ga', 'Ma', 'Pa', 'Komal-Dha', 'Komal-Ni', 'Sa'],
    avarohaSwaras: ['Sa', 'Komal-Ni', 'Komal-Dha', 'Pa', 'Ma', 'Komal-Ga', 'Komal-Re', 'Sa'],
    allAllowedSwaras: ['Sa', 'Komal-Re', 'Komal-Ga', 'Ma', 'Pa', 'Komal-Dha', 'Komal-Ni'],
    pakad: 'S r g m P, d P m g r S',
    pakadBengali: 'সা ঋ জ্ঞ ম প, দ প ম জ্ঞ ঋ সা',
    arohaDisplay: 'S r g m P d n S\'',
    avarohaDisplay: 'S\' n d P m g r S',
    arohaBengali: 'সা ঋ জ্ঞ ম প দ ণ সা\'',
    avarohaBengali: 'সা\' ণ দ প ম জ্ঞ ঋ সা',
    description: 'Supreme morning and concluding raga characterized by all four Komal swaras (Re, Ga, Dha, Ni).',
  },
  'desh': {
    id: 'desh',
    name: 'Raag Desh',
    bengaliName: 'রাগ দেশ',
    thaat: 'Kafi Thaat',
    thaatBengali: 'কাফি ঠাট',
    timeOfDay: 'Late evening / Monsoon season',
    vadi: 'Re',
    samvadi: 'Pa',
    vadiBengali: 'রে (র)',
    samvadiBengali: 'পা (প)',
    jati: 'Audav-Sampurna (5 notes ascent, 7 notes descent)',
    arohaSwaras: ['Sa', 'Re', 'Ma', 'Pa', 'Ni', 'Sa'], // Ga and Dha omitted in ascent; Shuddha Ni in ascent
    avarohaSwaras: ['Sa', 'Komal-Ni', 'Dha', 'Pa', 'Ma', 'Ga', 'Re', 'Sa'], // Komal Ni in descent!
    allAllowedSwaras: ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni', 'Komal-Ni'],
    varjitAroha: ['Ga', 'Komal-Ga', 'Dha', 'Komal-Dha'],
    pakad: 'R m P N S\', R\' n D P, m G R S',
    pakadBengali: 'র ম প ন সা\', র\' ণ ধ প, ম গ র সা',
    arohaDisplay: 'S R m P N S\'',
    avarohaDisplay: 'S\' n D P m G R S',
    arohaBengali: 'সা র ম প ন সা\'',
    avarohaBengali: 'সা\' ণ ধ প ম গ র সা',
    description: 'Iconic romantic and patriotic raga (Vande Mataram). Employs Shuddha Ni in ascent and Komal Ni in descent.',
  },
  'bilawal': {
    id: 'bilawal',
    name: 'Raag Bilawal (Alhaiya Bilawal)',
    bengaliName: 'রাগ বিলাবল (আলহাইয়া বিলাবল)',
    thaat: 'Bilawal Thaat',
    thaatBengali: 'বিলাবল ঠাট',
    timeOfDay: 'Morning (First prahar of day)',
    vadi: 'Dha',
    samvadi: 'Ga',
    vadiBengali: 'ধা (ধ)',
    samvadiBengali: 'গা (গ)',
    jati: 'Shadav-Sampurna',
    arohaSwaras: ['Sa', 'Re', 'Ga', 'Pa', 'Dha', 'Ni', 'Sa'], // Ma often skipped in strict ascent
    avarohaSwaras: ['Sa', 'Ni', 'Dha', 'Pa', 'Ma', 'Ga', 'Re', 'Sa'],
    allAllowedSwaras: ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'],
    pakad: 'G R G P, D n D P, M G, M R, S',
    pakadBengali: 'গ র গ প, ধ ণ ধ প, ম গ, ম র, সা',
    arohaDisplay: 'S R G P D N S\'',
    avarohaDisplay: 'S\' N D P M G R S',
    arohaBengali: 'সা র গ প ধ ন সা\'',
    avarohaBengali: 'সা\' ন ধ প ম গ র সা',
    description: 'The standard shuddha major scale of Hindustani classical music with all natural notes.',
  },
  'asavari': {
    id: 'asavari',
    name: 'Raag Asavari',
    bengaliName: 'রাগ আসাবরী',
    thaat: 'Asavari Thaat',
    thaatBengali: 'আসাবরী ঠাট',
    timeOfDay: 'Morning (Second prahar of day)',
    vadi: 'Komal-Dha',
    samvadi: 'Komal-Ga',
    vadiBengali: 'কোমল ধা (দ)',
    samvadiBengali: 'কোমল গা (জ্ঞ)',
    jati: 'Audav-Sampurna (Ga and Ni omitted in ascent)',
    arohaSwaras: ['Sa', 'Re', 'Ma', 'Pa', 'Komal-Dha', 'Sa'], // Ga and Ni varjit in ascent
    avarohaSwaras: ['Sa', 'Komal-Ni', 'Komal-Dha', 'Pa', 'Ma', 'Komal-Ga', 'Re', 'Sa'],
    allAllowedSwaras: ['Sa', 'Re', 'Komal-Ga', 'Ma', 'Pa', 'Komal-Dha', 'Komal-Ni'],
    varjitAroha: ['Komal-Ga', 'Ga', 'Komal-Ni', 'Ni'],
    pakad: 'R m P d, m P, d m P, g, R S',
    pakadBengali: 'র ম প দ, ম প, দ ম প, জ্ঞ, র সা',
    arohaDisplay: 'S R m P d S\'',
    avarohaDisplay: 'S\' n d P m g R S',
    arohaBengali: 'সা র ম প দ সা\'',
    avarohaBengali: 'সা\' ণ দ প ম জ্ঞ র সা',
    description: 'Soulful morning minor scale raga featuring Komal Ga, Komal Dha, and Komal Ni. Ga and Ni are omitted in ascent.',
  },
  'bhupali': {
    id: 'bhupali',
    name: 'Raag Bhupali (Bhoop)',
    bengaliName: 'রাগ ভূপালী (ভূপ)',
    thaat: 'Kalyan Thaat',
    thaatBengali: 'কল্যাণ ঠাট',
    timeOfDay: 'First prahar of night',
    vadi: 'Ga',
    samvadi: 'Dha',
    vadiBengali: 'গা (গ)',
    samvadiBengali: 'ধা (ধ)',
    jati: 'Audav-Audav (Pentatonic: 5 notes ascent and descent)',
    arohaSwaras: ['Sa', 'Re', 'Ga', 'Pa', 'Dha', 'Sa'],
    avarohaSwaras: ['Sa', 'Dha', 'Pa', 'Ga', 'Re', 'Sa'],
    allAllowedSwaras: ['Sa', 'Re', 'Ga', 'Pa', 'Dha'],
    varjitAroha: ['Ma', 'Teevra-Ma', 'Ni', 'Komal-Ni'],
    varjitAvaroha: ['Ma', 'Teevra-Ma', 'Ni', 'Komal-Ni'],
    pakad: 'G R S .D S R G, P G, D P G R S',
    pakadBengali: 'গ র সা .ধ সা র গ, প গ, ধ প গ র সা',
    arohaDisplay: 'S R G P D S\'',
    avarohaDisplay: 'S\' D P G R S',
    arohaBengali: 'সা র গ প ধ সা\'',
    avarohaBengali: 'সা\' ধ প গ র সা',
    description: 'Pure pentatonic raga (Major Pentatonic). Completely strictly omits Ma and Ni in both ascent and descent.',
  },
  'khamaj': {
    id: 'khamaj',
    name: 'Raag Khamaj',
    bengaliName: 'রাগ খাম্বাজ',
    thaat: 'Khamaj Thaat',
    thaatBengali: 'খাম্বাজ ঠাট',
    timeOfDay: 'Late evening / Night',
    vadi: 'Ga',
    samvadi: 'Ni',
    vadiBengali: 'গা (গ)',
    samvadiBengali: 'নি (ন)',
    jati: 'Shadav-Sampurna (Re omitted in ascent)',
    arohaSwaras: ['Sa', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni', 'Sa'], // Re omitted in ascent; Shuddha Ni in ascent
    avarohaSwaras: ['Sa', 'Komal-Ni', 'Dha', 'Pa', 'Ma', 'Ga', 'Re', 'Sa'], // Komal Ni in descent
    allAllowedSwaras: ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni', 'Komal-Ni'],
    varjitAroha: ['Re', 'Komal-Re'],
    pakad: 'G M P D, n D P, M G, R S',
    pakadBengali: 'গ ম প ধ, ণ ধ প, ম গ, র সা',
    arohaDisplay: 'S G M P D N S\'',
    avarohaDisplay: 'S\' n D P M G R S',
    arohaBengali: 'সা গ ম প ধ ন সা\'',
    avarohaBengali: 'সা\' ণ ধ প ম গ র সা',
    description: 'Sensuous light classical raga. Uses Shuddha Ni in ascent, Komal Ni in descent, and skips Re in ascent.',
  },
  'kafi': {
    id: 'kafi',
    name: 'Raag Kafi',
    bengaliName: 'রাগ কাফি',
    thaat: 'Kafi Thaat',
    thaatBengali: 'কাফি ঠাট',
    timeOfDay: 'Midnight / Spring / Holi',
    vadi: 'Pa',
    samvadi: 'Sa',
    vadiBengali: 'পা (প)',
    samvadiBengali: 'সা (সা)',
    jati: 'Sampurna-Sampurna',
    arohaSwaras: ['Sa', 'Re', 'Komal-Ga', 'Ma', 'Pa', 'Dha', 'Komal-Ni', 'Sa'],
    avarohaSwaras: ['Sa', 'Komal-Ni', 'Dha', 'Pa', 'Ma', 'Komal-Ga', 'Re', 'Sa'],
    allAllowedSwaras: ['Sa', 'Re', 'Komal-Ga', 'Ma', 'Pa', 'Dha', 'Komal-Ni'],
    pakad: 'S S R R g g M M P',
    pakadBengali: 'সা সা র র জ্ঞ জ্ঞ ম ম প',
    arohaDisplay: 'S R g M P D n S\'',
    avarohaDisplay: 'S\' n D P M g R S',
    arohaBengali: 'সা র জ্ঞ ম প ধ ণ সা\'',
    avarohaBengali: 'সা\' ণ ধ প ম জ্ঞ র সা',
    description: 'Dorian minor mode with Komal Ga and Komal Ni. Celebratory folk and classical raga of springtime.',
  },
  'malkauns': {
    id: 'malkauns',
    name: 'Raag Malkauns',
    bengaliName: 'রাগ মালকোষ',
    thaat: 'Bhairavi Thaat',
    thaatBengali: 'ভৈরবী ঠাট',
    timeOfDay: 'Midnight / Late night',
    vadi: 'Ma',
    samvadi: 'Sa',
    vadiBengali: 'মা (ম)',
    samvadiBengali: 'সা (সা)',
    jati: 'Audav-Audav (Re and Pa are completely varjit)',
    arohaSwaras: ['Sa', 'Komal-Ga', 'Ma', 'Komal-Dha', 'Komal-Ni', 'Sa'],
    avarohaSwaras: ['Sa', 'Komal-Ni', 'Komal-Dha', 'Ma', 'Komal-Ga', 'Sa'],
    allAllowedSwaras: ['Sa', 'Komal-Ga', 'Ma', 'Komal-Dha', 'Komal-Ni'],
    varjitAroha: ['Re', 'Komal-Re', 'Pa'],
    varjitAvaroha: ['Re', 'Komal-Re', 'Pa'],
    pakad: 'g m d n d m, g m, g S',
    pakadBengali: 'জ্ঞ ম দ ণ দ ম, জ্ঞ ম, জ্ঞ সা',
    arohaDisplay: 'S g m d n S\'',
    avarohaDisplay: 'S\' n d m g S',
    arohaBengali: 'সা জ্ঞ ম দ ণ সা\'',
    avarohaBengali: 'সা\' ণ দ ম জ্ঞ সা',
    description: 'Meditative, profound midnight pentatonic raga omitting Re and Pa completely. Uses Komal Ga, Dha, and Ni.',
  },
};

/**
 * Validates a list of notes against a target Raga's standard Aroha, Avaroha, and allowed swaras.
 */
export function validateCompositionAgainstRaga(
  notes: NotationNote[],
  ragaIdOrName: string
): RagaValidationResult {
  // Normalize raga key
  const normalizedKey = ragaIdOrName.toLowerCase().replace(/[^a-z]/g, '');
  let raga = RAGA_DATABASE[normalizedKey];

  // Try matching by substring if exact key not found
  if (!raga) {
    for (const [key, def] of Object.entries(RAGA_DATABASE)) {
      if (normalizedKey.includes(key) || def.name.toLowerCase().includes(normalizedKey)) {
        raga = def;
        break;
      }
    }
  }

  // Fallback to Bilawal if not recognized
  if (!raga) {
    raga = RAGA_DATABASE['bilawal'];
  }

  const violations: RagaViolation[] = [];
  const presentSwarasSet = new Set<SwaraName>();

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    const swara = note.swara;
    presentSwarasSet.add(swara);

    // Determine melodic direction relative to previous/next note
    let direction: 'ascent' | 'descent' | 'neutral' = 'neutral';
    if (i > 0) {
      if (note.pitch > notes[i - 1].pitch) direction = 'ascent';
      else if (note.pitch < notes[i - 1].pitch) direction = 'descent';
    }

    // 1. Check if note is in general allowed swaras
    if (!raga.allAllowedSwaras.includes(swara)) {
      const suggestion = findNearestAllowedSwara(swara, raga.allAllowedSwaras);
      const sugBengali = BENGALI_SWARA_MAP[suggestion]?.name || suggestion;
      violations.push({
        noteIndex: i,
        noteId: note.id,
        swara,
        bengaliSwara: BENGALI_SWARA_MAP[swara]?.name || swara,
        direction,
        reason: `${swara} is not permitted in ${raga.name}. Allowed: ${raga.arohaDisplay}`,
        suggestion,
        suggestionBengali: sugBengali,
      });
      continue;
    }

    // 2. Check direction-specific rules (e.g. Desh or Khamaj where Ni is Shuddha ascending and Komal descending)
    if (raga.id === 'desh' || raga.id === 'khamaj') {
      if (direction === 'ascent' && swara === 'Komal-Ni') {
        violations.push({
          noteIndex: i,
          noteId: note.id,
          swara,
          bengaliSwara: BENGALI_SWARA_MAP[swara]?.name || swara,
          direction: 'ascent',
          reason: `Ascending phrase in ${raga.name} requires Shuddha Ni (N), not Komal Ni (n).`,
          suggestion: 'Ni',
          suggestionBengali: 'শুদ্ধ নি (ন)',
        });
      } else if (direction === 'descent' && swara === 'Ni') {
        violations.push({
          noteIndex: i,
          noteId: note.id,
          swara,
          bengaliSwara: BENGALI_SWARA_MAP[swara]?.name || swara,
          direction: 'descent',
          reason: `Descending phrase in ${raga.name} requires Komal Ni (n / ণ), not Shuddha Ni (N).`,
          suggestion: 'Komal-Ni',
          suggestionBengali: 'কোমল নি (ণ)',
        });
      }
    }

    // 3. Check varjit (omitted) swaras in ascent/descent
    if (direction === 'ascent' && raga.varjitAroha && raga.varjitAroha.includes(swara)) {
      const suggestion = findNearestAllowedSwara(swara, raga.arohaSwaras);
      violations.push({
        noteIndex: i,
        noteId: note.id,
        swara,
        bengaliSwara: BENGALI_SWARA_MAP[swara]?.name || swara,
        direction: 'ascent',
        reason: `${swara} is Varjit (strictly omitted) in the Aroha (ascent) of ${raga.name}.`,
        suggestion,
        suggestionBengali: BENGALI_SWARA_MAP[suggestion]?.name || suggestion,
      });
    } else if (direction === 'descent' && raga.varjitAvaroha && raga.varjitAvaroha.includes(swara)) {
      const suggestion = findNearestAllowedSwara(swara, raga.avarohaSwaras);
      violations.push({
        noteIndex: i,
        noteId: note.id,
        swara,
        bengaliSwara: BENGALI_SWARA_MAP[swara]?.name || swara,
        direction: 'descent',
        reason: `${swara} is Varjit (strictly omitted) in the Avaroha (descent) of ${raga.name}.`,
        suggestion,
        suggestionBengali: BENGALI_SWARA_MAP[suggestion]?.name || suggestion,
      });
    }
  }

  const totalNotes = notes.length;
  const violationNoteIndices = new Set(violations.map((v) => v.noteIndex));
  const conformingCount = Math.max(0, totalNotes - violationNoteIndices.size);
  const conformancePercentage = totalNotes > 0 ? Math.round((conformingCount / totalNotes) * 100) : 100;

  // Check which core swaras of this raga are missing from composition
  const missingCoreSwaras = raga.allAllowedSwaras.filter((s) => !presentSwarasSet.has(s));

  return {
    raga,
    isValid: violations.length === 0,
    conformancePercentage,
    totalNotes,
    conformingCount,
    violations,
    presentSwaras: Array.from(presentSwarasSet),
    missingCoreSwaras,
  };
}

/**
 * Finds the nearest musically valid swara in an allowed list.
 */
function findNearestAllowedSwara(target: SwaraName, allowed: SwaraName[]): SwaraName {
  const baseOrder: SwaraName[] = [
    'Sa', 'Komal-Re', 'Re', 'Komal-Ga', 'Ga',
    'Ma', 'Teevra-Ma', 'Pa', 'Komal-Dha', 'Dha',
    'Komal-Ni', 'Ni',
  ];

  const targetIdx = baseOrder.indexOf(target);
  let closest = allowed[0] || 'Sa';
  let minDiff = 999;

  for (const candidate of allowed) {
    const candIdx = baseOrder.indexOf(candidate);
    const diff = Math.abs(candIdx - targetIdx);
    if (diff < minDiff) {
      minDiff = diff;
      closest = candidate;
    }
  }

  return closest;
}

export type TransposeMode = 'key' | 'melody';

export interface RagaTransposeResult {
  notes: NotationNote[];
  newRootKey: string;
  raga: RagaDefinition;
  snappedCount: number;
  conformancePercentage: number;
}

/**
 * Resolves a RagaDefinition from an optional ragaId or thaat hint.
 */
export function resolveRagaDefinition(ragaIdOrThaat?: string): RagaDefinition {
  if (!ragaIdOrThaat) return RAGA_DATABASE['bilawal'];
  const normalizedKey = ragaIdOrThaat.toLowerCase().replace(/[^a-z]/g, '');
  if (RAGA_DATABASE[normalizedKey]) return RAGA_DATABASE[normalizedKey];

  for (const [key, def] of Object.entries(RAGA_DATABASE)) {
    if (normalizedKey.includes(key) || def.name.toLowerCase().includes(normalizedKey)) {
      return def;
    }
  }
  if (normalizedKey.includes('asavari') || normalizedKey.includes('minor')) {
    return RAGA_DATABASE['asavari'];
  }
  return RAGA_DATABASE['bilawal'];
}

/**
 * Transposes an entire song sequence by a selected number of semitones while maintaining Raga logic.
 *
 * - mode = 'key' (Movable-Sa): Shifts the rootKey (Sa) and all guitar chords by `semitones`
 *   while preserving every relative Swara degree and 100% of the Raga's Aroha/Avaroha structure,
 *   recalculating guitar fret positions and Western note names for the new key.
 * - mode = 'melody' (Swara Shift): Shifts each note's relative pitch by `semitones` (-12..+12),
 *   and when `maintainRaga` is true, snaps any out-of-raga or Varjit swaras to the nearest valid
 *   swara respecting Aroha (ascent) and Avaroha (descent) direction rules.
 */
export function transposeNotesWithRagaLogic(
  notes: NotationNote[],
  semitones: number,
  currentRootKey: string,
  ragaIdOrThaat: string | undefined,
  mode: TransposeMode = 'key',
  maintainRaga: boolean = true
): RagaTransposeResult {
  const raga = resolveRagaDefinition(ragaIdOrThaat);

  if (mode === 'key') {
    const newRootKey = transposeRootKey(currentRootKey, semitones);
    const transposedNotes = notes.map((note) => {
      const nextChord = note.chord ? transposeChordSymbol(note.chord, semitones) : undefined;
      return createNotationNote(
        note.id,
        note.swara,
        note.octave,
        note.octaveOffset,
        note.duration,
        note.lyrics,
        nextChord,
        newRootKey
      );
    });
    const validation = validateCompositionAgainstRaga(transposedNotes, raga.id);
    return {
      notes: transposedNotes,
      newRootKey,
      raga,
      snappedCount: 0,
      conformancePercentage: validation.conformancePercentage,
    };
  }

  // Melody pitch shift mode
  let snappedCount = 0;
  const shiftedNotes: NotationNote[] = [];

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    const targetPitch = note.pitch + semitones;
    const mapped = pitchToSwara(targetPitch);
    let finalSwara = mapped.swara;

    if (maintainRaga) {
      let direction: 'ascent' | 'descent' | 'neutral' = 'neutral';
      if (i > 0) {
        const prevPitch = shiftedNotes[i - 1].pitch;
        if (targetPitch > prevPitch) direction = 'ascent';
        else if (targetPitch < prevPitch) direction = 'descent';
      }

      // 1. Directional rules for Desh / Khamaj
      if ((raga.id === 'desh' || raga.id === 'khamaj') && direction === 'ascent' && finalSwara === 'Komal-Ni') {
        finalSwara = 'Ni';
        snappedCount++;
      } else if ((raga.id === 'desh' || raga.id === 'khamaj') && direction === 'descent' && finalSwara === 'Ni') {
        finalSwara = 'Komal-Ni';
        snappedCount++;
      } else if (direction === 'ascent' && raga.varjitAroha?.includes(finalSwara)) {
        finalSwara = findNearestAllowedSwara(finalSwara, raga.arohaSwaras);
        snappedCount++;
      } else if (direction === 'descent' && raga.varjitAvaroha?.includes(finalSwara)) {
        finalSwara = findNearestAllowedSwara(finalSwara, raga.avarohaSwaras);
        snappedCount++;
      } else if (!raga.allAllowedSwaras.includes(finalSwara)) {
        const allowedPool =
          direction === 'ascent'
            ? raga.arohaSwaras
            : direction === 'descent'
            ? raga.avarohaSwaras
            : raga.allAllowedSwaras;
        finalSwara = findNearestAllowedSwara(finalSwara, allowedPool);
        snappedCount++;
      }
    }

    const nextChord = note.chord ? transposeChordSymbol(note.chord, semitones) : undefined;
    shiftedNotes.push(
      createNotationNote(
        note.id,
        finalSwara,
        mapped.octave,
        mapped.octaveOffset,
        note.duration,
        note.lyrics,
        nextChord,
        currentRootKey
      )
    );
  }

  const validation = validateCompositionAgainstRaga(shiftedNotes, raga.id);
  return {
    notes: shiftedNotes,
    newRootKey: currentRootKey,
    raga,
    snappedCount,
    conformancePercentage: validation.conformancePercentage,
  };
}

