/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SwaraName =
  | 'Sa'
  | 'Komal-Re'
  | 'Re'
  | 'Komal-Ga'
  | 'Ga'
  | 'Ma'
  | 'Teevra-Ma'
  | 'Pa'
  | 'Komal-Dha'
  | 'Dha'
  | 'Komal-Ni'
  | 'Ni';

export type OctaveName = 'Ati-Mandra' | 'Mandra' | 'Madhya' | 'Taar' | 'Ati-Taar';

export type ThaatType = 'Bilawal' | 'Asavari';

export interface GuitarPosition {
  stringNumber: number; // 1 (High E) to 6 (Low E)
  fret: number;         // 0 to 15
  noteName: string;     // e.g. "C4", "G3"
}

export interface NotationNote {
  id: string;
  swara: SwaraName;
  bengaliSwara: string;    // e.g. "সা", "কোমল রে", "পা"
  bengaliSymbol: string;   // e.g. "সা", "ঋ", "র", "জ্ঞ", "গ", "ম", "হ্ম", "প", "দ", "ধ", "ণ", "ন"
  octave: OctaveName;
  octaveOffset: number;
  pitch: number;           // strict integer value relative to Sa=0
  duration: number;        // in beats, e.g. 1 = quarter note
  lyrics?: string;
  chord?: string;
  guitarNote?: string;     // e.g. "C4", "E4", "G4"
  guitarPosition?: GuitarPosition;
  section?: string;        // e.g. "Sthayi / Chorus", "Verse 1", "Antara"
}

export interface SongTranscription {
  id: string;
  title: string;
  titleBengali?: string;
  artistOrSource?: string;
  thaat: string;
  timeSignature: string;
  tempo: number;
  rootKey: string;
  description?: string;
  notes: NotationNote[];
}

/**
 * Standard relative pitch mappings (Chromatic Bilawal / Universal 12-semitone base):
 * Sa = 0
 * Komal-Re / Koma-Re = 1
 * Re = 2
 * Komal-Ga = 3
 * Ga = 4
 * Ma = 5
 * Teevra-Ma = 6
 * Pa = 7
 * Komal-Dha = 8
 * Dha = 9
 * Komal-Ni = 10
 * Ni = 11
 */
export const BASE_SWARA_VALUES: Record<SwaraName, number> = {
  'Sa': 0,
  'Komal-Re': 1,
  'Re': 2,
  'Komal-Ga': 3,
  'Ga': 4,
  'Ma': 5,
  'Teevra-Ma': 6,
  'Pa': 7,
  'Komal-Dha': 8,
  'Dha': 9,
  'Komal-Ni': 10,
  'Ni': 11,
};

/**
 * Asavari Thaat (Natural Minor / Aeolian scale) characteristic swaras:
 * Sa (0), Shuddha Re (2), Komal Ga (3), Shuddha Ma (5), Pa (7), Komal Dha (8), Komal Ni (10).
 */
export const ASAVARI_SCALE_SWARAS: SwaraName[] = [
  'Sa',
  'Re',
  'Komal-Ga',
  'Ma',
  'Pa',
  'Komal-Dha',
  'Komal-Ni',
];

export const BILAWAL_SCALE_SWARAS: SwaraName[] = [
  'Sa',
  'Re',
  'Ga',
  'Ma',
  'Pa',
  'Dha',
  'Ni',
];

export const SWARA_LIST: SwaraName[] = [
  'Sa',
  'Komal-Re',
  'Re',
  'Komal-Ga',
  'Ga',
  'Ma',
  'Teevra-Ma',
  'Pa',
  'Komal-Dha',
  'Dha',
  'Komal-Ni',
  'Ni',
];

export const BENGALI_SWARA_MAP: Record<
  SwaraName,
  {
    name: string;
    symbol: string;
    abbreviation: string;
    nature: string;
  }
