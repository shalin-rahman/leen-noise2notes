/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BENGALI_SWARA_MAP,
  CHROMATIC_NOTES,
  GUITAR_TUNING_MIDI,
  NotationNote,
  midiToNoteName,
  pitchToSwara,
} from './swaraCalculator';
import { ChordQuality, StructuredChord, buildStructuredChord } from './chordAnalyzer';

const FLAT_TO_SHARP_MAP: Record<string, string> = {
  DB: 'C#',
  EB: 'D#',
  GB: 'F#',
  AB: 'G#',
  BB: 'A#',
};

export function normalizeKeyToSharp(key: string): string {
  const clean = key.trim().toUpperCase();
  if (FLAT_TO_SHARP_MAP[clean]) return FLAT_TO_SHARP_MAP[clean];
  return CHROMATIC_NOTES.includes(clean) ? clean : 'C';
}

export const WATCH_KEY_LABELS: Array<{ key: string; display: string; short: string }> = [
  { key: 'C', display: 'C', short: 'C' },
  { key: 'C#', display: 'C♯/D♭', short: 'C♯' },
  { key: 'D', display: 'D', short: 'D' },
  { key: 'D#', display: 'D♯/E♭', short: 'E♭' },
  { key: 'E', display: 'E', short: 'E' },
  { key: 'F', display: 'F', short: 'F' },
  { key: 'F#', display: 'F♯/G♭', short: 'F♯' },
  { key: 'G', display: 'G', short: 'G' },
  { key: 'G#', display: 'G♯/A♭', short: 'A♭' },
  { key: 'A', display: 'A', short: 'A' },
  { key: 'A#', display: 'A♯/B♭', short: 'B♭' },
  { key: 'B', display: 'B', short: 'B' },
];

export interface CircleOfFifthsEntry {
  index: number;
  majorLabel: string;
  majorKey: string;
  relativeMinorLabel: string;
  minorKey: string;
  accidentals: string;
  accidentalsDetail: string;
  diatonicRoman: Array<{ roman: string; chord: string; role: string }>;
  progressions: Array<{ name: string; romanLabel: string; chords: string[] }>;
}

