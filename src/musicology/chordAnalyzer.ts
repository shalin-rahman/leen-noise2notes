/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BENGALI_SWARA_MAP,
  CHROMATIC_NOTES,
  NotationNote,
  SwaraName,
  pitchToSwara,
} from './swaraCalculator';

export type ChordQuality =
  | 'Major'
  | 'Minor'
  | 'Dominant 7th'
  | 'Major 7th'
  | 'Minor 7th'
  | 'Diminished'
  | 'Augmented'
  | 'Suspended 4th'
  | 'Suspended 2nd'
  | 'Power 5th';

export interface ChordBarre {
  fret: number;
  fromString: number; // 6 (Low E) down to 1 (High E)
  toString: number;
}

export interface GuitarChordDefinition {
  frets: (number | 'x')[];       // 6 strings: 6 (Low E) -> 1 (High E)
  fingers: (number | 'x')[];     // 0 = open, 1=Index, 2=Middle, 3=Ring, 4=Pinky, 'x'=muted
  barre?: ChordBarre;
  quality: ChordQuality;
  intervals: number[];
}

export interface StructuredChord {
  chord: string;              // e.g. "C", "Am", "G7", "F"
  root: string;               // e.g. "C", "A", "G", "F"
  rootRelativePitch: number;  // relative to Sa (0): C=0, G=7, A=9 etc.
  rootSwara: SwaraName;       // e.g. "Sa", "Pa", "Dha"
  rootBengaliSwara: string;   // e.g. "সা", "পা", "ধা"
  quality: ChordQuality;      // "Major", "Minor", etc.
  romanNumeral: string;       // e.g. "I", "V", "vi", "IV"
  duration: number;           // total duration in beats
  startBeat: number;          // timeline start beat offset
  guitarFrets: (number | 'x')[]; // 6 strings from low E to high E, e.g. ['x', 3, 2, 0, 1, 0] for C
  guitarFingers: (number | 'x')[]; // matching finger numbers 0..4 or 'x'
  guitarBarre?: ChordBarre;
  notesInChord: string[];     // e.g. ["C", "E", "G"]
}