> = {
  'Sa': { name: 'সা (ষড়জ)', symbol: 'সা', abbreviation: 'সা', nature: 'অচল' },
  'Komal-Re': { name: 'কোমল রে (ঋষভ)', symbol: 'ঋ', abbreviation: 'রে♭', nature: 'কোমল' },
  'Re': { name: 'শুদ্ধ রে (ঋষভ)', symbol: 'র', abbreviation: 'রে', nature: 'শুদ্ধ' },
  'Komal-Ga': { name: 'কোমল গা (গান্ধার)', symbol: 'জ্ঞ', abbreviation: 'গা♭', nature: 'কোমল' },
  'Ga': { name: 'শুদ্ধ গা (গান্ধার)', symbol: 'গ', abbreviation: 'গা', nature: 'শুদ্ধ' },
  'Ma': { name: 'শুদ্ধ মা (মধ্যম)', symbol: 'ম', abbreviation: 'মা', nature: 'শুদ্ধ' },
  'Teevra-Ma': { name: 'তীব্র / কড়ি মা', symbol: 'হ্ম', abbreviation: 'মা♯', nature: 'তীব্র' },
  'Pa': { name: 'পা (পঞ্চম)', symbol: 'প', abbreviation: 'পা', nature: 'অচল' },
  'Komal-Dha': { name: 'কোমল ধা (ধৈবত)', symbol: 'দ', abbreviation: 'ধা♭', nature: 'কোমল' },
  'Dha': { name: 'শুদ্ধ ধা (ধৈবত)', symbol: 'ধ', abbreviation: 'ধা', nature: 'শুদ্ধ' },
  'Komal-Ni': { name: 'কোমল নি (নিষাদ)', symbol: 'ণ', abbreviation: 'নি♭', nature: 'কোমল' },
  'Ni': { name: 'শুদ্ধ নি (নিষাদ)', symbol: 'ন', abbreviation: 'নি', nature: 'শুদ্ধ' },
};

export const SWARA_INFO: Record<
  SwaraName,
  {
    symbol: string;
    bengali: string;
    bengaliSymbol: string;
    westernEquivalent: string;
    nature: 'Shuddha' | 'Komal' | 'Teevra' | 'Achala';
    hindustaniSymbol: string;
  }
> = {
  'Sa': { symbol: 'S', bengali: 'সা', bengaliSymbol: 'সা', westernEquivalent: 'Tonic (1 / Do)', nature: 'Achala', hindustaniSymbol: 'S' },
  'Komal-Re': { symbol: 'r', bengali: 'কোমল রে', bengaliSymbol: 'ঋ', westernEquivalent: 'Minor 2nd (♭2 / Ra)', nature: 'Komal', hindustaniSymbol: '<u>R</u>' },
  'Re': { symbol: 'R', bengali: 'রে', bengaliSymbol: 'র', westernEquivalent: 'Major 2nd (2 / Re)', nature: 'Shuddha', hindustaniSymbol: 'R' },
  'Komal-Ga': { symbol: 'g', bengali: 'কোমল গা', bengaliSymbol: 'জ্ঞ', westernEquivalent: 'Minor 3rd (♭3 / Me)', nature: 'Komal', hindustaniSymbol: '<u>G</u>' },
  'Ga': { symbol: 'G', bengali: 'গা', bengaliSymbol: 'গ', westernEquivalent: 'Major 3rd (3 / Mi)', nature: 'Shuddha', hindustaniSymbol: 'G' },
  'Ma': { symbol: 'm', bengali: 'মা', bengaliSymbol: 'ম', westernEquivalent: 'Perfect 4th (4 / Fa)', nature: 'Shuddha', hindustaniSymbol: 'm' },
  'Teevra-Ma': { symbol: "M'", bengali: 'তীব্র মা (কড়ি)', bengaliSymbol: 'হ্ম', westernEquivalent: 'Augmented 4th (♯4 / Fi)', nature: 'Teevra', hindustaniSymbol: "M'" },
  'Pa': { symbol: 'P', bengali: 'পা', bengaliSymbol: 'প', westernEquivalent: 'Perfect 5th (5 / Sol)', nature: 'Achala', hindustaniSymbol: 'P' },
  'Komal-Dha': { symbol: 'd', bengali: 'কোমল ধা', bengaliSymbol: 'দ', westernEquivalent: 'Minor 6th (♭6 / Le)', nature: 'Komal', hindustaniSymbol: '<u>D</u>' },
  'Dha': { symbol: 'D', bengali: 'ধা', bengaliSymbol: 'ধ', westernEquivalent: 'Major 6th (6 / La)', nature: 'Shuddha', hindustaniSymbol: 'D' },
  'Komal-Ni': { symbol: 'n', bengali: 'কোমল নি', bengaliSymbol: 'ণ', westernEquivalent: 'Minor 7th (♭7 / Te)', nature: 'Komal', hindustaniSymbol: '<u>N</u>' },
  'Ni': { symbol: 'N', bengali: 'নি', bengaliSymbol: 'ন', westernEquivalent: 'Major 7th (7 / Ti)', nature: 'Shuddha', hindustaniSymbol: 'N' },
};

