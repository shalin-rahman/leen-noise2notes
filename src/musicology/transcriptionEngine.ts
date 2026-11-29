/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  BENGALI_SWARA_MAP,
  NotationNote,
  OctaveName,
  SWARA_INFO,
  SwaraName,
  calculatePitch,
  getOptimalGuitarPosition,
  normalizeSwaraName,
  pitchToMidiAndNoteName,
} from './swaraCalculator';
import { StructuredChord, analyzeChordProgressions } from './chordAnalyzer';

/**
 * Creates a complete NotationNote enriched with Swara, Bengali, Guitar note, and Guitar fret position.
 */
export function createNotationNote(
  id: string,
  swara: SwaraName,
  octave: OctaveName,
  octaveOffset: number,
  duration: number = 1,
  lyrics?: string,
  chord?: string,
  rootKey: string = 'C',
  section?: string
): NotationNote {
  const pitch = calculatePitch(swara, octaveOffset);
  const bengaliInfo = BENGALI_SWARA_MAP[swara] || { name: 'সা', symbol: 'সা' };
  const { noteName } = pitchToMidiAndNoteName(pitch, rootKey);
  const guitarPosition = getOptimalGuitarPosition(pitch, rootKey);

  return {
    id,
    swara,
    bengaliSwara: bengaliInfo.name,
    bengaliSymbol: bengaliInfo.symbol,
    octave,
    octaveOffset,
    pitch,
    duration,
    lyrics: lyrics || swara,
    chord,
    guitarNote: noteName,
    guitarPosition,
    section,
  };
}

/**
 * Parses raw text input (Sargam notes, lyrics with chords/swaras, Bengali swaras, or guitar chords)
 * and returns a clean, valid array of NotationNote objects with strictly computed relative pitches.
 * Handles embedded chord annotations like [C], [Am], [G7], etc.
 */