export const COMMON_GUITAR_CHORDS: Record<string, GuitarChordDefinition> = {
  // Major chords
  'C': { frets: ['x', 3, 2, 0, 1, 0], fingers: ['x', 3, 2, 0, 1, 0], quality: 'Major', intervals: [0, 4, 7] },
  'D': { frets: ['x', 'x', 0, 2, 3, 2], fingers: ['x', 'x', 0, 1, 3, 2], quality: 'Major', intervals: [0, 4, 7] },
  'E': { frets: [0, 2, 2, 1, 0, 0], fingers: [0, 2, 3, 1, 0, 0], quality: 'Major', intervals: [0, 4, 7] },
  'F': { frets: [1, 3, 3, 2, 1, 1], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 1, fromString: 6, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'G': { frets: [3, 2, 0, 0, 0, 3], fingers: [2, 1, 0, 0, 0, 3], quality: 'Major', intervals: [0, 4, 7] },
  'A': { frets: ['x', 0, 2, 2, 2, 0], fingers: ['x', 0, 1, 2, 3, 0], quality: 'Major', intervals: [0, 4, 7] },
  'B': { frets: ['x', 2, 4, 4, 4, 2], fingers: ['x', 1, 2, 3, 4, 1], barre: { fret: 2, fromString: 5, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'C#': { frets: ['x', 4, 6, 6, 6, 4], fingers: ['x', 1, 2, 3, 4, 1], barre: { fret: 4, fromString: 5, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'Db': { frets: ['x', 4, 6, 6, 6, 4], fingers: ['x', 1, 2, 3, 4, 1], barre: { fret: 4, fromString: 5, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'D#': { frets: ['x', 6, 8, 8, 8, 6], fingers: ['x', 1, 2, 3, 4, 1], barre: { fret: 6, fromString: 5, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'Eb': { frets: ['x', 6, 8, 8, 8, 6], fingers: ['x', 1, 2, 3, 4, 1], barre: { fret: 6, fromString: 5, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'F#': { frets: [2, 4, 4, 3, 2, 2], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 2, fromString: 6, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'Gb': { frets: [2, 4, 4, 3, 2, 2], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 2, fromString: 6, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'G#': { frets: [4, 6, 6, 5, 4, 4], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 4, fromString: 6, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'Ab': { frets: [4, 6, 6, 5, 4, 4], fingers: [1, 3, 4, 2, 1, 1], barre: { fret: 4, fromString: 6, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'A#': { frets: ['x', 1, 3, 3, 3, 1], fingers: ['x', 1, 2, 3, 4, 1], barre: { fret: 1, fromString: 5, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },
  'Bb': { frets: ['x', 1, 3, 3, 3, 1], fingers: ['x', 1, 2, 3, 4, 1], barre: { fret: 1, fromString: 5, toString: 1 }, quality: 'Major', intervals: [0, 4, 7] },

  // Minor chords
  'Cm': { frets: ['x', 3, 5, 5, 4, 3], fingers: ['x', 1, 3, 4, 2, 1], barre: { fret: 3, fromString: 5, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'Dm': { frets: ['x', 'x', 0, 2, 3, 1], fingers: ['x', 'x', 0, 2, 3, 1], quality: 'Minor', intervals: [0, 3, 7] },
  'Em': { frets: [0, 2, 2, 0, 0, 0], fingers: [0, 2, 3, 0, 0, 0], quality: 'Minor', intervals: [0, 3, 7] },
  'Fm': { frets: [1, 3, 3, 1, 1, 1], fingers: [1, 3, 4, 1, 1, 1], barre: { fret: 1, fromString: 6, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'Gm': { frets: [3, 5, 5, 3, 3, 3], fingers: [1, 3, 4, 1, 1, 1], barre: { fret: 3, fromString: 6, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'Am': { frets: ['x', 0, 2, 2, 1, 0], fingers: ['x', 0, 2, 3, 1, 0], quality: 'Minor', intervals: [0, 3, 7] },
  'Bm': { frets: ['x', 2, 4, 4, 3, 2], fingers: ['x', 1, 3, 4, 2, 1], barre: { fret: 2, fromString: 5, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'F#m': { frets: [2, 4, 4, 2, 2, 2], fingers: [1, 3, 4, 1, 1, 1], barre: { fret: 2, fromString: 6, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'Gbm': { frets: [2, 4, 4, 2, 2, 2], fingers: [1, 3, 4, 1, 1, 1], barre: { fret: 2, fromString: 6, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'C#m': { frets: ['x', 4, 6, 6, 5, 4], fingers: ['x', 1, 3, 4, 2, 1], barre: { fret: 4, fromString: 5, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'Dbm': { frets: ['x', 4, 6, 6, 5, 4], fingers: ['x', 1, 3, 4, 2, 1], barre: { fret: 4, fromString: 5, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'G#m': { frets: [4, 6, 6, 4, 4, 4], fingers: [1, 3, 4, 1, 1, 1], barre: { fret: 4, fromString: 6, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'Abm': { frets: [4, 6, 6, 4, 4, 4], fingers: [1, 3, 4, 1, 1, 1], barre: { fret: 4, fromString: 6, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'D#m': { frets: ['x', 6, 8, 8, 7, 6], fingers: ['x', 1, 3, 4, 2, 1], barre: { fret: 6, fromString: 5, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'Ebm': { frets: ['x', 6, 8, 8, 7, 6], fingers: ['x', 1, 3, 4, 2, 1], barre: { fret: 6, fromString: 5, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'A#m': { frets: ['x', 1, 3, 3, 2, 1], fingers: ['x', 1, 3, 4, 2, 1], barre: { fret: 1, fromString: 5, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },
  'Bbm': { frets: ['x', 1, 3, 3, 2, 1], fingers: ['x', 1, 3, 4, 2, 1], barre: { fret: 1, fromString: 5, toString: 1 }, quality: 'Minor', intervals: [0, 3, 7] },

  // 7th & Sus Chords
  'C7': { frets: ['x', 3, 2, 3, 1, 0], fingers: ['x', 3, 2, 4, 1, 0], quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'C#7': { frets: ['x', 4, 6, 4, 6, 4], fingers: ['x', 1, 3, 1, 4, 1], barre: { fret: 4, fromString: 5, toString: 1 }, quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'D7': { frets: ['x', 'x', 0, 2, 1, 2], fingers: ['x', 'x', 0, 2, 1, 3], quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'D#7': { frets: ['x', 6, 8, 6, 8, 6], fingers: ['x', 1, 3, 1, 4, 1], barre: { fret: 6, fromString: 5, toString: 1 }, quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'E7': { frets: [0, 2, 0, 1, 0, 0], fingers: [0, 2, 0, 1, 0, 0], quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'F7': { frets: [1, 3, 1, 2, 1, 1], fingers: [1, 3, 1, 2, 1, 1], barre: { fret: 1, fromString: 6, toString: 1 }, quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'F#7': { frets: [2, 4, 2, 3, 2, 2], fingers: [1, 3, 1, 2, 1, 1], barre: { fret: 2, fromString: 6, toString: 1 }, quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'G7': { frets: [3, 2, 0, 0, 0, 1], fingers: [3, 2, 0, 0, 0, 1], quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'G#7': { frets: [4, 6, 4, 5, 4, 4], fingers: [1, 3, 1, 2, 1, 1], barre: { fret: 4, fromString: 6, toString: 1 }, quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'A7': { frets: ['x', 0, 2, 0, 2, 0], fingers: ['x', 0, 2, 0, 3, 0], quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'A#7': { frets: ['x', 1, 3, 1, 3, 1], fingers: ['x', 1, 3, 1, 4, 1], barre: { fret: 1, fromString: 5, toString: 1 }, quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'B7': { frets: ['x', 2, 1, 2, 0, 2], fingers: ['x', 2, 1, 3, 0, 4], quality: 'Dominant 7th', intervals: [0, 4, 7, 10] },
  'Am7': { frets: ['x', 0, 2, 0, 1, 0], fingers: ['x', 0, 2, 0, 1, 0], quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'Bm7': { frets: ['x', 2, 4, 2, 3, 2], fingers: ['x', 1, 3, 1, 2, 1], barre: { fret: 2, fromString: 5, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'Cm7': { frets: ['x', 3, 5, 3, 4, 3], fingers: ['x', 1, 3, 1, 2, 1], barre: { fret: 3, fromString: 5, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'Dm7': { frets: ['x', 'x', 0, 2, 1, 1], fingers: ['x', 'x', 0, 2, 1, 1], barre: { fret: 1, fromString: 2, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'Em7': { frets: [0, 2, 0, 0, 0, 0], fingers: [0, 2, 0, 0, 0, 0], quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'Fm7': { frets: [1, 3, 1, 1, 1, 1], fingers: [1, 3, 1, 1, 1, 1], barre: { fret: 1, fromString: 6, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'F#m7': { frets: [2, 4, 2, 2, 2, 2], fingers: [1, 3, 1, 1, 1, 1], barre: { fret: 2, fromString: 6, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'Gm7': { frets: [3, 5, 3, 3, 3, 3], fingers: [1, 3, 1, 1, 1, 1], barre: { fret: 3, fromString: 6, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'Cmaj7': { frets: ['x', 3, 2, 0, 0, 0], fingers: ['x', 3, 2, 0, 0, 0], quality: 'Major 7th', intervals: [0, 4, 7, 11] },
  'Fmaj7': { frets: ['x', 'x', 3, 2, 1, 0], fingers: ['x', 'x', 3, 2, 1, 0], quality: 'Major 7th', intervals: [0, 4, 7, 11] },
  'Gmaj7': { frets: [3, 'x', 0, 0, 0, 2], fingers: [2, 'x', 0, 0, 0, 1], quality: 'Major 7th', intervals: [0, 4, 7, 11] },
  'Dsus4': { frets: ['x', 'x', 0, 2, 3, 3], fingers: ['x', 'x', 0, 1, 2, 3], quality: 'Suspended 4th', intervals: [0, 5, 7] },
  'Asus4': { frets: ['x', 0, 2, 2, 3, 0], fingers: ['x', 0, 1, 2, 3, 0], quality: 'Suspended 4th', intervals: [0, 5, 7] },
  'Bsus4': { frets: ['x', 2, 4, 4, 5, 2], fingers: ['x', 1, 2, 3, 4, 1], barre: { fret: 2, fromString: 5, toString: 1 }, quality: 'Suspended 4th', intervals: [0, 5, 7] },
  'Esus4': { frets: [0, 2, 2, 2, 0, 0], fingers: [0, 1, 2, 3, 0, 0], quality: 'Suspended 4th', intervals: [0, 5, 7] },
  'Csus4': { frets: ['x', 3, 3, 0, 1, 1], fingers: ['x', 3, 4, 0, 1, 1], barre: { fret: 1, fromString: 2, toString: 1 }, quality: 'Suspended 4th', intervals: [0, 5, 7] },
  'Gsus4': { frets: [3, 3, 0, 0, 1, 3], fingers: [2, 3, 0, 0, 1, 4], quality: 'Suspended 4th', intervals: [0, 5, 7] },
  'C6': { frets: ['x', 3, 2, 2, 1, 0], fingers: ['x', 3, 2, 2, 1, 0], quality: 'Major', intervals: [0, 4, 7, 9] },
  'G6': { frets: [3, 2, 0, 0, 0, 0], fingers: [2, 1, 0, 0, 0, 0], quality: 'Major', intervals: [0, 4, 7, 9] },
  'Dm/G': { frets: [3, 'x', 0, 2, 3, 1], fingers: [3, 'x', 0, 2, 4, 1], quality: 'Minor', intervals: [0, 3, 7] },
  // Common m7 / maj7 / sus2 / dim / aug shapes
  'C#m7': { frets: ['x', 4, 6, 4, 5, 4], fingers: ['x', 1, 3, 1, 2, 1], barre: { fret: 4, fromString: 5, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'D#m7': { frets: ['x', 6, 8, 6, 7, 6], fingers: ['x', 1, 3, 1, 2, 1], barre: { fret: 6, fromString: 5, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'G#m7': { frets: [4, 6, 4, 4, 4, 4], fingers: [1, 3, 1, 1, 1, 1], barre: { fret: 4, fromString: 6, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'A#m7': { frets: ['x', 1, 3, 1, 2, 1], fingers: ['x', 1, 3, 1, 2, 1], barre: { fret: 1, fromString: 5, toString: 1 }, quality: 'Minor 7th', intervals: [0, 3, 7, 10] },
  'Dsus2': { frets: ['x', 'x', 0, 2, 3, 0], fingers: ['x', 'x', 0, 1, 3, 0], quality: 'Suspended 2nd', intervals: [0, 2, 7] },
  'Asus2': { frets: ['x', 0, 2, 2, 0, 0], fingers: ['x', 0, 1, 2, 0, 0], quality: 'Suspended 2nd', intervals: [0, 2, 7] },
  'Csus2': { frets: ['x', 3, 0, 0, 1, 3], fingers: ['x', 2, 0, 0, 1, 3], quality: 'Suspended 2nd', intervals: [0, 2, 7] },
  'Gsus2': { frets: [3, 0, 0, 0, 3, 3], fingers: [2, 0, 0, 0, 3, 4], quality: 'Suspended 2nd', intervals: [0, 2, 7] },
  'Esus2': { frets: [0, 2, 4, 4, 0, 0], fingers: [0, 1, 3, 4, 0, 0], quality: 'Suspended 2nd', intervals: [0, 2, 7] },
};

function buildMovableChordVoicing(root: string, quality: ChordQuality): GuitarChordDefinition | null {
  const pc = CHROMATIC_NOTES.indexOf(root.toUpperCase());
  if (pc === -1) return null;

  // Root fret on A string (midi 45 -> pc 9) and Low E string (midi 40 -> pc 4)
  const aFret = (pc - 9 + 12) % 12;
  const eFret = (pc - 4 + 12) % 12;

  if (quality === 'Diminished') {
    const f = aFret === 0 ? 0 : aFret;
    return {
      frets: ['x', f, f + 1, f + 2, f + 1, 'x'],
      fingers: ['x', f === 0 ? 0 : 1, 2, 4, 3, 'x'],
      quality: 'Diminished',
      intervals: [0, 3, 6],
    };
  }

  if (quality === 'Augmented') {
    if (aFret >= 2 && aFret <= 8) {
      return {
        frets: ['x', aFret, aFret - 1, aFret - 2, aFret - 2, 'x'],
        fingers: ['x', 4, 3, 1, 1, 'x'],
        barre: { fret: aFret - 2, fromString: 3, toString: 2 },
        quality: 'Augmented',
        intervals: [0, 4, 8],
      };
    }
    const f = eFret < 3 ? eFret + 12 : eFret;
    return {
      frets: [f, f - 1, f - 2, f - 3, 'x', 'x'],
      fingers: [4, 3, 2, 1, 'x', 'x'],
      quality: 'Augmented',
      intervals: [0, 4, 8],
    };
  }

  if (quality === 'Suspended 2nd') {
    const f = aFret === 0 ? 0 : aFret;
    return {
      frets: ['x', f, f + 2, f + 2, f, f],
      fingers: f === 0 ? ['x', 0, 1, 2, 0, 0] : ['x', 1, 3, 4, 1, 1],
      barre: f > 0 ? { fret: f, fromString: 5, toString: 1 } : undefined,
      quality: 'Suspended 2nd',
      intervals: [0, 2, 7],
    };
  }

  if (quality === 'Suspended 4th') {
    const f = aFret === 0 ? 0 : aFret;
    return {
      frets: ['x', f, f + 2, f + 2, f + 3, f],
      fingers: f === 0 ? ['x', 0, 1, 2, 3, 0] : ['x', 1, 2, 3, 4, 1],
      barre: f > 0 ? { fret: f, fromString: 5, toString: 1 } : undefined,
      quality: 'Suspended 4th',
      intervals: [0, 5, 7],
    };
  }

  if (quality === 'Major 7th') {
    const f = aFret === 0 ? 0 : aFret;
    return {
      frets: ['x', f, f + 2, f + 1, f + 2, f],
      fingers: f === 0 ? ['x', 0, 2, 1, 3, 0] : ['x', 1, 3, 2, 4, 1],
      barre: f > 0 ? { fret: f, fromString: 5, toString: 1 } : undefined,
      quality: 'Major 7th',
      intervals: [0, 4, 7, 11],
    };
  }

  if (quality === 'Minor 7th') {
    const f = aFret === 0 ? 0 : aFret;
    return {
      frets: ['x', f, f + 2, f, f + 1, f],
      fingers: f === 0 ? ['x', 0, 2, 0, 1, 0] : ['x', 1, 3, 1, 2, 1],
      barre: f > 0 ? { fret: f, fromString: 5, toString: 1 } : undefined,
      quality: 'Minor 7th',
      intervals: [0, 3, 7, 10],
    };
  }

  return null;
}

export function getGuitarChordVoicing(chordStr: string): GuitarChordDefinition {
  const clean = chordStr.trim();
  if (COMMON_GUITAR_CHORDS[clean]) return COMMON_GUITAR_CHORDS[clean];

  const baseChord = clean.includes('/') ? clean.split('/')[0].trim() : clean;
  if (COMMON_GUITAR_CHORDS[baseChord]) return COMMON_GUITAR_CHORDS[baseChord];

  const { root, quality } = parseChordComponents(baseChord);
  const suffix =
    quality === 'Minor'
      ? 'm'
      : quality === 'Dominant 7th'
      ? '7'
      : quality === 'Major 7th'
      ? 'maj7'
      : quality === 'Minor 7th'
      ? 'm7'
      : quality === 'Suspended 4th'
      ? 'sus4'
      : quality === 'Suspended 2nd'
      ? 'sus2'
      : quality === 'Diminished'
      ? 'dim'
      : quality === 'Augmented'
      ? 'aug'
      : '';
  const lookupKey = `${root}${suffix}`;
  if (COMMON_GUITAR_CHORDS[lookupKey]) {
    return COMMON_GUITAR_CHORDS[lookupKey];
  }

  const movable = buildMovableChordVoicing(root, quality);
  if (movable) return movable;

  return COMMON_GUITAR_CHORDS[root] || COMMON_GUITAR_CHORDS['C'];
}

/**
 * Parses a chord string like "C", "Am", "G7", "F#m", "Bb" into its constituent root note and quality.
 */
export function parseChordComponents(chordStr: string): { root: string; quality: ChordQuality } {
  const clean = chordStr.trim();
  // Match Root (A-G, optional # or b) and suffix
  const match = clean.match(/^([A-G][#b]?)(.*)$/);
  if (!match) {
    return { root: 'C', quality: 'Major' };
  }

  let root = match[1];
  // Standardize flats to sharps for lookup
  const flatToSharp: Record<string, string> = {
    'Db': 'C#',
    'Eb': 'D#',
    'Gb': 'F#',
    'Ab': 'G#',
    'Bb': 'A#',
  };
  if (flatToSharp[root]) {
    root = flatToSharp[root];
  }

  const suffix = match[2].toLowerCase();
  let quality: ChordQuality = 'Major';

  if (suffix === 'm' || suffix === 'min' || suffix === '-') {
    quality = 'Minor';
  } else if (suffix === '7' || suffix === 'dom7') {
    quality = 'Dominant 7th';
  } else if (suffix === 'maj7' || suffix === 'm7' && match[2].includes('maj')) {
    quality = 'Major 7th';
  } else if (suffix === 'm7' || suffix === 'min7') {
    quality = 'Minor 7th';
  } else if (suffix === 'dim' || suffix === 'dim7' || suffix === '°') {
    quality = 'Diminished';
  } else if (suffix === 'aug' || suffix === '+') {
    quality = 'Augmented';
  } else if (suffix === 'sus4' || suffix === 'sus') {
    quality = 'Suspended 4th';
  } else if (suffix === 'sus2') {
    quality = 'Suspended 2nd';
  } else if (suffix === '5') {
    quality = 'Power 5th';
  }

  return { root, quality };
}

/**
 * Calculates Roman Numeral representation relative to Tonic (RootKey).
 * In Bilawal Thaat (Major):
 * 0 (Sa) = I
 * 2 (Re) = ii (or II)
 * 4 (Ga) = iii (or III)
 * 5 (Ma) = IV
 * 7 (Pa) = V
 * 9 (Dha) = vi (or VI)
 * 11 (Ni) = vii°
 */
export function calculateRomanNumeral(relativePitchMod12: number, quality: ChordQuality): string {
  const romanMapMajor = ['I', '♭II', 'ii', '♭III', 'iii', 'IV', '♯IV', 'V', '♭VI', 'vi', '♭VII', 'vii°'];
  const baseNumeral = romanMapMajor[relativePitchMod12] || 'I';

  if (quality === 'Minor') {
    return baseNumeral.toLowerCase();
  }
  if (quality === 'Dominant 7th') {
    return `${baseNumeral}7`;
  }
  if (quality === 'Major 7th') {
    return `${baseNumeral}maj7`;
  }
  if (quality === 'Minor 7th') {
    return `${baseNumeral.toLowerCase()}7`;
  }
  if (quality === 'Diminished') {
    return `${baseNumeral.toLowerCase()}°`;
  }
  if (quality === 'Augmented') {
    return `${baseNumeral}+`;
  }
  if (quality === 'Suspended 4th') {
    return `${baseNumeral}sus4`;
  }
  return baseNumeral;
}

/**
 * Extracts and groups chord progressions from transcribed notes or chord markers.
 */
export function analyzeChordProgressions(
  notes: NotationNote[],
  rootKey: string = 'C'
): StructuredChord[] {
  if (!notes || notes.length === 0) return [];

  const progressions: StructuredChord[] = [];
  const rootIndex = CHROMATIC_NOTES.indexOf(rootKey.toUpperCase());
  const safeRootIndex = rootIndex === -1 ? 0 : rootIndex;

  let currentChordStr: string | null = null;
  let currentStartBeat = 0;
  let currentDuration = 0;
  let currentBeat = 0;

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    const chordOnNote = note.chord ? note.chord.trim() : null;

    if (chordOnNote) {
      if (chordOnNote !== currentChordStr) {
        // Close previous chord if open
        if (currentChordStr) {
          progressions.push(
            buildStructuredChord(
              currentChordStr,
              currentDuration,
              currentStartBeat,
              safeRootIndex
            )
          );
        }
        currentChordStr = chordOnNote;
        currentStartBeat = currentBeat;
        currentDuration = note.duration;
      } else {
        currentDuration += note.duration;
      }
    } else {
      // If no chord is explicitly attached to this note, extend previous or assign default root chord
      if (currentChordStr) {
        currentDuration += note.duration;
      } else {
        currentChordStr = rootKey; // Default tonic chord
        currentStartBeat = currentBeat;
        currentDuration = note.duration;
      }
    }

    currentBeat += note.duration;
  }

  // Push final chord
  if (currentChordStr) {
    progressions.push(
      buildStructuredChord(
        currentChordStr,
        currentDuration,
        currentStartBeat,
        safeRootIndex
      )
    );
  }

  return progressions;
}

/**
 * Builds a single StructuredChord object with full musicology attributes.
 */
export function buildStructuredChord(
  chordStr: string,
  duration: number,
  startBeat: number,
  rootKeyIndex: number
): StructuredChord {
  const { root, quality } = parseChordComponents(chordStr);
  const chordRootIndex = CHROMATIC_NOTES.indexOf(root.toUpperCase());
  const safeChordRootIndex = chordRootIndex === -1 ? 0 : chordRootIndex;

  // Relative pitch of chord root compared to scale root (Sa)
  const rootRelativePitch = ((safeChordRootIndex - rootKeyIndex) % 12 + 12) % 12;
  const { swara } = pitchToSwara(rootRelativePitch);
  const bengaliInfo = BENGALI_SWARA_MAP[swara] || { name: 'সা', symbol: 'সা' };
  const romanNumeral = calculateRomanNumeral(rootRelativePitch, quality);

  // Look up guitar chord frets & fingerings
  const chordData = getGuitarChordVoicing(chordStr);

  const notesInChord = chordData.intervals.map((semitones) => {
    const noteIdx = (safeChordRootIndex + semitones) % 12;
    return CHROMATIC_NOTES[noteIdx];
  });

  return {
    chord: chordStr,
    root,
    rootRelativePitch,
    rootSwara: swara,
    rootBengaliSwara: bengaliInfo.name,
    quality,
    romanNumeral,
    duration,
    startBeat,
    guitarFrets: chordData.frets,
    guitarFingers: chordData.fingers,
    guitarBarre: chordData.barre,
    notesInChord,
  };
}

/**
 * Extracts chords directly from lyric text with bracketed chords e.g.
 * "[C] Twinkle [G] twinkle [F] little [C] star"
 */
export function extractChordsFromRawLyrics(text: string): { chord: string; textPosition: number }[] {
  const chords: { chord: string; textPosition: number }[] = [];
  const regex = /\[([A-G][#b]?[a-zA-Z0-9]*)\]/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    chords.push({
      chord: match[1],
      textPosition: match.index,
    });
  }

  return chords;
}

/**
 * Transposes a single chromatic note key (e.g. "C", "F#", "Bb") by a semitone offset.
 */
export function transposeRootKey(rootKey: string, semitones: number): string {
  const flatToSharp: Record<string, string> = {
    Db: 'C#',
    Eb: 'D#',
    Gb: 'F#',
    Ab: 'G#',
    Bb: 'A#',
  };
  const normalized = flatToSharp[rootKey.trim()] || rootKey.trim();
  const idx = CHROMATIC_NOTES.indexOf(normalized.toUpperCase());
  const safeIdx = idx === -1 ? 0 : idx;
  const targetIdx = ((safeIdx + semitones) % 12 + 12) % 12;
  return CHROMATIC_NOTES[targetIdx];
}

/**
 * Transposes a guitar chord symbol (e.g., "Am7", "F#m", "Bb", "G/B") by semitones
 * while preserving chord quality, extensions, and slash bass notes.
 */
export function transposeChordSymbol(chordStr: string, semitones: number): string {
  const clean = chordStr.trim();
  if (!clean || semitones === 0) return clean;

  if (clean.includes('/')) {
    const [mainPart, bassPart] = clean.split('/');
    return `${transposeChordSymbol(mainPart, semitones)}/${transposeRootKey(bassPart, semitones)}`;
  }

  const match = clean.match(/^([A-G][#b]?)(.*)$/);
  if (!match) return clean;

  const transposedRoot = transposeRootKey(match[1], semitones);
  return `${transposedRoot}${match[2]}`;
}