export const OCTAVE_OFFSETS: Record<OctaveName, number> = {
  'Ati-Mandra': -2,
  'Mandra': -1,
  'Madhya': 0,
  'Taar': 1,
  'Ati-Taar': 2,
};

export const CHROMATIC_NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const GUITAR_TUNING_MIDI = [
  { stringNumber: 1, name: 'E4', midi: 64 },
  { stringNumber: 2, name: 'B3', midi: 59 },
  { stringNumber: 3, name: 'G3', midi: 55 },
  { stringNumber: 4, name: 'D3', midi: 50 },
  { stringNumber: 5, name: 'A2', midi: 45 },
  { stringNumber: 6, name: 'E2', midi: 40 },
];

/**
 * Normalizes user input strings to recognized canonical SwaraName.
 */
export function normalizeSwaraName(input: string): SwaraName {
  const clean = input.trim();
  const lower = clean.toLowerCase();

  // Bengali script checks
  if (clean === 'সা' || clean === 'স') return 'Sa';
  if (clean === 'ঋ' || clean.includes('কোমল রে') || clean === 'রে♭') return 'Komal-Re';
  if (clean === 'র' || clean === 'রে' || clean.includes('শুদ্ধ রে')) return 'Re';
  if (clean === 'জ্ঞ' || clean.includes('কোমল গা') || clean === 'গা♭') return 'Komal-Ga';
  if (clean === 'গ' || clean === 'গা' || clean.includes('শুদ্ধ গা')) return 'Ga';
  if (clean === 'হ্ম' || clean.includes('তীব্র মা') || clean.includes('কড়ি মা') || clean === 'মা♯') return 'Teevra-Ma';
  if (clean === 'ম' || clean === 'মা' || clean.includes('শুদ্ধ মা')) return 'Ma';
  if (clean === 'প' || clean === 'পা') return 'Pa';
  if (clean === 'দ' || clean.includes('কোমল ধা') || clean === 'ধা♭') return 'Komal-Dha';
  if (clean === 'ধ' || clean === 'ধা' || clean.includes('শুদ্ধ ধা')) return 'Dha';
  if (clean === 'ণ' || clean.includes('কোমল নি') || clean === 'নি♭') return 'Komal-Ni';
  if (clean === 'ন' || clean === 'নি' || clean.includes('শুদ্ধ নি')) return 'Ni';

  if (/^koma[l]?-?re$/i.test(clean) || lower === 'r' || lower === 'flat-re' || lower === 'reb' || lower === 'ra') {
    return 'Komal-Re';
  }
  if (/^re$/i.test(clean) || clean === 'R' || lower === 'shuddha-re') {
    return 'Re';
  }
  if (/^koma[l]?-?ga$/i.test(clean) || lower === 'g' || lower === 'flat-ga' || lower === 'gab' || lower === 'me') {
    return 'Komal-Ga';
  }
  if (/^ga$/i.test(clean) || clean === 'G' || lower === 'shuddha-ga') {
    return 'Ga';
  }
  if (/^teevra-?ma$/i.test(clean) || clean === "M'" || clean === 'M#' || clean === 'tM' || clean === 'M' || lower === 'sharp-ma' || lower === 'fi') {
    return 'Teevra-Ma';
  }
  if (/^ma$/i.test(clean) || clean === 'm' || lower === 'shuddha-ma') {
    return 'Ma';
  }
  if (/^pa$/i.test(clean) || clean === 'P' || clean === 'p' || lower === 'sol') {
    return 'Pa';
  }
  if (/^koma[l]?-?dha$/i.test(clean) || lower === 'd' || lower === 'flat-dha' || lower === 'dhab' || lower === 'le') {
    return 'Komal-Dha';
  }
  if (/^dha$/i.test(clean) || clean === 'D' || lower === 'shuddha-dha') {
    return 'Dha';
  }
  if (/^koma[l]?-?ni$/i.test(clean) || lower === 'n' || lower === 'flat-ni' || lower === 'nib' || lower === 'te') {
    return 'Komal-Ni';
  }
  if (/^ni$/i.test(clean) || clean === 'N' || lower === 'shuddha-ni') {
    return 'Ni';
  }
  if (/^sa$/i.test(clean) || clean === 'S' || clean === 's' || lower === 'do') {
    return 'Sa';
  }

  for (const swara of SWARA_LIST) {
    if (swara.toLowerCase() === lower) return swara;
  }

  return 'Sa';
}

/**
 * Parses octave representation from a number or string.
 */