export function transcribeRawInput(rawText: string, rootKey: string = 'C'): NotationNote[] {
  if (!rawText || !rawText.trim()) return [];

  const notes: NotationNote[] = [];
  const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean);

  let noteCounter = 1;
  let activeChord: string | undefined = undefined;

  for (const line of lines) {
    if (line.startsWith('#') || line.startsWith('//')) continue;

    // Scan line tokens
    const tokens = line.split(/\s+/);

    for (const token of tokens) {
      // Check if this token is a standalone chord marker: [C], [Am], [G7] or (C), (Am)
      const standaloneChordMatch = token.match(/^\[([A-G][#b]?[a-zA-Z0-9]*)\]$/);
      if (standaloneChordMatch) {
        activeChord = standaloneChordMatch[1];
        continue;
      }

      // Check if token has chord attached: [C]lyric(Swara)
      const chordWithTokenMatch = token.match(/^\[([A-G][#b]?[a-zA-Z0-9]*)\](.*)$/);
      let remainingToken = token;
      if (chordWithTokenMatch) {
        activeChord = chordWithTokenMatch[1];
        remainingToken = chordWithTokenMatch[2];
      }

      // Matches pattern: lyric(Swara) or lyric[Swara] e.g. "purano(S)" or "দিনের[গ]"
      const matchWordSwara = remainingToken.match(/^([^\(\)\[\]]+)[\(\[](.*?)[\)\]]$/);
      if (matchWordSwara) {
        const lyric = matchWordSwara[1];
        const swaraToken = matchWordSwara[2];
        const parsed = parseSingleSwaraToken(swaraToken);
        if (parsed) {
          notes.push(
            createNotationNote(
              `note-${noteCounter++}`,
              parsed.swara,
              parsed.octave,
              parsed.octaveOffset,
              1,
              lyric,
              parsed.chord || activeChord,
              rootKey
            )
          );
        }
        continue;
      }

      // Check standard token
      const parsed = parseSingleSwaraToken(remainingToken);
      if (parsed) {
        notes.push(
          createNotationNote(
            `note-${noteCounter++}`,
            parsed.swara,
            parsed.octave,
            parsed.octaveOffset,
            1,
            parsed.lyrics || parsed.swara,
            parsed.chord || activeChord,
            rootKey
          )
        );
      }
    }
  }

  return notes;
}

/**
 * Parses a single token into Swara and Octave.
 */
export function parseSingleSwaraToken(token: string): {
  swara: SwaraName;
  octave: OctaveName;
  octaveOffset: number;
  lyrics?: string;
  chord?: string;
} | null {
  let clean = token.trim();
  if (!clean || clean === '|' || clean === '-' || clean === '/') return null;

  let octaveOffset = 0;
  let octaveName: OctaveName = 'Madhya';

  // Check prefix octave dots
  if (clean.startsWith('..')) {
    octaveOffset = -2;
    octaveName = 'Ati-Mandra';
    clean = clean.substring(2);
  } else if (clean.startsWith('.') || clean.startsWith('_')) {
    octaveOffset = -1;
    octaveName = 'Mandra';
    clean = clean.substring(1);
  }

  // Check suffix octave marks
  if (clean.endsWith("''") || clean.endsWith('^^') || clean.endsWith('+2')) {
    octaveOffset = 2;
    octaveName = 'Ati-Taar';
    clean = clean.replace(/(''|\^\^|\+2)$/, '');
  } else if (clean.endsWith("'") || clean.endsWith('^') || clean.endsWith('+1')) {
    octaveOffset = 1;
    octaveName = 'Taar';
    clean = clean.replace(/('|\^|\+1)$/, '');
  } else if (clean.endsWith('-1')) {
    octaveOffset = -1;
    octaveName = 'Mandra';
    clean = clean.replace(/-1$/, '');
  } else if (clean.endsWith('-2')) {
    octaveOffset = -2;
    octaveName = 'Ati-Mandra';
    clean = clean.replace(/-2$/, '');
  }

  clean = clean.replace(/[,;:]+$/, '');

  // Bengali swaras
  if (clean === 'সা' || clean === 'স') return { swara: 'Sa', octave: octaveName, octaveOffset, lyrics: 'সা' };
  if (clean === 'ঋ' || clean.includes('কোমল রে') || clean === 'রে♭') return { swara: 'Komal-Re', octave: octaveName, octaveOffset, lyrics: 'ঋ' };
  if (clean === 'র' || clean === 'রে' || clean.includes('শুদ্ধ রে')) return { swara: 'Re', octave: octaveName, octaveOffset, lyrics: 'রে' };
  if (clean === 'জ্ঞ' || clean.includes('কোমল গা') || clean === 'গা♭') return { swara: 'Komal-Ga', octave: octaveName, octaveOffset, lyrics: 'জ্ঞ' };
  if (clean === 'গ' || clean === 'গা' || clean.includes('শুদ্ধ গা')) return { swara: 'Ga', octave: octaveName, octaveOffset, lyrics: 'গা' };
  if (clean === 'হ্ম' || clean.includes('তীব্র মা') || clean.includes('কড়ি মা') || clean === 'মা♯') return { swara: 'Teevra-Ma', octave: octaveName, octaveOffset, lyrics: 'হ্ম' };
  if (clean === 'ম' || clean === 'মা' || clean.includes('শুদ্ধ মা')) return { swara: 'Ma', octave: octaveName, octaveOffset, lyrics: 'মা' };
  if (clean === 'প' || clean === 'পা') return { swara: 'Pa', octave: octaveName, octaveOffset, lyrics: 'পা' };
  if (clean === 'দ' || clean.includes('কোমল ধা') || clean === 'ধা♭') return { swara: 'Komal-Dha', octave: octaveName, octaveOffset, lyrics: 'দ' };
  if (clean === 'ধ' || clean === 'ধা' || clean.includes('শুদ্ধ ধা')) return { swara: 'Dha', octave: octaveName, octaveOffset, lyrics: 'ধা' };
  if (clean === 'ণ' || clean.includes('কোমল নি') || clean === 'নি♭') return { swara: 'Komal-Ni', octave: octaveName, octaveOffset, lyrics: 'ণ' };
  if (clean === 'ন' || clean === 'নি' || clean.includes('শুদ্ধ নি')) return { swara: 'Ni', octave: octaveName, octaveOffset, lyrics: 'নি' };

  // English / Standard tokens
  const lower = clean.toLowerCase();
  let detectedSwara: SwaraName | null = null;

  if (clean === 'S' || lower === 'sa' || lower === 'do') detectedSwara = 'Sa';
  else if (clean === 'r' || lower === 'komal-re' || lower === 'koma-re' || lower === 'k-re' || lower === 'reb' || lower === 'ra') detectedSwara = 'Komal-Re';
  else if (clean === 'R' || lower === 're' || lower === 'ray') detectedSwara = 'Re';
  else if (clean === 'g' || lower === 'komal-ga' || lower === 'k-ga' || lower === 'gab' || lower === 'me') detectedSwara = 'Komal-Ga';
  else if (clean === 'G' || lower === 'ga' || lower === 'mi') detectedSwara = 'Ga';
  else if (clean === 'm' || lower === 'ma' || lower === 'fa') detectedSwara = 'Ma';
  else if (clean === "M'" || clean === 'M#' || clean === 'tM' || clean === 'M' || lower === 'teevra-ma' || lower === 't-ma' || lower === 'fi') detectedSwara = 'Teevra-Ma';
  else if (clean === 'P' || clean === 'p' || lower === 'pa' || lower === 'sol' || lower === 'so') detectedSwara = 'Pa';
  else if (clean === 'd' || lower === 'komal-dha' || lower === 'k-dha' || lower === 'dhab' || lower === 'le') detectedSwara = 'Komal-Dha';
  else if (clean === 'D' || lower === 'dha' || lower === 'la') detectedSwara = 'Dha';
  else if (clean === 'n' || lower === 'komal-ni' || lower === 'k-ni' || lower === 'nib' || lower === 'te') detectedSwara = 'Komal-Ni';
  else if (clean === 'N' || lower === 'ni' || lower === 'ti') detectedSwara = 'Ni';
  else {
    try {
      const normalized = normalizeSwaraName(clean);
      if (normalized) detectedSwara = normalized;
    } catch {
      return null;
    }
  }

  if (!detectedSwara) return null;

  return {
    swara: detectedSwara,
    octave: octaveName,
    octaveOffset,
    lyrics: clean,
  };
}

/**
 * Returns clean, raw executable JSON representation with zero markdown wrappers.
 * Supports:
 * - 'chords': Clean JSON array of identified structured chord progressions (root, quality, duration, etc.)
 * - 'standard': Clean JSON array of transcribed notes with guitar, bengali, pitch, and chord references
 * - 'full': Structured JSON containing both 'chordProgressions' and 'notes'
 * - 'compact': Minimal pitch array [0, 2, 4, ...]
 */
export function formatAsRawExecutableJson(
  notes: NotationNote[],
  rootKey: string = 'C',
  formatType: 'standard' | 'chords' | 'full' | 'compact' = 'standard'
): string {
  const progressions = analyzeChordProgressions(notes, rootKey);

  if (formatType === 'chords') {
    // Array of chord progressions with root, quality, and duration
    const chordJsonArray = progressions.map((prog) => ({
      chord: prog.chord,
      root: prog.root,
      rootRelativePitch: prog.rootRelativePitch,
      rootSwara: prog.rootSwara,
      rootBengaliSwara: prog.rootBengaliSwara,
      quality: prog.quality,
      romanNumeral: prog.romanNumeral,
      duration: prog.duration,
      startBeat: prog.startBeat,
      guitarFrets: prog.guitarFrets,
      notesInChord: prog.notesInChord,
    }));
    return JSON.stringify(chordJsonArray, null, 2);
  }

  if (formatType === 'compact') {
    return JSON.stringify(notes.map((n) => n.pitch), null, 2);
  }

  if (formatType === 'full') {
    const fullPayload = {
      thaat: 'Bilawal Thaat (Major Scale)',
      rootKey,
      chordProgressions: progressions.map((prog) => ({
        chord: prog.chord,
        root: prog.root,
        rootRelativePitch: prog.rootRelativePitch,
        rootSwara: prog.rootSwara,
        rootBengaliSwara: prog.rootBengaliSwara,
        quality: prog.quality,
        romanNumeral: prog.romanNumeral,
        duration: prog.duration,
        startBeat: prog.startBeat,
        guitarFrets: prog.guitarFrets,
      })),
      notes: notes.map((note) => ({
        note: note.swara,
        bengaliSwara: note.bengaliSwara,
        bengaliSymbol: note.bengaliSymbol,
        octave: note.octave === 'Madhya' ? 'Madhya Saptak' : note.octave === 'Taar' ? 'Taar Saptak' : `${note.octave} Saptak`,
        octaveOffset: note.octaveOffset,
        pitch: note.pitch,
        guitarNote: note.guitarNote,
        guitarFret: note.guitarPosition ? { string: note.guitarPosition.stringNumber, fret: note.guitarPosition.fret } : null,
        chord: note.chord || null,
        duration: note.duration,
        lyrics: note.lyrics || note.swara,
      })),
    };
    return JSON.stringify(fullPayload, null, 2);
  }

  // Standard notation array with embedded chord info
  const standardArray = notes.map((note) => ({
    note: note.swara,
    bengaliSwara: note.bengaliSwara,
    octave: note.octave === 'Madhya' ? 'Madhya Saptak' : note.octave === 'Taar' ? 'Taar Saptak' : `${note.octave} Saptak`,
    octaveOffset: note.octaveOffset,
    pitch: note.pitch,
    guitarNote: note.guitarNote,
    guitarFret: note.guitarPosition ? { string: note.guitarPosition.stringNumber, fret: note.guitarPosition.fret } : null,
    chord: note.chord || null,
    duration: note.duration,
    lyrics: note.lyrics || note.swara,
  }));

  return JSON.stringify(standardArray, null, 2);
}