export const CIRCLE_OF_FIFTHS: CircleOfFifthsEntry[] = [
  {
    index: 0,
    majorLabel: 'C',
    majorKey: 'C',
    relativeMinorLabel: 'Am',
    minorKey: 'Am',
    accidentals: '0',
    accidentalsDetail: 'No sharps or flats (All white keys)',
    diatonicRoman: [
      { roman: 'I', chord: 'C', role: 'Tonic' },
      { roman: 'ii', chord: 'Dm', role: 'Supertonic' },
      { roman: 'iii', chord: 'Em', role: 'Mediant' },
      { roman: 'IV', chord: 'F', role: 'Subdominant' },
      { roman: 'V', chord: 'G', role: 'Dominant' },
      { roman: 'vi', chord: 'Am', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'Bdim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['C', 'G', 'Am', 'F'] },
      { name: 'Classic Folk', romanLabel: 'I – IV – V – I', chords: ['C', 'F', 'G', 'C'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['Dm7', 'G7', 'Cmaj7'] },
      { name: 'Emotional Minor', romanLabel: 'vi – IV – I – V', chords: ['Am', 'F', 'C', 'G'] },
    ],
  },
  {
    index: 1,
    majorLabel: 'G',
    majorKey: 'G',
    relativeMinorLabel: 'Em',
    minorKey: 'Em',
    accidentals: '1♯',
    accidentalsDetail: '1 Sharp: F♯',
    diatonicRoman: [
      { roman: 'I', chord: 'G', role: 'Tonic' },
      { roman: 'ii', chord: 'Am', role: 'Supertonic' },
      { roman: 'iii', chord: 'Bm', role: 'Mediant' },
      { roman: 'IV', chord: 'C', role: 'Subdominant' },
      { roman: 'V', chord: 'D', role: 'Dominant' },
      { roman: 'vi', chord: 'Em', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'F#dim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['G', 'D', 'Em', 'C'] },
      { name: 'Acoustic Ballad', romanLabel: 'I – IV – V – I', chords: ['G', 'C', 'D', 'G'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['Am7', 'D7', 'Gmaj7'] },
      { name: 'Campfire Minor', romanLabel: 'vi – IV – I – V', chords: ['Em', 'C', 'G', 'D'] },
    ],
  },
  {
    index: 2,
    majorLabel: 'D',
    majorKey: 'D',
    relativeMinorLabel: 'Bm',
    minorKey: 'Bm',
    accidentals: '2♯',
    accidentalsDetail: '2 Sharps: F♯, C♯',
    diatonicRoman: [
      { roman: 'I', chord: 'D', role: 'Tonic' },
      { roman: 'ii', chord: 'Em', role: 'Supertonic' },
      { roman: 'iii', chord: 'F#m', role: 'Mediant' },
      { roman: 'IV', chord: 'G', role: 'Subdominant' },
      { roman: 'V', chord: 'A', role: 'Dominant' },
      { roman: 'vi', chord: 'Bm', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'C#dim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['D', 'A', 'Bm', 'G'] },
      { name: 'Open Strummer', romanLabel: 'I – IV – V – I', chords: ['D', 'G', 'A', 'D'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['Em7', 'A7', 'D'] },
      { name: 'Soulful Minor', romanLabel: 'vi – IV – I – V', chords: ['Bm', 'G', 'D', 'A'] },
    ],
  },
  {
    index: 3,
    majorLabel: 'A',
    majorKey: 'A',
    relativeMinorLabel: 'F♯m',
    minorKey: 'F#m',
    accidentals: '3♯',
    accidentalsDetail: '3 Sharps: F♯, C♯, G♯',
    diatonicRoman: [
      { roman: 'I', chord: 'A', role: 'Tonic' },
      { roman: 'ii', chord: 'Bm', role: 'Supertonic' },
      { roman: 'iii', chord: 'C#m', role: 'Mediant' },
      { roman: 'IV', chord: 'D', role: 'Subdominant' },
      { roman: 'V', chord: 'E', role: 'Dominant' },
      { roman: 'vi', chord: 'F#m', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'G#dim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['A', 'E', 'F#m', 'D'] },
      { name: 'Bluesy Rock', romanLabel: 'I – IV – V – I', chords: ['A', 'D', 'E', 'A'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['Bm7', 'E7', 'A'] },
      { name: 'Minor Drive', romanLabel: 'vi – IV – I – V', chords: ['F#m', 'D', 'A', 'E'] },
    ],
  },
  {
    index: 4,
    majorLabel: 'E',
    majorKey: 'E',
    relativeMinorLabel: 'C♯m',
    minorKey: 'C#m',
    accidentals: '4♯',
    accidentalsDetail: '4 Sharps: F♯, C♯, G♯, D♯',
    diatonicRoman: [
      { roman: 'I', chord: 'E', role: 'Tonic' },
      { roman: 'ii', chord: 'F#m', role: 'Supertonic' },
      { roman: 'iii', chord: 'G#m', role: 'Mediant' },
      { roman: 'IV', chord: 'A', role: 'Subdominant' },
      { roman: 'V', chord: 'B', role: 'Dominant' },
      { roman: 'vi', chord: 'C#m', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'D#dim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['E', 'B', 'C#m', 'A'] },
      { name: 'Acoustic Open', romanLabel: 'I – IV – V – I', chords: ['E', 'A', 'B7', 'E'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['F#m7', 'B7', 'E'] },
      { name: 'Soulful Minor', romanLabel: 'vi – IV – I – V', chords: ['C#m', 'A', 'E', 'B'] },
    ],
  },
  {
    index: 5,
    majorLabel: 'B',
    majorKey: 'B',
    relativeMinorLabel: 'G♯m',
    minorKey: 'G#m',
    accidentals: '5♯',
    accidentalsDetail: '5 Sharps: F♯, C♯, G♯, D♯, A♯',
    diatonicRoman: [
      { roman: 'I', chord: 'B', role: 'Tonic' },
      { roman: 'ii', chord: 'C#m', role: 'Supertonic' },
      { roman: 'iii', chord: 'D#m', role: 'Mediant' },
      { roman: 'IV', chord: 'E', role: 'Subdominant' },
      { roman: 'V', chord: 'F#', role: 'Dominant' },
      { roman: 'vi', chord: 'G#m', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'A#dim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['B', 'F#', 'G#m', 'E'] },
      { name: 'Classic Rock', romanLabel: 'I – IV – V – I', chords: ['B', 'E', 'F#', 'B'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['C#m', 'F#7', 'B'] },
      { name: 'Minor Lift', romanLabel: 'vi – IV – I – V', chords: ['G#m', 'E', 'B', 'F#'] },
    ],
  },
  {
    index: 6,
    majorLabel: 'F♯/G♭',
    majorKey: 'F#',
    relativeMinorLabel: 'D♯m',
    minorKey: 'D#m',
    accidentals: '6♯/6♭',
    accidentalsDetail: '6 Sharps (F♯..E♯) / 6 Flats (B♭..C♭)',
    diatonicRoman: [
      { roman: 'I', chord: 'F#', role: 'Tonic' },
      { roman: 'ii', chord: 'G#m', role: 'Supertonic' },
      { roman: 'iii', chord: 'A#m', role: 'Mediant' },
      { roman: 'IV', chord: 'B', role: 'Subdominant' },
      { roman: 'V', chord: 'C#', role: 'Dominant' },
      { roman: 'vi', chord: 'D#m', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'Fdim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['F#', 'C#', 'D#m', 'B'] },
      { name: 'Barre Power', romanLabel: 'I – IV – V – I', chords: ['F#', 'B', 'C#', 'F#'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['G#m', 'C#7', 'F#'] },
      { name: 'Soulful Minor', romanLabel: 'vi – IV – I – V', chords: ['D#m', 'B', 'F#', 'C#'] },
    ],
  },
  {
    index: 7,
    majorLabel: 'D♭',
    majorKey: 'C#',
    relativeMinorLabel: 'B♭m',
    minorKey: 'Bbm',
    accidentals: '5♭',
    accidentalsDetail: '5 Flats: B♭, E♭, A♭, D♭, G♭',
    diatonicRoman: [
      { roman: 'I', chord: 'Db', role: 'Tonic' },
      { roman: 'ii', chord: 'Ebm', role: 'Supertonic' },
      { roman: 'iii', chord: 'Fm', role: 'Mediant' },
      { roman: 'IV', chord: 'Gb', role: 'Subdominant' },
      { roman: 'V', chord: 'Ab', role: 'Dominant' },
      { roman: 'vi', chord: 'Bbm', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'Cdim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['Db', 'Ab', 'Bbm', 'Gb'] },
      { name: 'Warm Ballad', romanLabel: 'I – IV – V – I', chords: ['Db', 'Gb', 'Ab', 'Db'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['Ebm', 'Ab', 'Db'] },
      { name: 'Soulful Minor', romanLabel: 'vi – IV – I – V', chords: ['Bbm', 'Gb', 'Db', 'Ab'] },
    ],
  },
  {
    index: 8,
    majorLabel: 'A♭',
    majorKey: 'G#',
    relativeMinorLabel: 'Fm',
    minorKey: 'Fm',
    accidentals: '4♭',
    accidentalsDetail: '4 Flats: B♭, E♭, A♭, D♭',
    diatonicRoman: [
      { roman: 'I', chord: 'Ab', role: 'Tonic' },
      { roman: 'ii', chord: 'Bbm', role: 'Supertonic' },
      { roman: 'iii', chord: 'Cm', role: 'Mediant' },
      { roman: 'IV', chord: 'Db', role: 'Subdominant' },
      { roman: 'V', chord: 'Eb', role: 'Dominant' },
      { roman: 'vi', chord: 'Fm', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'Gdim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['Ab', 'Eb', 'Fm', 'Db'] },
      { name: 'Gospel Sway', romanLabel: 'I – IV – V – I', chords: ['Ab', 'Db', 'Eb', 'Ab'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['Bbm', 'Eb', 'Ab'] },
      { name: 'Soulful Minor', romanLabel: 'vi – IV – I – V', chords: ['Fm', 'Db', 'Ab', 'Eb'] },
    ],
  },
  {
    index: 9,
    majorLabel: 'E♭',
    majorKey: 'D#',
    relativeMinorLabel: 'Cm',
    minorKey: 'Cm',
    accidentals: '3♭',
    accidentalsDetail: '3 Flats: B♭, E♭, A♭',
    diatonicRoman: [
      { roman: 'I', chord: 'Eb', role: 'Tonic' },
      { roman: 'ii', chord: 'Fm', role: 'Supertonic' },
      { roman: 'iii', chord: 'Gm', role: 'Mediant' },
      { roman: 'IV', chord: 'Ab', role: 'Subdominant' },
      { roman: 'V', chord: 'Bb', role: 'Dominant' },
      { roman: 'vi', chord: 'Cm', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'Ddim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['Eb', 'Bb', 'Cm', 'Ab'] },
      { name: 'Ballad Classic', romanLabel: 'I – IV – V – I', chords: ['Eb', 'Ab', 'Bb', 'Eb'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['Fm7', 'Bb', 'Eb'] },
      { name: 'Minor Anthem', romanLabel: 'vi – IV – I – V', chords: ['Cm', 'Ab', 'Eb', 'Bb'] },
    ],
  },
  {
    index: 10,
    majorLabel: 'B♭',
    majorKey: 'A#',
    relativeMinorLabel: 'Gm',
    minorKey: 'Gm',
    accidentals: '2♭',
    accidentalsDetail: '2 Flats: B♭, E♭',
    diatonicRoman: [
      { roman: 'I', chord: 'Bb', role: 'Tonic' },
      { roman: 'ii', chord: 'Cm', role: 'Supertonic' },
      { roman: 'iii', chord: 'Dm', role: 'Mediant' },
      { roman: 'IV', chord: 'Eb', role: 'Subdominant' },
      { roman: 'V', chord: 'F', role: 'Dominant' },
      { roman: 'vi', chord: 'Gm', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'Adim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['Bb', 'F', 'Gm', 'Eb'] },
      { name: 'Folk Blues', romanLabel: 'I – IV – V – I', chords: ['Bb', 'Eb', 'F', 'Bb'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['Cm7', 'F7', 'Bb'] },
      { name: 'Soulful Minor', romanLabel: 'vi – IV – I – V', chords: ['Gm', 'Eb', 'Bb', 'F'] },
    ],
  },
  {
    index: 11,
    majorLabel: 'F',
    majorKey: 'F',
    relativeMinorLabel: 'Dm',
    minorKey: 'Dm',
    accidentals: '1♭',
    accidentalsDetail: '1 Flat: B♭',
    diatonicRoman: [
      { roman: 'I', chord: 'F', role: 'Tonic' },
      { roman: 'ii', chord: 'Gm', role: 'Supertonic' },
      { roman: 'iii', chord: 'Am', role: 'Mediant' },
      { roman: 'IV', chord: 'Bb', role: 'Subdominant' },
      { roman: 'V', chord: 'C', role: 'Dominant' },
      { roman: 'vi', chord: 'Dm', role: 'Relative Minor' },
      { roman: 'vii°', chord: 'Edim', role: 'Leading Dim' },
    ],
    progressions: [
      { name: 'Pop Anthem', romanLabel: 'I – V – vi – IV', chords: ['F', 'C', 'Dm', 'Bb'] },
      { name: 'Warm Strummer', romanLabel: 'I – IV – V – I', chords: ['F', 'Bb', 'C', 'F'] },
      { name: 'Jazz Cadence', romanLabel: 'ii – V – I', chords: ['Gm7', 'C7', 'Fmaj7'] },
      { name: 'Minor Drive', romanLabel: 'vi – IV – I – V', chords: ['Dm', 'Bb', 'F', 'C'] },
    ],
  },
];

export interface TriadTypeDef {
  id: 'major' | 'minor' | 'diminished' | 'augmented' | 'sus2' | 'sus4';
  name: string;
  symbolSuffix: string;
  intervals: [number, number, number];
  degreeLabels: [string, string, string];
  stepFormula: string;
  mood: string;
}

export const TRIAD_DEFINITIONS: TriadTypeDef[] = [
  {
    id: 'major',
    name: 'Major Triad',
    symbolSuffix: '',
    intervals: [0, 4, 7],
    degreeLabels: ['R (1)', 'M3 (3)', 'P5 (5)'],
    stepFormula: 'Major 3rd (4 frets) + Minor 3rd (3 frets)',
    mood: 'Bright, stable, uplifting & resolved',
  },
  {
    id: 'minor',
    name: 'Minor Triad',
    symbolSuffix: 'm',
    intervals: [0, 3, 7],
    degreeLabels: ['R (1)', 'm3 (♭3)', 'P5 (5)'],
    stepFormula: 'Minor 3rd (3 frets) + Major 3rd (4 frets)',
    mood: 'Melancholic, emotional, soulful & warm',
  },
  {
    id: 'diminished',
    name: 'Diminished Triad',
    symbolSuffix: 'dim',
    intervals: [0, 3, 6],
    degreeLabels: ['R (1)', 'm3 (♭3)', '♭5'],
    stepFormula: 'Minor 3rd (3 frets) + Minor 3rd (3 frets)',
    mood: 'Tense, dramatic, passing bridge chord',
  },
  {
    id: 'augmented',
    name: 'Augmented Triad',
    symbolSuffix: 'aug',
    intervals: [0, 4, 8],
    degreeLabels: ['R (1)', 'M3 (3)', '♯5'],
    stepFormula: 'Major 3rd (4 frets) + Major 3rd (4 frets)',
    mood: 'Dreamy, mysterious, suspended lift',
  },
  {
    id: 'sus2',
    name: 'Suspended 2nd',
    symbolSuffix: 'sus2',
    intervals: [0, 2, 7],
    degreeLabels: ['R (1)', 'M2 (2)', 'P5 (5)'],
    stepFormula: 'Whole Tone (2 frets) + Perfect 4th (5 frets)',
    mood: 'Airy, open acoustic shimmer (no 3rd)',
  },
  {
    id: 'sus4',
    name: 'Suspended 4th',
    symbolSuffix: 'sus4',
    intervals: [0, 5, 7],
    degreeLabels: ['R (1)', 'P4 (4)', 'P5 (5)'],
    stepFormula: 'Perfect 4th (5 frets) + Whole Tone (2 frets)',
    mood: 'Yearning tension resolving back to Major',
  },
];

export type TriadStringGroup = '1-2-3' | '2-3-4' | '3-4-5';
export type TriadInversion = 'root' | 'first' | 'second';

export interface GuitarTriadNotePos {
  stringNumber: number; // 1..6
  fret: number;
  noteName: string;
  pitchClass: number;
  degreeLabel: string;
  midi: number;
}

/**
 * Finds the cleanest playable 3-string closed triad grip on the guitar neck (frets 0..14)
 * for any root key, triad quality, string set, and inversion.
 */
export function getGuitarTriadVoicing(
  rootKey: string,
  triadId: TriadTypeDef['id'],
  stringGroup: TriadStringGroup,
  inversion: TriadInversion
): GuitarTriadNotePos[] {
  const def = TRIAD_DEFINITIONS.find((t) => t.id === triadId) || TRIAD_DEFINITIONS[0];
  const rootPitchClass = Math.max(0, CHROMATIC_NOTES.indexOf(normalizeKeyToSharp(rootKey)));

  // Ordered from lowest pitched string to highest pitched string in the triad grip
  const stringsAsc =
    stringGroup === '1-2-3'
      ? [3, 2, 1]
      : stringGroup === '2-3-4'
      ? [4, 3, 2]
      : [5, 4, 3];

  const orderIndices: [number, number, number] =
    inversion === 'root' ? [0, 1, 2] : inversion === 'first' ? [1, 2, 0] : [2, 0, 1];

  const targetPitchClasses = orderIndices.map(
    (idx) => (rootPitchClass + def.intervals[idx]) % 12
  );
  const targetDegrees = orderIndices.map((idx) => def.degreeLabels[idx]);

  const stringOpenMidis = stringsAsc.map(
    (sNum) => GUITAR_TUNING_MIDI.find((s) => s.stringNumber === sNum)!.midi
  );

  // Try bass-note frets across neck 0..12 and find minimum span with strictly ascending pitches
  let bestShape: GuitarTriadNotePos[] | null = null;
  let bestScore = Infinity;

  for (let bassFret = 0; bassFret <= 12; bassFret++) {
    const bassMidi = stringOpenMidis[0] + bassFret;
    if (bassMidi % 12 !== targetPitchClasses[0]) continue;

    // Pick closest fret on string 2 >= bassMidi, and string 3 >= midMidi
    for (let midFret = Math.max(0, bassFret - 3); midFret <= Math.min(14, bassFret + 4); midFret++) {
      const midMidi = stringOpenMidis[1] + midFret;
      if (midMidi % 12 !== targetPitchClasses[1] || midMidi <= bassMidi) continue;

      for (let topFret = Math.max(0, bassFret - 3); topFret <= Math.min(14, bassFret + 4); topFret++) {
        const topMidi = stringOpenMidis[2] + topFret;
        if (topMidi % 12 !== targetPitchClasses[2] || topMidi <= midMidi) continue;

        const frets = [bassFret, midFret, topFret];
        const nonZero = frets.filter((f) => f > 0);
        const span =
          nonZero.length > 0 ? Math.max(...nonZero) - Math.min(...nonZero) : 0;
        if (span > 4) continue;

        const avgFret = (bassFret + midFret + topFret) / 3;
        // Prefer low/mid neck comfortable shapes (around fret 2-8) with small stretch
        const score = span * 3 + Math.abs(avgFret - 4.5);
        if (score < bestScore) {
          bestScore = score;
          bestShape = [
            {
              stringNumber: stringsAsc[0],
              fret: bassFret,
              noteName: midiToNoteName(bassMidi),
              pitchClass: bassMidi % 12,
              degreeLabel: targetDegrees[0],
              midi: bassMidi,
            },
            {
              stringNumber: stringsAsc[1],
              fret: midFret,
              noteName: midiToNoteName(midMidi),
              pitchClass: midMidi % 12,
              degreeLabel: targetDegrees[1],
              midi: midMidi,
            },
            {
              stringNumber: stringsAsc[2],
              fret: topFret,
              noteName: midiToNoteName(topMidi),
              pitchClass: topMidi % 12,
              degreeLabel: targetDegrees[2],
              midi: topMidi,
            },
          ];
        }
      }
    }
  }

  return bestShape || [];
}

export interface GuitarScaleDef {
  id:
    | 'major'
    | 'major-pentatonic'
    | 'minor-pentatonic'
    | 'natural-minor'
    | 'blues'
    | 'dorian'
    | 'mixolydian'
    | 'harmonic-minor';
  name: string;
  ragaHint: string;
  intervals: number[];
  degreeLabels: string[];
  swaraLabels: string[];
  stepPattern: string[];
  description: string;
}

export const GUITAR_SCALES: GuitarScaleDef[] = [
  {
    id: 'major',
    name: 'Major Scale (Ionian)',
    ragaHint: 'Bilawal Thaat',
    intervals: [0, 2, 4, 5, 7, 9, 11],
    degreeLabels: ['1', '2', '3', '4', '5', '6', '7'],
    swaraLabels: ['সা', 'র', 'গ', 'ম', 'প', 'ধ', 'ন'],
    stepPattern: ['W', 'W', 'H', 'W', 'W', 'W', 'H'],
    description:
      'The 7-note foundation of Western & Bilawal music. Bright, joyful, and resolves cleanly to the tonic.',
  },
  {
    id: 'major-pentatonic',
    name: 'Major Pentatonic',
    ragaHint: 'Raag Bhupali',
    intervals: [0, 2, 4, 7, 9],
    degreeLabels: ['1', '2', '3', '5', '6'],
    swaraLabels: ['সা', 'র', 'গ', 'প', 'ধ'],
    stepPattern: ['W', 'W', 'W+H', 'W', 'W+H'],
    description:
      '5-note sweet melodic scale (Major minus the 4th and 7th). Effortlessly consonance-safe for guitar solos and acoustic melodies.',
  },
  {
    id: 'minor-pentatonic',
    name: 'Minor Pentatonic',
    ragaHint: 'Dhani / Blues Box',
    intervals: [0, 3, 5, 7, 10],
    degreeLabels: ['1', '♭3', '4', '5', '♭7'],
    swaraLabels: ['সা', 'জ্ঞ', 'ম', 'প', 'ণ'],
    stepPattern: ['W+H', 'W', 'W', 'W+H', 'W'],
    description:
      'The iconic 5-note rock, pop, and soulful guitar soloing scale. Contains no half-step clashes over minor or dominant progressions.',
  },
  {
    id: 'natural-minor',
    name: 'Natural Minor (Aeolian)',
    ragaHint: 'Asavari Thaat',
    intervals: [0, 2, 3, 5, 7, 8, 10],
    degreeLabels: ['1', '2', '♭3', '4', '5', '♭6', '♭7'],
    swaraLabels: ['সা', 'র', 'জ্ঞ', 'ম', 'প', 'দ', 'ণ'],
    stepPattern: ['W', 'H', 'W', 'W', 'H', 'W', 'W'],
    description:
      '7-note soulful minor scale sharing the same notes as its relative Major (starting on the 6th degree).',
  },
  {
    id: 'blues',
    name: 'Blues Scale (Hexatonic)',
    ragaHint: 'Minor Pentatonic + ♭5',
    intervals: [0, 3, 5, 6, 7, 10],
    degreeLabels: ['1', '♭3', '4', '♭5', '5', '♭7'],
    swaraLabels: ['সা', 'জ্ঞ', 'ম', 'হ্ম', 'প', 'ণ'],
    stepPattern: ['W+H', 'W', 'H', 'H', 'W+H', 'W'],
    description:
      'Minor Pentatonic enriched with the expressive "blue note" (♭5 / Teevra Ma) for sliding bends and soulful phrasing.',
  },
  {
    id: 'dorian',
    name: 'Dorian Mode',
    ragaHint: 'Kafi Thaat',
    intervals: [0, 2, 3, 5, 7, 9, 10],
    degreeLabels: ['1', '2', '♭3', '4', '5', '6', '♭7'],
    swaraLabels: ['সা', 'র', 'জ্ঞ', 'ম', 'প', 'ধ', 'ণ'],
    stepPattern: ['W', 'H', 'W', 'W', 'W', 'H', 'W'],
    description:
      'Minor sound with a luminous natural 6th (Shuddha Dha) — favorite of Santana, Pink Floyd, and acoustic fusion.',
  },
  {
    id: 'mixolydian',
    name: 'Mixolydian Mode',
    ragaHint: 'Khamaj Thaat',
    intervals: [0, 2, 4, 5, 7, 9, 10],
    degreeLabels: ['1', '2', '3', '4', '5', '6', '♭7'],
    swaraLabels: ['সা', 'র', 'গ', 'ম', 'প', 'ধ', 'ণ'],
    stepPattern: ['W', 'W', 'H', 'W', 'W', 'H', 'W'],
    description:
      'Major scale with a relaxed ♭7 (Komal Ni) — essential for classic rock, folk, Beatles-style riffs, and Khamaj melodies.',
  },
  {
    id: 'harmonic-minor',
    name: 'Harmonic Minor',
    ragaHint: 'Kirwani Thaat',
    intervals: [0, 2, 3, 5, 7, 8, 11],
    degreeLabels: ['1', '2', '♭3', '4', '5', '♭6', '7'],
    swaraLabels: ['সা', 'র', 'জ্ঞ', 'ম', 'প', 'দ', 'ন'],
    stepPattern: ['W', 'H', 'W', 'W', 'H', 'W+H', 'H'],
    description:
      'Exotic dramatic minor featuring the 3-semitone leap (♭6 → 7) and strong leading-tone pull back to Root.',
  },
];

export interface ScaleBoxWindow {
  id: string;
  label: string;
  shortName: string;
  minFret: number;
  maxFret: number;
}

/**
 * Generates Full Neck + 5 dynamic CAGED/Box fret windows anchored to the chosen root note.
 */
export function getScaleBoxWindows(rootKey: string): ScaleBoxWindow[] {
  const rootPc = Math.max(0, CHROMATIC_NOTES.indexOf(normalizeKeyToSharp(rootKey)));
  // Low E string open is E (pc = 4)
  let baseFret = (rootPc - 4 + 12) % 12;
  if (baseFret === 0) baseFret = 12; // allow full movable pattern at 12 or open

  const wrapWindow = (start: number, span: number) => {
    let minF = start;
    if (minF < 0) minF += 12;
    if (minF > 11) minF = minF % 12;
    return { minFret: minF, maxFret: Math.min(15, minF + span) };
  };

  // Standard 5 boxes anchored relative to Low-E root
  const anchor = baseFret > 9 ? baseFret - 12 : baseFret; // prefer lower comfortable frets when possible
  const box1 = wrapWindow(Math.max(0, anchor - 1), 4);
  const box2 = wrapWindow(Math.max(0, anchor + 2), 4);
  const box3 = wrapWindow(Math.max(0, anchor + 4), 4);
  const box4 = wrapWindow(Math.max(0, anchor + 7), 4);
  const box5 = wrapWindow(Math.max(0, anchor + 9), 4);

  return [
    { id: 'all', label: 'Full Neck (0–15)', shortName: 'All', minFret: 0, maxFret: 15 },
    { id: 'box1', label: `Box 1 (${box1.minFret}–${box1.maxFret}fr)`, shortName: 'Box 1', ...box1 },
    { id: 'box2', label: `Box 2 (${box2.minFret}–${box2.maxFret}fr)`, shortName: 'Box 2', ...box2 },
    { id: 'box3', label: `Box 3 (${box3.minFret}–${box3.maxFret}fr)`, shortName: 'Box 3', ...box3 },
    { id: 'box4', label: `Box 4 (${box4.minFret}–${box4.maxFret}fr)`, shortName: 'Box 4', ...box4 },
    { id: 'box5', label: `Box 5 (${box5.minFret}–${box5.maxFret}fr)`, shortName: 'Box 5', ...box5 },
  ];
}

export function buildTheoryChord(chordName: string, rootKey: string): StructuredChord {
  const rootPc = Math.max(0, CHROMATIC_NOTES.indexOf(normalizeKeyToSharp(rootKey)));
  return buildStructuredChord(chordName, 4, 0, rootPc);
}

export type ImprovStyle = 'melodic' | 'arpeggio' | 'raga' | 'groove';
export type ImprovScaleMode = 'modal' | 'parallel';

export interface ResolvedSongScale {
  id: string;
  name: string;
  intervals: number[];
}

export interface ImprovScaleTone {
  pitchClass: number;
  interval: number;
  noteName: string;
  degree: string;
  bengaliSymbol: string;
  isChordTone: boolean;
}

export interface ImprovExerciseNote {
  id: string;
  bar: 1 | 2 | 3 | 4;
  indexInExercise: number;
  beatStart: number;
  duration: number;
  midi: number;
  noteName: string;
  pitchClass: number;
  degree: string;
  bengaliSymbol: string;
  stringNumber: number;
  fret: number;
  isChordTone: boolean;
}

export interface ImprovExerciseBar {
  barNumber: 1 | 2 | 3 | 4;
  focusLabel: string;
  notes: ImprovExerciseNote[];
}

export interface ImprovExercise4Bar {
  chordSymbol: string;
  chordRoot: string;
  chordRootPc: number;
  chordQuality: ChordQuality;
  songScaleName: string;
  exerciseScaleName: string;
  scaleMode: ImprovScaleMode;
  style: ImprovStyle;
  beatsPerBar: number;
  boxRange: { minFret: number; maxFret: number };
  scaleNotes: ImprovScaleTone[];
  bars: ImprovExerciseBar[];
  allNotes: ImprovExerciseNote[];
}

const KNOWN_SCALE_PATTERNS: Array<{ id: string; name: string; intervals: number[] }> = [
  { id: 'bilawal', name: 'Bilawal (Major)', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { id: 'yaman', name: 'Raag Yaman (Lydian)', intervals: [0, 2, 4, 6, 7, 9, 11] },
  { id: 'khamaj', name: 'Raag Khamaj (Mixolydian)', intervals: [0, 2, 4, 5, 7, 9, 10] },
  { id: 'kafi', name: 'Raag Kafi (Dorian)', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { id: 'asavari', name: 'Raag Asavari (Natural Minor)', intervals: [0, 2, 3, 5, 7, 8, 10] },
  { id: 'bhairavi', name: 'Raag Bhairavi (Phrygian)', intervals: [0, 1, 3, 5, 7, 8, 10] },
  { id: 'locrian', name: 'Locrian (Half-Dim)', intervals: [0, 1, 3, 5, 6, 8, 10] },
  { id: 'bhupali', name: 'Raag Bhupali (Maj Pentatonic)', intervals: [0, 2, 4, 7, 9] },
  { id: 'minor-pentatonic', name: 'Minor Pentatonic', intervals: [0, 3, 5, 7, 10] },
  { id: 'malkauns', name: 'Raag Malkauns (Pentatonic)', intervals: [0, 3, 5, 8, 10] },
  { id: 'kirwani', name: 'Kirwani (Harmonic Minor)', intervals: [0, 2, 3, 5, 7, 8, 11] },
  { id: 'bhairav', name: 'Bhairav Thaat', intervals: [0, 1, 4, 5, 7, 8, 11] },
  { id: 'todi', name: 'Todi Thaat', intervals: [0, 1, 3, 6, 7, 8, 11] },
  { id: 'purvi', name: 'Purvi Thaat', intervals: [0, 1, 4, 6, 7, 8, 11] },
  { id: 'marwa', name: 'Marwa Thaat', intervals: [0, 1, 4, 6, 7, 9, 11] },
];

export function resolveSongScale(
  songRaga?: string,
  songThaat?: string,
  songNotes?: NotationNote[]
): ResolvedSongScale {
  const hint = `${songRaga || ''} ${songThaat || ''}`.toLowerCase();

  const keywordOrder: Array<[string[], string]> = [
    [['yaman', 'kalyan'], 'yaman'],
    [['bhupali', 'bhoop', 'pahadi'], 'bhupali'],
    [['malkauns'], 'malkauns'],
    [['bhairavi'], 'bhairavi'],
    [['bhairav'], 'bhairav'],
    [['asavari', 'aeolian', 'natural minor'], 'asavari'],
    [['kafi', 'dorian'], 'kafi'],
    [['desh', 'khamaj', 'mixolydian'], 'khamaj'],
    [['kirwani', 'harmonic minor'], 'kirwani'],
    [['todi'], 'todi'],
    [['purvi'], 'purvi'],
    [['marwa'], 'marwa'],
    [['minor pentatonic'], 'minor-pentatonic'],
    [['bilawal', 'major'], 'bilawal'],
  ];

  for (const [keywords, scaleId] of keywordOrder) {
    if (keywords.some((kw) => hint.includes(kw))) {
      const found = KNOWN_SCALE_PATTERNS.find((s) => s.id === scaleId);
      if (found) return found;
    }
  }

  // Fallback: derive active scale intervals from the song's transcribed notes
  if (songNotes && songNotes.length > 0) {
    const set = new Set<number>([0]);
    for (const n of songNotes) {
      set.add(((n.pitch % 12) + 12) % 12);
    }
    const sorted = Array.from(set).sort((a, b) => a - b);
    if (sorted.length >= 5) {
      const exactMatch = KNOWN_SCALE_PATTERNS.find(
        (s) =>
          s.intervals.length === sorted.length &&
          s.intervals.every((v, idx) => v === sorted[idx])
      );
      if (exactMatch) return exactMatch;
      return {
        id: 'song-active',
        name: songThaat || 'Active Song Scale',
        intervals: sorted,
      };
    }
  }

  return KNOWN_SCALE_PATTERNS[0]; // Bilawal / Major
}

function getChordToneIntervals(quality: ChordQuality): number[] {
  switch (quality) {
    case 'Minor':
      return [0, 3, 7];
    case 'Dominant 7th':
      return [0, 4, 7, 10];
    case 'Major 7th':
      return [0, 4, 7, 11];
    case 'Minor 7th':
      return [0, 3, 7, 10];
    case 'Diminished':
      return [0, 3, 6];
    case 'Augmented':
      return [0, 4, 8];
    case 'Suspended 4th':
      return [0, 5, 7];
    case 'Suspended 2nd':
      return [0, 2, 7];
    case 'Power 5th':
      return [0, 7];
    default:
      return [0, 4, 7];
  }
}

function intervalToDegreeLabel(semi: number, quality: ChordQuality): string {
  if (semi === 6 && quality === 'Diminished') return '♭5';
  if (semi === 8 && quality === 'Augmented') return '♯5';
  const labels = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
  return labels[((semi % 12) + 12) % 12] || '1';
}

function identifyScaleName(intervals: number[], fallback: string): string {
  const match = KNOWN_SCALE_PATTERNS.find(
    (s) =>
      s.intervals.length === intervals.length &&
      s.intervals.every((v, idx) => v === intervals[idx])
  );
  return match ? match.name : fallback;
}

/**
 * Generates an interactive, playable 4-bar guitar & swara improvisation exercise
 * in the clicked chord's key based on the song's current scale.
 */
export function generate4BarImprovExercise(params: {
  chord: StructuredChord;
  songRootKey: string;
  songRaga?: string;
  songThaat?: string;
  songNotes?: NotationNote[];
  timeSignature?: string;
  style?: ImprovStyle;
  scaleMode?: ImprovScaleMode;
  variation?: number;
}): ImprovExercise4Bar {
  const {
    chord,
    songRootKey,
    songRaga,
    songThaat,
    songNotes,
    timeSignature = '4/4',
    style = 'melodic',
    scaleMode = 'modal',
    variation = 0,
  } = params;

  const songScale = resolveSongScale(songRaga, songThaat, songNotes);
  const songRootPc = Math.max(0, CHROMATIC_NOTES.indexOf(normalizeKeyToSharp(songRootKey)));
  const chordRootNorm = normalizeKeyToSharp(chord.root);
  const chordRootPc = Math.max(0, CHROMATIC_NOTES.indexOf(chordRootNorm));
  const chordIntervals = getChordToneIntervals(chord.quality);

  // Determine exercise scale intervals relative to the clicked chord's root (0..11)
  const songAbsPcs = new Set(songScale.intervals.map((semi) => (songRootPc + semi) % 12));
  const chordThirdOrColor = chordIntervals.find((i) => i > 0 && i < 6);
  const chordFitsSongScale =
    songAbsPcs.has(chordRootPc) &&
    (chordThirdOrColor === undefined || songAbsPcs.has((chordRootPc + chordThirdOrColor) % 12));

  let exerciseIntervals: number[] = [];
  let exerciseScaleName = '';

  if (scaleMode === 'modal' && chordFitsSongScale) {
    exerciseIntervals = songScale.intervals
      .map((semi) => {
        const absPc = (songRootPc + semi) % 12;
        return (absPc - chordRootPc + 12) % 12;
      })
      .sort((a, b) => a - b);
    exerciseScaleName = `${chordRootNorm} ${identifyScaleName(
      exerciseIntervals,
      `${songScale.name} Mode`
    )}`;
  } else if (scaleMode === 'modal') {
    // Borrowed / chromatic chord: keep song's color degrees (2, 4, 6) while conforming 3rd/5th/7th to chord
    const intervalSet = new Set<number>(chordIntervals);
    for (const semi of songScale.intervals) {
      if (semi === 1 || semi === 2 || semi === 5 || semi === 6 || semi === 8 || semi === 9) {
        // Avoid clashes with chord 3rd/5th
        if (chord.quality === 'Suspended 2nd' && semi === 1) continue;
        if (chord.quality === 'Suspended 4th' && semi === 6) continue;
        if (chord.quality === 'Diminished' && semi === 5) continue;
        if (chord.quality === 'Augmented' && semi === 9) continue;
        intervalSet.add(semi);
      }
    }
    exerciseIntervals = Array.from(intervalSet).sort((a, b) => a - b);
    exerciseScaleName = `${chordRootNorm} ${identifyScaleName(
      exerciseIntervals,
      `${songScale.name} (Chord-Adapted)`
    )}`;
  } else {
    // Parallel key transpose: exact song scale intervals shifted to clicked chord's key
    exerciseIntervals = [...songScale.intervals];
    exerciseScaleName = `${chordRootNorm} ${songScale.name}`;
  }

  // Ensure root 0 is always present
  if (!exerciseIntervals.includes(0)) {
    exerciseIntervals = [0, ...exerciseIntervals].sort((a, b) => a - b);
  }

  const chordIntervalSet = new Set(chordIntervals);
  const scaleNotes: ImprovScaleTone[] = exerciseIntervals.map((semi) => {
    const pc = (chordRootPc + semi) % 12;
    const { swara } = pitchToSwara(semi);
    const bengaliSymbol = BENGALI_SWARA_MAP[swara]?.symbol || 'সা';
    return {
      pitchClass: pc,
      interval: semi,
      noteName: CHROMATIC_NOTES[pc],
      degree: intervalToDegreeLabel(semi, chord.quality),
      bengaliSymbol,
      isChordTone: chordIntervalSet.has(semi),
    };
  });

  // Build comfortable playable 2-octave scale pool centered around guitar mid-register
  const eRootFret = (chordRootPc - 4 + 12) % 12;
  const baseBoxFret = eRootFret <= 1 ? eRootFret + 5 : eRootFret >= 10 ? eRootFret - 5 : eRootFret;
  const minBoxFret = Math.max(0, baseBoxFret - 1);
  const maxBoxFret = Math.min(15, minBoxFret + 4);

  // Anchor root MIDI around G2..F#3 (43..54) so 2 octaves sit cleanly on strings 5..1
  const lowAnchorMidi = 48 + ((chordRootPc - 0 + 12) % 12); // C3 (48) .. B3 (59)
  const effectiveRootMidi = lowAnchorMidi > 55 ? lowAnchorMidi - 12 : lowAnchorMidi; // E2..D#3 range (44..55)

  interface PoolDegreeNote {
    midi: number;
    interval: number;
    scaleIdx: number;
    isChordTone: boolean;
  }

  const midiPool: PoolDegreeNote[] = [];
  for (let oct = 0; oct < 2; oct++) {
    exerciseIntervals.forEach((semi, sIdx) => {
      midiPool.push({
        midi: effectiveRootMidi + oct * 12 + semi,
        interval: semi,
        scaleIdx: sIdx,
        isChordTone: chordIntervalSet.has(semi),
      });
    });
  }
  // Top tonic (2 octaves up)
  midiPool.push({
    midi: effectiveRootMidi + 24,
    interval: 0,
    scaleIdx: 0,
    isChordTone: true,
  });

  const poolLen = midiPool.length;
  const pickPool = (idx: number) => midiPool[Math.max(0, Math.min(poolLen - 1, idx))];

  // Helper: find pool indices matching chord tones (or nearest scale index)
  const chordPoolIndices = midiPool
    .map((p, idx) => (p.isChordTone ? idx : -1))
    .filter((idx) => idx >= 0);

  const degLen = exerciseIntervals.length;
  const thirdScaleIdx = Math.max(
    1,
    exerciseIntervals.findIndex((i) => i === 3 || i === 4 || i === 2 || i === 5)
  );
  const fifthScaleIdx = Math.max(
    1,
    exerciseIntervals.findIndex((i) => i === 7 || i === 6 || i === 8)
  );
  const seventhOrTopIdx = degLen - 1;

  const beatsPerBar = timeSignature.startsWith('3/') ? 3 : 4;
  const rot = variation % 4;

  // Rhythm templates summing strictly to beatsPerBar
  const rhythmBars4_4: Record<ImprovStyle, number[][]> = {
    melodic: [
      [1, 0.5, 0.5, 1, 1],
      [0.5, 0.5, 1, 0.5, 0.5, 1],
      [1, 0.5, 0.5, 1, 1],
      [0.5, 0.5, 0.5, 0.5, 2],
    ],
    arpeggio: [
      [0.5, 0.5, 0.5, 0.5, 1, 1],
      [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1],
      [1, 0.5, 0.5, 0.5, 0.5, 1],
      [0.5, 0.5, 1, 2],
    ],
    raga: [
      [1, 1, 0.5, 0.5, 1],
      [0.5, 0.5, 1, 1, 1],
      [0.5, 0.5, 0.5, 0.5, 1, 1],
      [1, 0.5, 0.5, 2],
    ],
    groove: [
      [0.5, 1, 0.5, 0.5, 0.5, 1],
      [0.5, 0.5, 0.5, 1, 0.5, 1],
      [1, 0.5, 0.5, 0.5, 0.5, 1],
      [0.5, 0.5, 0.5, 0.5, 2],
    ],
  };

  const rhythmBars3_4: Record<ImprovStyle, number[][]> = {
    melodic: [
      [1, 0.5, 0.5, 1],
      [0.5, 0.5, 1, 1],
      [1, 0.5, 0.5, 1],
      [0.5, 0.5, 2],
    ],
    arpeggio: [
      [0.5, 0.5, 0.5, 0.5, 1],
      [0.5, 0.5, 1, 0.5, 0.5],
      [1, 0.5, 0.5, 1],
      [0.5, 0.5, 2],
    ],
    raga: [
      [1, 1, 1],
      [0.5, 0.5, 1, 1],
      [1, 0.5, 0.5, 1],
      [1, 2],
    ],
    groove: [
      [0.5, 1, 0.5, 1],
      [0.5, 0.5, 0.5, 0.5, 1],
      [1, 0.5, 0.5, 1],
      [0.5, 0.5, 2],
    ],
  };

  const chosenRhythms = beatsPerBar === 3 ? rhythmBars3_4[style] : rhythmBars4_4[style];

  // Degree-contour generator per bar so every variation sounds melodic and purposeful
  const buildBarPoolIndices = (barIdx: number, noteCount: number): number[] => {
    const cRootLow = 0;
    const cThirdLow = thirdScaleIdx;
    const cFifthLow = fifthScaleIdx;
    const cRootMid = degLen;
    const cThirdMid = degLen + thirdScaleIdx;
    const cFifthMid = degLen + fifthScaleIdx;

    if (style === 'arpeggio') {
      const seqBar1 = [cRootLow, cThirdLow, cFifthLow, cRootMid, cFifthLow, cThirdLow];
      const seqBar2 = [cThirdLow, cThirdLow + 1, cFifthLow, seventhOrTopIdx, cRootMid, cThirdMid, cRootMid];
      const seqBar3 = [cFifthMid, cThirdMid, cRootMid, seventhOrTopIdx, cFifthLow, cRootMid];
      const seqBar4 = [cThirdMid, cRootMid + 1, cRootMid, cRootMid];
      const raw = [seqBar1, seqBar2, seqBar3, seqBar4][barIdx];
      return Array.from({ length: noteCount }, (_, i) => {
        if (barIdx === 3 && i === noteCount - 1) return cRootMid;
        const base = raw[(i + rot) % raw.length];
        return Math.max(0, Math.min(poolLen - 1, base));
      });
    }

    if (style === 'raga') {
      // Aroha / Pakad / Avaroha phrasing
      const seqBar1 = [cRootLow, 1, cThirdLow, cFifthLow, cThirdLow, 1];
      const seqBar2 = [cThirdLow, cFifthLow, Math.min(degLen - 1, cFifthLow + 1), cRootMid, cFifthLow, cThirdLow];
      const seqBar3 = [cFifthLow, Math.min(degLen - 1, cFifthLow + 1), cRootMid, cThirdMid, cRootMid, cFifthLow];
      const seqBar4 = [cFifthLow, cThirdLow + 1, cThirdLow, 1, cRootLow];
      const raw = [seqBar1, seqBar2, seqBar3, seqBar4][barIdx];
      return Array.from({ length: noteCount }, (_, i) => {
        if (barIdx === 3 && i === noteCount - 1) return rot % 2 === 0 ? cRootMid : cRootLow;
        const base = raw[(i + (rot > 1 ? 1 : 0)) % raw.length];
        return Math.max(0, Math.min(poolLen - 1, base));
      });
    }

    if (style === 'groove') {
      const seqBar1 = [cRootLow, cRootLow, cFifthLow, cRootMid, seventhOrTopIdx, cRootMid];
      const seqBar2 = [cThirdMid, cRootMid, seventhOrTopIdx, cFifthLow, cThirdLow, cFifthLow];
      const seqBar3 = [cRootMid, cThirdMid, cFifthMid, cThirdMid, cRootMid, seventhOrTopIdx];
      const seqBar4 = [cFifthLow, cThirdLow + 1, cThirdLow, 1, cRootLow];
      const raw = [seqBar1, seqBar2, seqBar3, seqBar4][barIdx];
      return Array.from({ length: noteCount }, (_, i) => {
        if (barIdx === 3 && i === noteCount - 1) return cRootLow;
        const offset = i === 0 ? 0 : rot % 2;
        const base = raw[i % raw.length] + offset;
        return Math.max(0, Math.min(poolLen - 1, base));
      });
    }

    // Default: 'melodic' lyrical phrasing
    const melodicTemplates: number[][] = [
      [cRootLow + (rot % 2 === 1 ? degLen : 0), 1 + (rot % 2 === 1 ? degLen : 0), cThirdLow + (rot % 2 === 1 ? degLen : 0), cFifthLow + (rot % 2 === 1 ? degLen : 0), cThirdLow],
      [cThirdLow + 1, cFifthLow, Math.min(poolLen - 1, cFifthLow + 1), cFifthLow, cThirdLow + 1, cThirdLow],
      [cFifthLow + (rot >= 2 ? 1 : 0), Math.min(poolLen - 1, cFifthLow + 1), seventhOrTopIdx, cRootMid, cThirdMid, cRootMid],
      [cFifthLow, cThirdLow + 1, cThirdLow, 1, rot % 2 === 0 ? cRootLow : cRootMid],
    ];
    const template = melodicTemplates[barIdx];
    return Array.from({ length: noteCount }, (_, i) => {
      if (barIdx === 3 && i === noteCount - 1) {
        return chordPoolIndices.includes(cRootMid) && rot % 2 === 1 ? cRootMid : cRootLow;
      }
      if (barIdx === 0 && i === 0) {
        return rot % 2 === 1 ? cRootMid : cRootLow;
      }
      return Math.max(0, Math.min(poolLen - 1, template[i % template.length]));
    });
  };

  // Assign ergonomic guitar string & fret near the box window
  let prevString = 5;
  let prevFret = baseBoxFret;

  const findErgonomicFret = (midi: number): { stringNumber: number; fret: number } => {
    const candidates: Array<{ stringNumber: number; fret: number; cost: number }> = [];
    for (const sInfo of GUITAR_TUNING_MIDI) {
      const f = midi - sInfo.midi;
      if (f >= 0 && f <= 15) {
        const boxCenter = (minBoxFret + maxBoxFret) / 2;
        const inBoxBonus = f >= minBoxFret && f <= maxBoxFret ? 0 : 8;
        const fretDist = Math.abs(f - prevFret);
        const stringDist = Math.abs(sInfo.stringNumber - prevString) * 0.8;
        const cost = inBoxBonus + Math.abs(f - boxCenter) * 0.9 + fretDist * 0.6 + stringDist;
        candidates.push({ stringNumber: sInfo.stringNumber, fret: f, cost });
      }
    }
    if (candidates.length === 0) {
      return { stringNumber: 3, fret: 0 };
    }
    candidates.sort((a, b) => a.cost - b.cost);
    prevString = candidates[0].stringNumber;
    prevFret = candidates[0].fret;
    return { stringNumber: candidates[0].stringNumber, fret: candidates[0].fret };
  };

  const focusLabels = [
    'Bar 1 · Chord-Tone Anchor',
    'Bar 2 · Scalar Ascent & Turn',
    'Bar 3 · Upper Register Peak',
    'Bar 4 · Cadence & Root Resolve',
  ];

  const bars: ImprovExerciseBar[] = [];
  const allNotes: ImprovExerciseNote[] = [];
  let runningIdx = 0;

  for (let b = 0; b < 4; b++) {
    const durations = chosenRhythms[b];
    const poolIndices = buildBarPoolIndices(b, durations.length);
    const barNotes: ImprovExerciseNote[] = [];
    let beatCursor = 0;

    for (let i = 0; i < durations.length; i++) {
      const dur = durations[i];
      const poolItem = pickPool(poolIndices[i]);
      const { stringNumber, fret } = findErgonomicFret(poolItem.midi);
      const pc = poolItem.midi % 12;
      const { swara } = pitchToSwara(poolItem.interval);
      const bengaliSymbol = BENGALI_SWARA_MAP[swara]?.symbol || 'সা';

      const noteObj: ImprovExerciseNote = {
        id: `improv-b${b + 1}-n${i}`,
        bar: (b + 1) as 1 | 2 | 3 | 4,
        indexInExercise: runningIdx++,
        beatStart: beatCursor,
        duration: dur,
        midi: poolItem.midi,
        noteName: midiToNoteName(poolItem.midi),
        pitchClass: pc,
        degree: intervalToDegreeLabel(poolItem.interval, chord.quality),
        bengaliSymbol,
        stringNumber,
        fret,
        isChordTone: poolItem.isChordTone,
      };

      barNotes.push(noteObj);
      allNotes.push(noteObj);
      beatCursor += dur;
    }

    bars.push({
      barNumber: (b + 1) as 1 | 2 | 3 | 4,
      focusLabel: focusLabels[b],
      notes: barNotes,
    });
  }

  return {
    chordSymbol: chord.chord,
    chordRoot: chordRootNorm,
    chordRootPc,
    chordQuality: chord.quality,
    songScaleName: songScale.name,
    exerciseScaleName,
    scaleMode,
    style,
    beatsPerBar,
    boxRange: { minFret: minBoxFret, maxFret: maxBoxFret },
    scaleNotes,
    bars,
    allNotes,
  };
}