export function parseOctaveOffset(octave: number | string | undefined): { offset: number; name: OctaveName } {
  if (octave === undefined || octave === null) {
    return { offset: 0, name: 'Madhya' };
  }

  if (typeof octave === 'number') {
    if (octave <= -2) return { offset: -2, name: 'Ati-Mandra' };
    if (octave === -1) return { offset: -1, name: 'Mandra' };
    if (octave === 0) return { offset: 0, name: 'Madhya' };
    if (octave === 1) return { offset: 1, name: 'Taar' };
    return { offset: octave, name: octave >= 2 ? 'Ati-Taar' : 'Madhya' };
  }

  const str = String(octave).trim().toLowerCase();

  if (str.includes('অতি-মন্দ্র') || str.includes('অতি মন্দ্র')) {
    return { offset: -2, name: 'Ati-Mandra' };
  }
  if (str.includes('মন্দ্র') || str.includes('মন্দ্র সপ্তক')) {
    return { offset: -1, name: 'Mandra' };
  }
  if (str.includes('অতি-তার') || str.includes('অতি তার')) {
    return { offset: 2, name: 'Ati-Taar' };
  }
  if (str.includes('তার') || str.includes('তার সপ্তক')) {
    return { offset: 1, name: 'Taar' };
  }
  if (str.includes('মধ্য') || str.includes('মধ্য সপ্তক')) {
    return { offset: 0, name: 'Madhya' };
  }

  if (str.includes('ati') && (str.includes('mandra') || str.includes('low') || str.includes('-2'))) {
    return { offset: -2, name: 'Ati-Mandra' };
  }
  if (str.includes('mandra') || str.includes('lower') || str === '-1' || str.startsWith('.')) {
    return { offset: -1, name: 'Mandra' };
  }
  if (str.includes('ati') && (str.includes('taar') || str.includes('tar') || str.includes('high') || str.includes('+2'))) {
    return { offset: 2, name: 'Ati-Taar' };
  }
  if (str.includes('taar') || str.includes('tar') || str.includes('higher') || str === '1' || str === '+1' || str.endsWith("'")) {
    return { offset: 1, name: 'Taar' };
  }
  if (str.includes('madhya') || str.includes('middle') || str === '0') {
    return { offset: 0, name: 'Madhya' };
  }

  const parsed = parseInt(str, 10);
  if (!isNaN(parsed)) {
    return parseOctaveOffset(parsed);
  }

  return { offset: 0, name: 'Madhya' };
}

/**
 * IMPLEMENTATION OF PITCH CALCULATION FOR BILAWAL THAAT (MAJOR SCALE):
 * Sa=0, Komal-Re=1, Re=2, Komal-Ga=3, Ga=4, Ma=5, Teevra-Ma=6, Pa=7, Komal-Dha=8, Dha=9, Komal-Ni=10, Ni=11
 * Taar Saptak (+1) add 12; Mandra Saptak (-1) subtract 12.
 */
export function calculatePitch(
  swara: SwaraName | string,
  octave: number | string = 0
): number {
  const normalizedSwara = normalizeSwaraName(swara);
  const baseValue = BASE_SWARA_VALUES[normalizedSwara] ?? 0;
  const { offset } = parseOctaveOffset(octave);
  return baseValue + offset * 12;
}

/**
 * IMPLEMENTATION OF PITCH CALCULATION FOR ASAVARI THAAT (NATURAL MINOR SCALE):
 * 
 * Rules:
 * Sa=0, Komal-Re=1, Re=2, Komal-Ga=3, Ga=4, Ma=5, Teevra-Ma=6, Pa=7, Komal-Dha=8, Dha=9, Komal-Ni=10, Ni=11
 * Octave shifts:
 * Higher octave (Taar Saptak): add 12 to value.
 * Lower octave (Mandra Saptak): subtract 12.
 * Formula: pitch = baseValue + (octaveOffset * 12)
 *
 * In Asavari Thaat (Minor), the primary scale swaras are:
 * - Sa = 0
 * - Re (Shuddha Re) = 2
 * - Komal-Ga = 3
 * - Ma (Shuddha Ma) = 5
 * - Pa = 7
 * - Komal-Dha = 8
 * - Komal-Ni = 10
 *
 * @param swara - Swara name (e.g., 'Sa', 'Re', 'Komal-Ga', 'Ma', 'Pa', 'Komal-Dha', 'Komal-Ni')
 * @param octave - Octave representation (number or string)
 * @returns Calculated integer relative pitch value
 */
export function calculateAsavariPitch(
  swara: SwaraName | string,
  octave: number | string = 0
): number {
  const normalizedSwara = normalizeSwaraName(swara);
  const baseValue = BASE_SWARA_VALUES[normalizedSwara] ?? 0;
  const { offset } = parseOctaveOffset(octave);

  // Exact formula applies universally to Asavari Thaat mapping
  return baseValue + offset * 12;
}

/**
 * Reverse mapping from a relative pitch value (e.g. -12 to 24) back to Swara + Octave
 */
export function pitchToSwara(pitch: number): { swara: SwaraName; octave: OctaveName; octaveOffset: number } {
  const mod12 = ((pitch % 12) + 12) % 12;
  const octaveOffset = Math.floor(pitch / 12);

  const swara = SWARA_LIST[mod12] || 'Sa';
  const octaveName: OctaveName =
    octaveOffset === 0
      ? 'Madhya'
      : octaveOffset === 1
      ? 'Taar'
      : octaveOffset === -1
      ? 'Mandra'
      : octaveOffset > 1
      ? 'Ati-Taar'
      : 'Ati-Mandra';

  return { swara, octave: octaveName, octaveOffset };
}

export function getRootMidi(rootKey: string = 'C'): number {
  const idx = CHROMATIC_NOTES.indexOf(rootKey.toUpperCase());
  if (idx === -1) return 60;
  return 60 + idx;
}

export function midiToNoteName(midi: number): string {
  const noteIndex = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${CHROMATIC_NOTES[noteIndex]}${octave}`;
}

export function pitchToMidiAndNoteName(pitch: number, rootKey: string = 'C'): { midi: number; noteName: string } {
  const rootMidi = getRootMidi(rootKey);
  const midi = rootMidi + pitch;
  const noteName = midiToNoteName(midi);
  return { midi, noteName };
}

export function findGuitarPositionsForMidi(midi: number, maxFret: number = 15): GuitarPosition[] {
  const positions: GuitarPosition[] = [];

  for (const str of GUITAR_TUNING_MIDI) {
    const fret = midi - str.midi;
    if (fret >= 0 && fret <= maxFret) {
      positions.push({
        stringNumber: str.stringNumber,
        fret,
        noteName: midiToNoteName(midi),
      });
    }
  }

  return positions;
}

export function getOptimalGuitarPosition(pitch: number, rootKey: string = 'C'): GuitarPosition | undefined {
  const { midi } = pitchToMidiAndNoteName(pitch, rootKey);
  const allPositions = findGuitarPositionsForMidi(midi, 15);
  if (allPositions.length === 0) return undefined;

  allPositions.sort((a, b) => {
    if (a.fret === 0 && b.fret > 4) return -1;
    if (b.fret === 0 && a.fret > 4) return 1;
    return a.fret - b.fret;
  });

  return allPositions[0];
}

export const ROOT_KEY_FREQUENCIES: Record<string, number> = {
  'C': 261.63,
  'C#': 277.18,
  'D': 293.66,
  'D#': 311.13,
  'E': 329.63,
  'F': 349.23,
  'F#': 369.99,
  'G': 392.00,
  'G#': 415.30,
  'A': 440.00,
  'A#': 466.16,
  'B': 493.88,
};

export function pitchToFrequency(pitch: number, rootKey: string = 'C'): number {
  const baseFreq = ROOT_KEY_FREQUENCIES[rootKey] || 261.63;
  return baseFreq * Math.pow(2, pitch / 12);
}

/**
 * Converts a measured audio frequency in Hz to relative pitch integer, cents offset, and nearest note.
 */
export function frequencyToPitchInfo(freqHz: number, rootKey: string = 'C'): {
  relativePitch: number;
  nearestSwara: SwaraName;
  octaveOffset: number;
  octaveName: OctaveName;
  cents: number;
  noteName: string;
} {
  const baseFreq = ROOT_KEY_FREQUENCIES[rootKey] || 261.63;
  if (freqHz <= 20) {
    return {
      relativePitch: 0,
      nearestSwara: 'Sa',
      octaveOffset: 0,
      octaveName: 'Madhya',
      cents: 0,
      noteName: `${rootKey}4`,
    };
  }

  // Exact semitone distance from root
  const exactPitch = 12 * (Math.log(freqHz / baseFreq) / Math.LN2);
  const roundedPitch = Math.round(exactPitch);
  const cents = Math.round((exactPitch - roundedPitch) * 100);

  const { swara, octave, octaveOffset } = pitchToSwara(roundedPitch);
  const { noteName } = pitchToMidiAndNoteName(roundedPitch, rootKey);

  return {
    relativePitch: roundedPitch,
    nearestSwara: swara,
    octaveOffset,
    octaveName: octave,
    cents,
    noteName,
  };
}
