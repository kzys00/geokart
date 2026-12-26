/**
 * Pure Web Audio API Multi-Track Fusion BGM & SFX Engine (Zero External Audio URLs!)
 *
 * Upgrade Highlights:
 * - Full 32-bar song structures: Aメロ (8) -> Bメロ (8) -> サビ/Main Theme (8) -> ブリッジ (8)
 * - 6 simultaneous tracks: Lead Melody, Harmony/Counter-Melody, Bassline,
 *   Chord Arpeggio / Comping, Regional Flavor Pad/Strings/Brass, and Full Drum Kit
 *   (Kick, Snare, Closed/Open Hi-Hat, Crash Cymbal on section transitions!)
 * - Distinct musical compositions for:
 *   - Title Screen (Heroic World Tour Fusion)
 *   - World Select / Garage (Smooth City-Pop Electric Piano Lounge)
 *   - Race BGM tailored by world region:
 *       asia_me        -> Pentatonic Electro-Fusion (plucked synth + driving bass)
 *       europe         -> Grand Prix Strings & Harpsichord Fusion
 *       americas       -> Brass & Funk-Bass Highway Groove
 *       oceania_africa -> Sunlit World-Beat Marimba Fusion
 *   - Final Lap (Fanfare + 1.2x tempo + +1 semitone key-up + double-time energy!)
 *   - Star Invincible override
 *   - Results Podium Fanfare & March
 * - Continuous RPM-linked engine, drift tire screech, and crisp one-shot SFX.
 */

import type { BgmFlavor, BgmThemeConfig, CourseId, WorldRegion } from './types';
import { getCourse } from './worlds';

export type BgmMode = 'none' | 'title' | 'garage' | 'race' | 'race_final' | 'star' | 'results';

interface SectionChart {
  chords: number[][]; // 8 bars of MIDI chord notes
  bassPattern: number[]; // 8 steps per bar relative offsets or scale degrees
  lead: number[]; // 64 eighth-note steps (8 bars x 8 steps), 0 = rest, -1 = tie
  counter: number[]; // 64 eighth-note steps
  kick: number[]; // 8 steps per bar (1 = hit)
  snare: number[]; // 8 steps per bar (1 = hit)
  hat: number[]; // 8 steps per bar (1 = closed, 2 = open)
}

interface SongArrangement {
  bpm: number;
  baseKeyMidi: number; // root offset reference
  leadWave: OscillatorType;
  counterWave: OscillatorType;
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  flavorMode:
    | 'fusion'
    | 'citypop'
    | 'asia'
    | 'europe'
    | 'americas'
    | 'oceania'
    | 'star'
    | 'results'
    | BgmFlavor;
  sections: [SectionChart, SectionChart, SectionChart, SectionChart]; // A, B, Chorus, Bridge (32 bars total!)
}

/** Build a dense 64-step melody from bar motifs for zero monotony */
function expandBars(bars: number[][]): number[] {
  const out: number[] = [];
  for (const bar of bars) {
    for (let i = 0; i < 8; i++) out.push(bar[i] ?? 0);
  }
  return out;
}

const TITLE_SONG: SongArrangement = {
  bpm: 120,
  baseKeyMidi: 62, // D Major
  leadWave: 'sawtooth',
  counterWave: 'triangle',
  bassWave: 'sawtooth',
  arpWave: 'triangle',
  flavorMode: 'fusion',
  sections: [
    // Aメロ (8 bars)
    {
      chords: [
        [50, 54, 57, 61], [50, 54, 57, 61], [47, 50, 54, 57], [47, 50, 54, 57],
        [43, 47, 50, 54], [43, 47, 50, 54], [45, 49, 52, 55], [45, 49, 52, 57],
      ],
      bassPattern: [0, 0, 12, 0, 7, 0, 10, 0],
      lead: expandBars([
        [62, 0, 66, 69, 73, 0, 74, 0],
        [73, 0, 69, 0, 66, 64, 62, 0],
        [66, 0, 69, 71, 74, 0, 73, 0],
        [71, 0, 69, 0, 66, 0, 0, 0],
        [67, 0, 71, 74, 78, 0, 76, 0],
        [74, 0, 71, 0, 67, 0, 66, 0],
        [69, 0, 73, 76, 79, 0, 78, 0],
        [76, 74, 73, 0, 69, 0, 64, 0],
      ]),
      counter: expandBars([
        [57, 0, 0, 61, 62, 0, 66, 0],
        [61, 0, 57, 0, 54, 0, 0, 0],
        [59, 0, 0, 62, 66, 0, 64, 0],
        [62, 0, 59, 0, 54, 0, 0, 0],
        [59, 0, 62, 67, 69, 0, 67, 0],
        [67, 0, 62, 0, 59, 0, 0, 0],
        [61, 0, 64, 69, 71, 0, 69, 0],
        [69, 67, 64, 0, 61, 0, 0, 0],
      ]),
      kick: [1, 0, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 1, 1, 1, 1, 1, 2, 1],
    },
    // Bメロ (8 bars)
    {
      chords: [
        [47, 50, 54, 57], [49, 52, 55, 59], [50, 54, 57, 62], [52, 55, 59, 62],
        [43, 47, 50, 54], [42, 45, 49, 52], [47, 50, 54, 59], [45, 49, 52, 55],
      ],
      bassPattern: [0, 0, 0, 7, 12, 0, 7, 5],
      lead: expandBars([
        [71, 74, 78, 0, 76, 74, 71, 0],
        [73, 76, 79, 0, 78, 76, 73, 0],
        [74, 78, 81, 0, 79, 78, 74, 0],
        [76, 0, 79, 0, 81, 0, 79, 0],
        [78, 0, 76, 74, 71, 0, 74, 0],
        [73, 0, 71, 69, 66, 0, 69, 0],
        [71, 73, 74, 76, 78, 0, 74, 0],
        [76, 0, 73, 0, 76, 79, 81, 0],
      ]),
      counter: expandBars([
        [62, 0, 66, 0, 69, 0, 66, 0],
        [64, 0, 67, 0, 71, 0, 67, 0],
        [66, 0, 69, 0, 74, 0, 69, 0],
        [67, 0, 71, 0, 74, 0, 71, 0],
        [67, 0, 62, 0, 59, 0, 62, 0],
        [64, 0, 61, 0, 57, 0, 61, 0],
        [66, 0, 69, 0, 71, 0, 69, 0],
        [69, 0, 64, 0, 69, 73, 76, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 0, 1],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 2, 1, 1, 1, 2, 1, 1],
    },
    // サビ / メインテーマ (8 bars)
    {
      chords: [
        [50, 54, 57, 62], [45, 49, 52, 57], [47, 50, 54, 59], [42, 45, 49, 54],
        [43, 47, 50, 55], [50, 54, 57, 62], [43, 47, 50, 54], [45, 49, 52, 57],
      ],
      bassPattern: [0, 12, 0, 7, 0, 12, 10, 7],
      lead: expandBars([
        [74, 0, 78, 81, 86, 0, 81, 78],
        [76, 0, 73, 76, 81, 0, 79, 76],
        [78, 0, 74, 71, 74, 0, 78, 81],
        [73, 0, 69, 0, 73, 76, 78, 0],
        [79, 0, 76, 74, 71, 0, 74, 79],
        [81, 0, 78, 74, 78, 0, 81, 83],
        [86, 0, 83, 81, 79, 0, 78, 74],
        [76, 78, 81, 0, 85, 0, 81, 0],
      ]),
      counter: expandBars([
        [69, 0, 74, 78, 81, 0, 74, 0],
        [73, 0, 69, 73, 76, 0, 73, 0],
        [74, 0, 71, 66, 71, 0, 74, 0],
        [69, 0, 66, 0, 69, 73, 74, 0],
        [74, 0, 71, 67, 67, 0, 71, 74],
        [78, 0, 74, 69, 74, 0, 78, 0],
        [79, 0, 76, 74, 74, 0, 71, 69],
        [73, 74, 76, 0, 79, 0, 76, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 1],
      hat: [2, 1, 1, 1, 2, 1, 1, 2],
    },
    // ブリッジ (8 bars)
    {
      chords: [
        [43, 47, 50, 54], [45, 49, 52, 55], [47, 50, 54, 57], [47, 50, 54, 57],
        [43, 47, 50, 54], [42, 45, 49, 52], [45, 49, 52, 55], [45, 49, 52, 57],
      ],
      bassPattern: [0, 0, 7, 0, 12, 0, 10, 7],
      lead: expandBars([
        [71, 0, 74, 0, 79, 0, 78, 0],
        [76, 0, 73, 0, 69, 0, 73, 0],
        [74, 0, 78, 0, 81, 0, 78, 0],
        [76, 74, 71, 0, 74, 0, 0, 0],
        [79, 0, 83, 0, 81, 0, 78, 0],
        [76, 0, 73, 0, 74, 0, 76, 0],
        [78, 0, 76, 74, 73, 0, 74, 76],
        [79, 0, 81, 0, 85, 0, 86, 0],
      ]),
      counter: expandBars([
        [67, 0, 0, 71, 74, 0, 71, 0],
        [69, 0, 0, 64, 61, 0, 64, 0],
        [66, 0, 71, 0, 74, 0, 71, 0],
        [69, 0, 66, 0, 66, 0, 0, 0],
        [71, 0, 74, 0, 74, 0, 71, 0],
        [69, 0, 66, 0, 69, 0, 71, 0],
        [73, 0, 71, 69, 69, 0, 71, 73],
        [74, 0, 76, 0, 79, 0, 81, 0],
      ]),
      kick: [1, 0, 0, 1, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 1, 2, 1, 1, 1, 2, 1],
    },
  ],
};

const GARAGE_SONG: SongArrangement = {
  bpm: 104,
  baseKeyMidi: 65, // F Major City-Pop Electric Piano Lounge
  leadWave: 'triangle',
  counterWave: 'sine',
  bassWave: 'triangle',
  arpWave: 'sine',
  flavorMode: 'citypop',
  sections: [
    {
      chords: [
        [53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59],
        [58, 62, 65, 69], [57, 60, 64, 67], [55, 58, 62, 65], [48, 52, 55, 58],
      ],
      bassPattern: [0, 0, 7, 10, 12, 0, 7, 0],
      lead: expandBars([
        [72, 0, 76, 0, 77, 0, 76, 72],
        [74, 0, 71, 0, 67, 0, 0, 0],
        [69, 0, 72, 0, 76, 0, 74, 72],
        [71, 0, 67, 0, 64, 0, 0, 0],
        [74, 0, 77, 81, 79, 0, 77, 0],
        [76, 0, 72, 0, 69, 0, 72, 0],
        [74, 0, 70, 0, 69, 0, 67, 0],
        [70, 0, 72, 0, 76, 0, 74, 0],
      ]),
      counter: expandBars([
        [64, 0, 69, 0, 72, 0, 69, 0],
        [62, 0, 67, 0, 64, 0, 0, 0],
        [60, 0, 65, 0, 69, 0, 65, 0],
        [62, 0, 60, 0, 59, 0, 0, 0],
        [65, 0, 69, 72, 70, 0, 69, 0],
        [67, 0, 64, 0, 60, 0, 64, 0],
        [65, 0, 62, 0, 60, 0, 58, 0],
        [64, 0, 67, 0, 70, 0, 67, 0],
      ]),
      kick: [1, 0, 0, 1, 0, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 0, 1, 1, 1, 0, 2, 1],
    },
    {
      chords: [
        [50, 53, 57, 60], [55, 58, 62, 65], [48, 52, 55, 58], [53, 57, 60, 64],
        [50, 53, 57, 60], [55, 58, 62, 65], [48, 52, 55, 59], [48, 52, 55, 58],
      ],
      bassPattern: [0, 0, 12, 0, 7, 0, 10, 7],
      lead: expandBars([
        [77, 0, 76, 74, 72, 0, 74, 0],
        [74, 0, 72, 70, 69, 0, 72, 0],
        [72, 0, 70, 67, 64, 0, 67, 0],
        [69, 0, 72, 0, 76, 0, 77, 0],
        [79, 0, 77, 74, 72, 0, 74, 77],
        [74, 0, 77, 0, 81, 0, 79, 0],
        [76, 0, 74, 0, 72, 0, 71, 0],
        [72, 74, 76, 0, 79, 0, 76, 0],
      ]),
      counter: expandBars([
        [65, 0, 0, 69, 65, 0, 0, 0],
        [62, 0, 0, 65, 62, 0, 0, 0],
        [60, 0, 0, 64, 60, 0, 0, 0],
        [64, 0, 69, 0, 72, 0, 72, 0],
        [69, 0, 0, 69, 65, 0, 0, 69],
        [65, 0, 69, 0, 72, 0, 70, 0],
        [67, 0, 65, 0, 64, 0, 62, 0],
        [64, 67, 70, 0, 72, 0, 70, 0],
      ]),
      kick: [1, 0, 0, 1, 1, 0, 0, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 1, 1, 0, 1, 1, 2, 0],
    },
    {
      chords: [
        [53, 57, 60, 64], [58, 62, 65, 69], [52, 55, 59, 62], [57, 60, 64, 67],
        [50, 53, 57, 60], [55, 58, 62, 65], [48, 52, 55, 58], [53, 57, 60, 64],
      ],
      bassPattern: [0, 7, 12, 0, 0, 7, 10, 7],
      lead: expandBars([
        [81, 0, 79, 77, 76, 0, 72, 76],
        [77, 0, 81, 84, 82, 0, 81, 0],
        [79, 0, 76, 74, 71, 0, 74, 79],
        [76, 0, 72, 0, 76, 79, 81, 0],
        [77, 0, 74, 72, 69, 0, 72, 77],
        [74, 0, 77, 81, 79, 0, 74, 0],
        [76, 0, 72, 70, 67, 0, 70, 74],
        [77, 0, 0, 76, 72, 0, 69, 0],
      ]),
      counter: expandBars([
        [72, 0, 70, 69, 67, 0, 64, 67],
        [69, 0, 72, 77, 74, 0, 72, 0],
        [71, 0, 67, 65, 62, 0, 65, 71],
        [67, 0, 64, 0, 67, 70, 72, 0],
        [69, 0, 65, 64, 60, 0, 64, 69],
        [65, 0, 69, 72, 70, 0, 65, 0],
        [67, 0, 64, 62, 60, 0, 62, 65],
        [69, 0, 0, 67, 64, 0, 60, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 0, 1],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 1, 2, 1, 1, 1, 2, 1],
    },
    {
      chords: [
        [58, 62, 65, 69], [53, 57, 60, 64], [55, 58, 62, 65], [48, 52, 55, 58],
        [57, 60, 64, 67], [50, 53, 57, 60], [55, 58, 62, 65], [48, 52, 55, 58],
      ],
      bassPattern: [0, 0, 7, 0, 12, 0, 7, 0],
      lead: expandBars([
        [74, 0, 77, 0, 81, 0, 77, 0],
        [76, 0, 72, 0, 69, 0, 72, 0],
        [74, 0, 70, 0, 74, 0, 77, 0],
        [76, 0, 79, 0, 76, 74, 72, 0],
        [72, 0, 76, 0, 79, 0, 76, 0],
        [77, 0, 74, 0, 69, 0, 74, 0],
        [74, 0, 77, 0, 81, 0, 82, 0],
        [81, 0, 79, 0, 76, 0, 72, 0],
      ]),
      counter: expandBars([
        [65, 0, 69, 0, 72, 0, 69, 0],
        [64, 0, 60, 0, 57, 0, 60, 0],
        [62, 0, 58, 0, 62, 0, 65, 0],
        [64, 0, 67, 0, 64, 62, 60, 0],
        [64, 0, 67, 0, 72, 0, 67, 0],
        [69, 0, 65, 0, 60, 0, 65, 0],
        [65, 0, 69, 0, 72, 0, 74, 0],
        [72, 0, 70, 0, 67, 0, 64, 0],
      ]),
      kick: [1, 0, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 0, 1, 1, 1, 0, 2, 1],
    },
  ],
};

/** 4 Regional Race Songs — 32 bars each (A -> B -> Chorus -> Bridge)! */
const RACE_ASIA_SONG: SongArrangement = {
  bpm: 136,
  baseKeyMidi: 64, // E minor pentatonic electro-fusion (Tokyo, Kyoto, Seoul, Taipei, Singapore, Dubai)
  leadWave: 'sawtooth',
  counterWave: 'triangle',
  bassWave: 'sawtooth',
  arpWave: 'square',
  flavorMode: 'asia',
  sections: [
    // A: Driving pentatonic groove
    {
      chords: [
        [52, 55, 59, 62], [50, 55, 57, 62], [48, 52, 55, 59], [47, 50, 54, 59],
        [52, 55, 59, 62], [50, 55, 57, 62], [45, 50, 52, 57], [47, 50, 54, 59],
      ],
      bassPattern: [0, 12, 0, 7, 10, 0, 7, 12],
      lead: expandBars([
        [76, 0, 79, 76, 74, 0, 71, 0],
        [74, 0, 71, 69, 67, 0, 69, 71],
        [72, 0, 76, 79, 81, 0, 79, 76],
        [74, 0, 71, 0, 74, 76, 79, 0],
        [76, 0, 81, 79, 76, 0, 74, 71],
        [74, 76, 79, 0, 74, 0, 71, 0],
        [69, 0, 71, 74, 76, 0, 79, 0],
        [74, 0, 76, 74, 71, 0, 67, 0],
      ]),
      counter: expandBars([
        [67, 0, 71, 67, 64, 0, 62, 0],
        [62, 0, 67, 64, 62, 0, 64, 67],
        [64, 0, 67, 71, 72, 0, 71, 67],
        [66, 0, 62, 0, 66, 67, 71, 0],
        [67, 0, 72, 71, 67, 0, 64, 62],
        [66, 67, 71, 0, 66, 0, 62, 0],
        [64, 0, 67, 69, 71, 0, 74, 0],
        [66, 0, 67, 66, 62, 0, 59, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 1],
      hat: [1, 1, 2, 1, 1, 1, 2, 1],
    },
    // B: Rising tension pre-chorus
    {
      chords: [
        [48, 52, 55, 59], [50, 54, 57, 62], [52, 55, 59, 64], [52, 55, 59, 64],
        [48, 52, 55, 59], [50, 54, 57, 62], [47, 51, 54, 59], [47, 51, 54, 59],
      ],
      bassPattern: [0, 0, 7, 12, 0, 0, 10, 7],
      lead: expandBars([
        [79, 0, 76, 74, 72, 0, 74, 76],
        [78, 0, 74, 71, 69, 0, 74, 78],
        [79, 0, 81, 0, 83, 0, 81, 79],
        [76, 0, 79, 83, 86, 0, 83, 0],
        [84, 0, 83, 81, 79, 0, 76, 79],
        [81, 0, 78, 74, 78, 0, 81, 83],
        [83, 0, 79, 78, 75, 0, 78, 81],
        [83, 0, 86, 0, 88, 0, 83, 0],
      ]),
      counter: expandBars([
        [72, 0, 69, 67, 64, 0, 67, 69],
        [71, 0, 67, 64, 62, 0, 67, 71],
        [71, 0, 74, 0, 76, 0, 74, 71],
        [67, 0, 71, 76, 79, 0, 76, 0],
        [76, 0, 74, 72, 71, 0, 67, 71],
        [74, 0, 71, 66, 71, 0, 74, 76],
        [75, 0, 71, 70, 66, 0, 70, 75],
        [75, 0, 79, 0, 81, 0, 75, 0],
      ]),
      kick: [1, 0, 0, 1, 1, 0, 1, 1],
      snare: [0, 0, 1, 0, 0, 1, 1, 0],
      hat: [2, 1, 1, 2, 1, 1, 2, 2],
    },
    // Chorus: Soaring neon highway theme!
    {
      chords: [
        [52, 55, 59, 64], [55, 59, 62, 67], [50, 54, 57, 62], [48, 52, 55, 60],
        [52, 55, 59, 64], [55, 59, 62, 67], [45, 48, 52, 57], [47, 51, 54, 59],
      ],
      bassPattern: [0, 12, 7, 12, 0, 12, 10, 7],
      lead: expandBars([
        [88, 0, 86, 83, 79, 0, 83, 86],
        [86, 0, 83, 79, 76, 0, 79, 83],
        [81, 0, 78, 74, 78, 0, 81, 83],
        [84, 0, 81, 79, 76, 0, 79, 0],
        [88, 0, 91, 88, 86, 0, 83, 86],
        [83, 0, 79, 83, 86, 0, 83, 79],
        [81, 0, 76, 79, 81, 0, 83, 86],
        [83, 0, 86, 88, 91, 0, 88, 0],
      ]),
      counter: expandBars([
        [79, 0, 78, 76, 71, 0, 76, 78],
        [78, 0, 74, 71, 67, 0, 71, 74],
        [74, 0, 69, 66, 69, 0, 74, 76],
        [76, 0, 72, 71, 67, 0, 71, 0],
        [79, 0, 83, 79, 78, 0, 74, 78],
        [76, 0, 71, 74, 79, 0, 74, 71],
        [72, 0, 69, 71, 72, 0, 76, 79],
        [76, 0, 78, 79, 83, 0, 79, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 1],
      hat: [2, 1, 2, 1, 2, 1, 2, 2],
    },
    // Bridge: Atmospheric half-time breakdown
    {
      chords: [
        [48, 52, 55, 59], [45, 48, 52, 55], [47, 50, 54, 57], [52, 55, 59, 62],
        [48, 52, 55, 59], [50, 54, 57, 62], [47, 51, 54, 59], [47, 51, 54, 59],
      ],
      bassPattern: [0, 0, 0, 7, 12, 0, 0, 7],
      lead: expandBars([
        [76, 0, 0, 79, 81, 0, 79, 0],
        [76, 0, 0, 74, 72, 0, 71, 0],
        [74, 0, 78, 0, 81, 0, 78, 0],
        [76, 0, 74, 71, 67, 0, 71, 0],
        [79, 0, 83, 0, 84, 0, 83, 0],
        [81, 0, 78, 0, 74, 0, 78, 0],
        [79, 78, 75, 0, 78, 0, 81, 0],
        [83, 0, 86, 0, 88, 0, 0, 0],
      ]),
      counter: expandBars([
        [67, 0, 0, 71, 72, 0, 71, 0],
        [69, 0, 0, 67, 64, 0, 62, 0],
        [66, 0, 71, 0, 74, 0, 71, 0],
        [67, 0, 66, 62, 59, 0, 62, 0],
        [71, 0, 74, 0, 76, 0, 74, 0],
        [74, 0, 71, 0, 66, 0, 71, 0],
        [71, 70, 66, 0, 70, 0, 75, 0],
        [75, 0, 79, 0, 81, 0, 0, 0],
      ]),
      kick: [1, 0, 0, 0, 1, 0, 0, 1],
      snare: [0, 0, 0, 0, 1, 0, 0, 0],
      hat: [1, 0, 1, 1, 2, 0, 1, 1],
    },
  ],
};

const RACE_EUROPE_SONG: SongArrangement = {
  bpm: 132,
  baseKeyMidi: 67, // G Major Orchestral Strings & Grand Prix Fusion (Paris, London, Rome, Barcelona, Berlin, Amsterdam, Zurich)
  leadWave: 'triangle',
  counterWave: 'sawtooth',
  bassWave: 'triangle',
  arpWave: 'triangle',
  flavorMode: 'europe',
  sections: [
    {
      chords: [
        [55, 59, 62, 66], [50, 54, 57, 62], [52, 55, 59, 62], [47, 50, 54, 59],
        [48, 52, 55, 59], [55, 59, 62, 66], [45, 48, 52, 55], [50, 54, 57, 60],
      ],
      bassPattern: [0, 0, 7, 12, 0, 0, 7, 5],
      lead: expandBars([
        [79, 0, 83, 86, 84, 83, 79, 0],
        [81, 0, 78, 74, 78, 0, 81, 0],
        [79, 0, 76, 71, 76, 0, 79, 0],
        [78, 0, 74, 71, 74, 0, 71, 0],
        [76, 0, 79, 83, 84, 0, 83, 79],
        [79, 0, 83, 0, 86, 0, 83, 0],
        [81, 0, 79, 76, 72, 0, 76, 79],
        [81, 0, 78, 74, 78, 81, 86, 0],
      ]),
      counter: expandBars([
        [71, 0, 74, 78, 76, 74, 71, 0],
        [74, 0, 71, 66, 71, 0, 74, 0],
        [71, 0, 67, 64, 67, 0, 71, 0],
        [71, 0, 66, 62, 66, 0, 62, 0],
        [67, 0, 71, 74, 76, 0, 74, 71],
        [71, 0, 74, 0, 79, 0, 74, 0],
        [72, 0, 71, 67, 64, 0, 67, 72],
        [74, 0, 69, 66, 69, 74, 78, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 1, 1, 1, 1, 1, 2, 1],
    },
    // B
    {
      chords: [
        [52, 55, 59, 62], [48, 52, 55, 59], [50, 54, 57, 62], [55, 59, 62, 66],
        [45, 48, 52, 55], [47, 50, 54, 59], [48, 52, 55, 59], [50, 54, 57, 60],
      ],
      bassPattern: [0, 7, 12, 7, 0, 7, 12, 10],
      lead: expandBars([
        [76, 79, 83, 0, 81, 79, 76, 0],
        [79, 81, 84, 0, 83, 79, 76, 0],
        [81, 0, 78, 74, 78, 0, 81, 83],
        [86, 0, 83, 79, 83, 0, 86, 0],
        [84, 0, 81, 76, 79, 0, 81, 0],
        [83, 0, 78, 74, 78, 0, 83, 0],
        [84, 83, 81, 79, 76, 0, 79, 84],
        [86, 0, 81, 78, 81, 86, 88, 0],
      ]),
      counter: expandBars([
        [67, 71, 74, 0, 72, 71, 67, 0],
        [71, 72, 76, 0, 74, 71, 67, 0],
        [74, 0, 69, 66, 69, 0, 74, 76],
        [79, 0, 74, 71, 74, 0, 79, 0],
        [76, 0, 72, 67, 71, 0, 72, 0],
        [74, 0, 71, 66, 71, 0, 74, 0],
        [76, 74, 72, 71, 67, 0, 71, 76],
        [78, 0, 74, 69, 74, 78, 81, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 0, 1],
      snare: [0, 0, 1, 0, 0, 0, 1, 1],
      hat: [1, 2, 1, 1, 1, 2, 1, 1],
    },
    // Chorus
    {
      chords: [
        [55, 59, 62, 67], [52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62],
        [55, 59, 62, 67], [47, 50, 54, 59], [48, 52, 55, 60], [50, 54, 57, 62],
      ],
      bassPattern: [0, 12, 7, 12, 0, 12, 5, 7],
      lead: expandBars([
        [86, 0, 83, 79, 86, 0, 91, 88],
        [86, 0, 83, 79, 83, 0, 79, 0],
        [84, 0, 81, 76, 84, 0, 86, 84],
        [81, 0, 78, 74, 78, 0, 81, 0],
        [86, 0, 91, 88, 86, 0, 83, 79],
        [83, 0, 78, 83, 86, 0, 83, 0],
        [84, 0, 86, 88, 91, 0, 88, 84],
        [86, 84, 83, 81, 86, 0, 83, 0],
      ]),
      counter: expandBars([
        [79, 0, 74, 71, 79, 0, 83, 79],
        [79, 0, 74, 71, 74, 0, 71, 0],
        [76, 0, 72, 67, 76, 0, 78, 76],
        [74, 0, 69, 66, 69, 0, 74, 0],
        [79, 0, 83, 79, 78, 0, 74, 71],
        [74, 0, 71, 74, 79, 0, 74, 0],
        [76, 0, 78, 79, 83, 0, 79, 76],
        [78, 76, 74, 72, 78, 0, 74, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 1],
      hat: [2, 1, 1, 1, 2, 1, 2, 1],
    },
    // Bridge
    {
      chords: [
        [48, 52, 55, 59], [50, 54, 57, 62], [52, 55, 59, 62], [52, 55, 59, 62],
        [45, 48, 52, 55], [47, 50, 54, 59], [50, 54, 57, 60], [50, 54, 57, 62],
      ],
      bassPattern: [0, 0, 0, 7, 12, 0, 7, 0],
      lead: expandBars([
        [76, 0, 79, 0, 83, 0, 81, 0],
        [78, 0, 81, 0, 86, 0, 81, 0],
        [79, 0, 83, 0, 86, 0, 88, 0],
        [86, 83, 79, 0, 83, 0, 0, 0],
        [84, 0, 81, 0, 76, 0, 79, 0],
        [83, 0, 78, 0, 74, 0, 78, 0],
        [81, 0, 78, 74, 78, 0, 81, 83],
        [86, 0, 88, 0, 90, 0, 86, 0],
      ]),
      counter: expandBars([
        [67, 0, 71, 0, 74, 0, 72, 0],
        [69, 0, 74, 0, 78, 0, 74, 0],
        [71, 0, 74, 0, 79, 0, 81, 0],
        [79, 74, 71, 0, 74, 0, 0, 0],
        [76, 0, 72, 0, 67, 0, 71, 0],
        [74, 0, 71, 0, 66, 0, 71, 0],
        [74, 0, 69, 66, 69, 0, 74, 76],
        [78, 0, 81, 0, 83, 0, 78, 0],
      ]),
      kick: [1, 0, 0, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 0, 1, 1, 2, 0, 1, 1],
    },
  ],
};

const RACE_AMERICAS_SONG: SongArrangement = {
  bpm: 138,
  baseKeyMidi: 69, // A minor Brass & Funk Bass Highway Groove (NY, SF, Miami, Vancouver, Rio)
  leadWave: 'sawtooth',
  counterWave: 'square',
  bassWave: 'sawtooth',
  arpWave: 'triangle',
  flavorMode: 'americas',
  sections: [
    {
      chords: [
        [45, 48, 52, 55], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 55],
        [45, 48, 52, 55], [50, 53, 57, 60], [43, 47, 50, 55], [40, 44, 47, 52],
      ],
      bassPattern: [0, 0, 10, 12, 0, 7, 10, 12],
      lead: expandBars([
        [76, 0, 79, 81, 79, 0, 76, 72],
        [76, 0, 72, 0, 69, 0, 72, 74],
        [77, 0, 76, 72, 69, 0, 72, 77],
        [79, 0, 76, 74, 71, 0, 74, 79],
        [81, 0, 79, 76, 79, 0, 81, 84],
        [81, 0, 77, 74, 77, 0, 81, 0],
        [79, 0, 74, 71, 74, 0, 79, 83],
        [80, 0, 76, 71, 76, 0, 0, 0],
      ]),
      counter: expandBars([
        [69, 0, 72, 74, 72, 0, 69, 64],
        [69, 0, 64, 0, 60, 0, 64, 67],
        [69, 0, 67, 64, 60, 0, 64, 69],
        [71, 0, 67, 65, 62, 0, 65, 71],
        [72, 0, 71, 69, 71, 0, 72, 76],
        [74, 0, 69, 65, 69, 0, 74, 0],
        [71, 0, 67, 62, 67, 0, 71, 74],
        [71, 0, 68, 64, 68, 0, 0, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 1],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 1, 2, 1, 1, 1, 2, 1],
    },
    // B
    {
      chords: [
        [41, 45, 48, 52], [43, 47, 50, 55], [45, 48, 52, 55], [45, 48, 52, 55],
        [50, 53, 57, 60], [43, 47, 50, 55], [40, 44, 47, 52], [40, 44, 47, 52],
      ],
      bassPattern: [0, 12, 0, 7, 0, 12, 10, 7],
      lead: expandBars([
        [77, 0, 81, 84, 81, 0, 77, 0],
        [79, 0, 83, 86, 83, 0, 79, 0],
        [81, 0, 79, 76, 79, 0, 81, 84],
        [88, 0, 84, 81, 84, 0, 88, 0],
        [86, 0, 81, 77, 81, 0, 86, 0],
        [83, 0, 79, 74, 79, 0, 83, 0],
        [80, 0, 76, 71, 76, 0, 80, 83],
        [88, 0, 83, 80, 83, 0, 88, 0],
      ]),
      counter: expandBars([
        [69, 0, 72, 77, 72, 0, 69, 0],
        [71, 0, 74, 79, 74, 0, 71, 0],
        [72, 0, 71, 69, 71, 0, 72, 76],
        [79, 0, 76, 72, 76, 0, 79, 0],
        [77, 0, 74, 69, 74, 0, 77, 0],
        [74, 0, 71, 67, 71, 0, 74, 0],
        [71, 0, 68, 64, 68, 0, 71, 76],
        [79, 0, 76, 71, 76, 0, 79, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 0, 1],
      snare: [0, 0, 1, 0, 0, 1, 1, 0],
      hat: [2, 1, 1, 1, 2, 1, 2, 1],
    },
    // Chorus: Funky brass anthem!
    {
      chords: [
        [45, 48, 52, 57], [43, 47, 50, 55], [41, 45, 48, 53], [40, 44, 47, 52],
        [45, 48, 52, 57], [50, 53, 57, 62], [43, 47, 50, 55], [40, 44, 47, 52],
      ],
      bassPattern: [0, 10, 12, 0, 7, 10, 12, 7],
      lead: expandBars([
        [81, 0, 84, 88, 86, 84, 81, 0],
        [83, 0, 79, 74, 79, 0, 83, 0],
        [84, 0, 81, 77, 81, 0, 84, 88],
        [88, 0, 83, 80, 76, 0, 80, 83],
        [81, 0, 88, 91, 88, 0, 84, 81],
        [86, 0, 81, 77, 81, 0, 86, 88],
        [83, 0, 79, 74, 79, 0, 83, 86],
        [88, 0, 86, 83, 80, 0, 83, 0],
      ]),
      counter: expandBars([
        [72, 0, 76, 81, 79, 76, 72, 0],
        [74, 0, 71, 67, 71, 0, 74, 0],
        [76, 0, 72, 69, 72, 0, 76, 79],
        [80, 0, 76, 71, 68, 0, 71, 76],
        [72, 0, 79, 83, 79, 0, 76, 72],
        [77, 0, 74, 69, 74, 0, 77, 79],
        [74, 0, 71, 67, 71, 0, 74, 79],
        [80, 0, 76, 74, 71, 0, 74, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 1],
      hat: [2, 1, 2, 1, 2, 1, 2, 2],
    },
    // Bridge
    {
      chords: [
        [41, 45, 48, 52], [45, 48, 52, 55], [50, 53, 57, 60], [43, 47, 50, 55],
        [41, 45, 48, 52], [45, 48, 52, 55], [40, 44, 47, 52], [40, 44, 47, 52],
      ],
      bassPattern: [0, 0, 7, 10, 12, 0, 7, 0],
      lead: expandBars([
        [77, 0, 76, 72, 74, 0, 77, 0],
        [76, 0, 72, 69, 72, 0, 76, 0],
        [74, 0, 77, 81, 79, 0, 77, 0],
        [79, 0, 76, 74, 71, 0, 74, 0],
        [81, 0, 77, 72, 77, 0, 81, 0],
        [84, 0, 81, 76, 79, 0, 81, 0],
        [83, 0, 80, 76, 80, 0, 83, 86],
        [88, 0, 86, 83, 80, 0, 0, 0],
      ]),
      counter: expandBars([
        [69, 0, 67, 64, 65, 0, 69, 0],
        [67, 0, 64, 60, 64, 0, 67, 0],
        [65, 0, 69, 72, 70, 0, 69, 0],
        [71, 0, 67, 65, 62, 0, 65, 0],
        [72, 0, 69, 64, 69, 0, 72, 0],
        [76, 0, 72, 67, 71, 0, 72, 0],
        [74, 0, 71, 68, 71, 0, 74, 76],
        [80, 0, 76, 74, 71, 0, 0, 0],
      ]),
      kick: [1, 0, 0, 1, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 1, 2, 1, 1, 1, 2, 1],
    },
  ],
};

const RACE_OCEANIA_SONG: SongArrangement = {
  bpm: 135,
  baseKeyMidi: 60, // C Major sunlit marimba/world-beat fusion (Sydney, Cairo)
  leadWave: 'triangle',
  counterWave: 'sine',
  bassWave: 'triangle',
  arpWave: 'triangle',
  flavorMode: 'oceania',
  sections: [
    {
      chords: [
        [48, 52, 55, 60], [53, 57, 60, 65], [55, 59, 62, 67], [45, 48, 52, 57],
        [48, 52, 55, 60], [53, 57, 60, 65], [50, 53, 57, 62], [55, 59, 62, 67],
      ],
      bassPattern: [0, 0, 7, 12, 0, 7, 5, 7],
      lead: expandBars([
        [72, 0, 76, 79, 84, 0, 79, 76],
        [77, 0, 81, 84, 81, 0, 77, 0],
        [79, 0, 83, 86, 83, 0, 79, 76],
        [81, 0, 76, 72, 76, 0, 81, 0],
        [72, 0, 79, 76, 84, 0, 81, 79],
        [77, 0, 81, 77, 84, 0, 81, 77],
        [74, 0, 77, 81, 79, 0, 77, 74],
        [79, 0, 83, 86, 88, 0, 86, 0],
      ]),
      counter: expandBars([
        [64, 0, 67, 72, 76, 0, 72, 67],
        [69, 0, 72, 77, 72, 0, 69, 0],
        [71, 0, 74, 79, 74, 0, 71, 67],
        [72, 0, 69, 64, 69, 0, 72, 0],
        [64, 0, 72, 67, 76, 0, 72, 71],
        [69, 0, 72, 69, 77, 0, 72, 69],
        [65, 0, 69, 72, 71, 0, 69, 65],
        [71, 0, 74, 79, 81, 0, 79, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 0],
      hat: [1, 2, 1, 1, 1, 2, 1, 1],
    },
    // B
    RACE_EUROPE_SONG.sections[1],
    // Chorus
    {
      chords: [
        [48, 52, 55, 60], [55, 59, 62, 67], [45, 48, 52, 57], [53, 57, 60, 65],
        [48, 52, 55, 60], [53, 57, 60, 65], [50, 53, 57, 62], [55, 59, 62, 67],
      ],
      bassPattern: [0, 12, 7, 12, 0, 12, 5, 7],
      lead: expandBars([
        [84, 0, 88, 91, 88, 0, 84, 79],
        [86, 0, 83, 79, 83, 0, 86, 0],
        [81, 0, 84, 88, 84, 0, 81, 76],
        [81, 0, 77, 72, 77, 0, 81, 84],
        [84, 0, 79, 84, 88, 0, 84, 81],
        [81, 0, 77, 81, 84, 0, 81, 77],
        [77, 0, 81, 86, 84, 0, 81, 77],
        [79, 83, 86, 0, 91, 0, 88, 0],
      ]),
      counter: expandBars([
        [76, 0, 79, 84, 79, 0, 76, 72],
        [79, 0, 74, 71, 74, 0, 79, 0],
        [72, 0, 76, 81, 76, 0, 72, 69],
        [72, 0, 69, 65, 69, 0, 72, 76],
        [76, 0, 72, 76, 79, 0, 76, 72],
        [72, 0, 69, 72, 77, 0, 72, 69],
        [69, 0, 74, 77, 76, 0, 74, 69],
        [71, 74, 79, 0, 83, 0, 79, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 0, 1, 0, 0, 0, 1, 1],
      hat: [2, 1, 1, 1, 2, 1, 2, 1],
    },
    RACE_ASIA_SONG.sections[3],
  ],
};

const STAR_SONG: SongArrangement = {
  bpm: 162,
  baseKeyMidi: 72,
  leadWave: 'square',
  counterWave: 'sawtooth',
  bassWave: 'sawtooth',
  arpWave: 'square',
  flavorMode: 'star',
  sections: [
    {
      chords: [
        [48, 52, 55, 60], [50, 53, 57, 62], [48, 52, 55, 60], [50, 53, 57, 62],
        [52, 55, 59, 64], [53, 57, 60, 65], [55, 59, 62, 67], [55, 59, 62, 67],
      ],
      bassPattern: [0, 12, 0, 12, 0, 12, 0, 12],
      lead: expandBars([
        [84, 84, 84, 79, 84, 84, 88, 84],
        [86, 86, 86, 81, 86, 86, 89, 86],
        [84, 88, 91, 88, 84, 88, 91, 96],
        [86, 89, 93, 89, 86, 89, 93, 89],
        [88, 91, 95, 91, 88, 91, 95, 91],
        [89, 93, 96, 93, 89, 93, 96, 93],
        [91, 95, 98, 95, 91, 95, 98, 95],
        [96, 0, 91, 0, 88, 0, 84, 0],
      ]),
      counter: expandBars([
        [72, 76, 79, 76, 72, 76, 79, 76],
        [74, 77, 81, 77, 74, 77, 81, 77],
        [76, 79, 84, 79, 76, 79, 84, 79],
        [77, 81, 86, 81, 77, 81, 86, 81],
        [79, 83, 88, 83, 79, 83, 88, 83],
        [81, 84, 89, 84, 81, 84, 89, 84],
        [83, 86, 91, 86, 83, 86, 91, 86],
        [84, 0, 79, 0, 76, 0, 72, 0],
      ]),
      kick: [1, 0, 1, 0, 1, 0, 1, 0],
      snare: [0, 1, 0, 1, 0, 1, 0, 1],
      hat: [2, 1, 2, 1, 2, 1, 2, 1],
    },
    RACE_ASIA_SONG.sections[2],
    RACE_AMERICAS_SONG.sections[2],
    RACE_EUROPE_SONG.sections[2],
  ],
};

const RESULTS_SONG: SongArrangement = {
  bpm: 122,
  baseKeyMidi: 60,
  leadWave: 'triangle',
  counterWave: 'sawtooth',
  bassWave: 'triangle',
  arpWave: 'triangle',
  flavorMode: 'results',
  sections: [
    TITLE_SONG.sections[2],
    TITLE_SONG.sections[0],
    TITLE_SONG.sections[2],
    GARAGE_SONG.sections[0],
  ],
};

export interface CourseBgmSignature {
  courseId: string;
  labelJa: string;
  bpm: number;
  rootMidi: number;
  scale: BgmThemeConfig['scale'];
  bpmDelta: number;
  transposeSemis: number;
  leadWave: OscillatorType;
  counterWave: OscillatorType;
  bassWave: OscillatorType;
  arpWave: OscillatorType;
  flavorHint: BgmFlavor;
}

const SCALE_INTERVALS: Record<BgmThemeConfig['scale'], number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9, 12, 14],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic seeded PRNG for stable, memorable per-course 32-bar melodies */
function bgmRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 0x85ebca6b) >>> 0;
    s = (s + 0x9e3779b9) >>> 0;
    return (s >>> 0) / 0xffffffff;
  };
}

/** Deterministic unique musical signature for every courseId (all 60 courses sound distinct!) */
export function getCourseBgmSignature(courseId: string): CourseBgmSignature {
  const course = getCourse(courseId as CourseId);
  const t = course.bgmTheme;
  return {
    courseId,
    labelJa: t.labelJa,
    bpm: t.bpm,
    rootMidi: t.rootMidi,
    scale: t.scale,
    bpmDelta: t.bpm - 134,
    transposeSemis: t.transposeSemis,
    leadWave: t.leadWave,
    counterWave: t.counterWave,
    bassWave: t.bassWave,
    arpWave: t.arpWave,
    flavorHint: t.flavor,
  };
}

/** Synthesize a unique, catchy 32-bar arrangement from a course's BgmThemeConfig */
function buildCourseSong(courseId: string): SongArrangement {
  const course = getCourse(courseId as CourseId);
  const theme = course.bgmTheme;
  const intervals = SCALE_INTERVALS[theme.scale] ?? SCALE_INTERVALS.major;
  const rng = bgmRng(hashString(courseId + ':' + theme.id));
  const root = theme.rootMidi + theme.transposeSemis;

  const degToMidi = (deg: number, octOff = 0): number => {
    const len = intervals.length;
    const norm = ((deg % len) + len) % len;
    const oct = Math.floor(deg / len) + octOff;
    return root + intervals[norm] + oct * 12;
  };

  const progSets: number[][][] = [
    [[0, 2, 4], [5, 7, 9], [3, 5, 7], [4, 6, 8], [0, 2, 4], [2, 4, 6], [3, 5, 7], [4, 6, 8]],
    [[5, 7, 9], [3, 5, 7], [0, 2, 4], [4, 6, 8], [5, 7, 9], [3, 5, 7], [2, 4, 6], [4, 6, 8]],
    [[3, 5, 7], [4, 6, 8], [2, 4, 6], [5, 7, 9], [3, 5, 7], [4, 6, 8], [0, 2, 4], [0, 2, 4]],
    [[0, 2, 4], [3, 5, 7], [5, 7, 9], [4, 6, 8], [1, 3, 5], [4, 6, 8], [2, 4, 6], [4, 6, 8]],
  ];

  const rhythmMasks: Record<BgmFlavor, { kick: number[]; snare: number[]; hat: number[]; bass: number[] }> = {
    citypop: { kick: [1, 0, 0, 0, 1, 0, 1, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], hat: [1, 1, 2, 1, 1, 1, 2, 1], bass: [0, 0, 7, 12, 0, 5, 7, 10] },
    koto_fusion: { kick: [1, 0, 1, 0, 1, 0, 0, 0], snare: [0, 0, 1, 0, 0, 0, 1, 1], hat: [1, 0, 1, 2, 1, 0, 1, 1], bass: [0, 0, 5, 7, 0, 7, 12, 7] },
    funk_brass: { kick: [1, 0, 0, 1, 0, 0, 1, 0], snare: [0, 0, 1, 0, 0, 1, 0, 0], hat: [1, 1, 1, 2, 1, 1, 1, 2], bass: [0, 12, 0, 10, 7, 0, 5, 7] },
    electro_neon: { kick: [1, 0, 1, 0, 1, 0, 1, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], hat: [0, 2, 1, 2, 0, 2, 1, 2], bass: [0, 12, 0, 12, 0, 12, 7, 12] },
    euro_strings: { kick: [1, 0, 0, 0, 1, 0, 0, 0], snare: [0, 0, 1, 0, 0, 0, 1, 0], hat: [1, 1, 1, 1, 1, 1, 2, 1], bass: [0, 7, 12, 7, 0, 7, 12, 7] },
    tropical_marimba: { kick: [1, 0, 0, 1, 1, 0, 1, 0], snare: [0, 0, 1, 0, 0, 1, 0, 0], hat: [1, 2, 1, 1, 1, 2, 1, 1], bass: [0, 0, 7, 0, 5, 7, 0, 12] },
    desert_oud: { kick: [1, 0, 1, 0, 0, 1, 1, 0], snare: [0, 0, 1, 0, 1, 0, 0, 1], hat: [1, 1, 0, 2, 1, 1, 0, 2], bass: [0, 0, 1, 7, 0, 0, 5, 7] },
    rock_highway: { kick: [1, 0, 1, 0, 1, 0, 1, 1], snare: [0, 0, 1, 0, 0, 0, 1, 0], hat: [1, 1, 2, 1, 1, 1, 2, 1], bass: [0, 0, 0, 0, 7, 7, 5, 7] },
  };
  const groove = rhythmMasks[theme.flavor] ?? rhythmMasks.citypop;

  const makeSection = (sIdx: 0 | 1 | 2 | 3): SectionChart => {
    const prog = progSets[(sIdx + Math.floor(rng() * 4)) % progSets.length];
    const chords = prog.map((triad) => triad.map((d) => degToMidi(d, 0)));
    const motif = Array.from({ length: 8 }, (_, step) => {
      if (step % 2 === 1 && rng() < 0.38) return 0;
      return Math.floor(rng() * 7) + (sIdx === 2 ? 2 : 0);
    });
    const motifB = motif.map((d, i) => (d === 0 && rng() < 0.5 ? 0 : d + (i % 3 === 0 ? 1 : -1)));

    const lead: number[] = [];
    const counter: number[] = [];
    for (let bar = 0; bar < 8; bar++) {
      const chordDeg = prog[bar][0];
      const phrase = bar % 2 === 0 ? motif : motifB;
      for (let beat = 0; beat < 8; beat++) {
        const p = phrase[beat];
        if (p === 0 && beat !== 0) {
          lead.push(0);
          counter.push(beat === 4 ? degToMidi(chordDeg + 2, 0) : 0);
        } else {
          const deg = beat === 0 ? chordDeg + (sIdx === 2 ? 4 : 2) : chordDeg + p;
          lead.push(degToMidi(deg, 1));
          counter.push(beat % 2 === 0 ? degToMidi(deg - 2, 0) : 0);
        }
      }
    }

    return {
      chords,
      bassPattern: groove.bass,
      lead,
      counter,
      kick: groove.kick,
      snare: groove.snare,
      hat: groove.hat,
    };
  };

  return {
    bpm: Math.max(114, Math.min(164, theme.bpm)),
    baseKeyMidi: root,
    leadWave: theme.leadWave,
    counterWave: theme.counterWave,
    bassWave: theme.bassWave,
    arpWave: theme.arpWave,
    flavorMode: theme.flavor,
    sections: [makeSection(0), makeSection(1), makeSection(2), makeSection(3)],
  };
}

const COURSE_SONG_CACHE = new Map<string, SongArrangement>();

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private preMasterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private reverbSend: GainNode | null = null;
  private delaySend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private driftNoise: AudioBufferSourceNode | null = null;
  private driftGain: GainNode | null = null;

  private muted = false;
  private volume = 0.7;
  private bgmMode: BgmMode = 'none';
  private region: WorldRegion = 'asia_me';
  private courseId: string | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0; // 0..31 = 4-bar intro, 32..287 = 32-bar A->B->Chorus->Bridge (loops to 32!)

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      this.ctx = ctx;

      // Master FX chain: preMasterGain -> DynamicsCompressor -> masterGain -> destination
      this.preMasterGain = ctx.createGain();
      this.preMasterGain.gain.value = 1.0;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      this.compressor.knee.setValueAtTime(18, ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4.5, ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.008, ctx.currentTime);
      this.compressor.release.setValueAtTime(0.16, ctx.currentTime);

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.preMasterGain.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);

      // Tap master output cleanly for MediaRecorder audio+video capture
      if (typeof ctx.createMediaStreamDestination === 'function') {
        this.recordDest = ctx.createMediaStreamDestination();
        this.masterGain.connect(this.recordDest);
      }

      // Parallel subtle procedural stereo reverb (short lush hall impulse)
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.24;
      const convolver = ctx.createConvolver();
      convolver.buffer = this.buildReverbImpulse(ctx, 1.35, 2.6);
      const revFilter = ctx.createBiquadFilter();
      revFilter.type = 'lowpass';
      revFilter.frequency.value = 3600;
      const revReturn = ctx.createGain();
      revReturn.gain.value = 0.38;
      this.reverbSend.connect(convolver);
      convolver.connect(revFilter);
      revFilter.connect(revReturn);
      revReturn.connect(this.compressor);

      // Parallel lightweight stereo ping-pong feedback delay
      this.delaySend = ctx.createGain();
      this.delaySend.gain.value = 0.16;
      const delayL = ctx.createDelay(0.6);
      const delayR = ctx.createDelay(0.6);
      delayL.delayTime.value = 0.185;
      delayR.delayTime.value = 0.275;
      const fbL = ctx.createGain();
      const fbR = ctx.createGain();
      fbL.gain.value = 0.26;
      fbR.gain.value = 0.24;
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      panL.pan.value = -0.68;
      panR.pan.value = 0.68;
      const dFilter = ctx.createBiquadFilter();
      dFilter.type = 'lowpass';
      dFilter.frequency.value = 2800;

      this.delaySend.connect(dFilter);
      dFilter.connect(delayL);
      delayL.connect(fbL);
      fbL.connect(delayR);
      delayR.connect(fbR);
      fbR.connect(delayL);
      delayL.connect(panL);
      delayR.connect(panR);
      panL.connect(this.compressor);
      panR.connect(this.compressor);

      this.buildNoiseBuffer(ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildReverbImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        // Smooth velvet-like decaying stereo noise
        data[i] = (Math.random() * 2 - 1) * env * 0.42;
      }
    }
    return impulse;
  }

  private buildNoiseBuffer(ctx: AudioContext) {
    if (this.noiseBuffer) return;
    const len = Math.floor(ctx.sampleRate * 0.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  unlock() {
    this.ensureContext();
  }

  setRegion(region: WorldRegion) {
    this.region = region;
  }

  setCourseId(courseId: string) {
    this.courseId = courseId;
    if (this.bgmMode === 'race' || this.bgmMode === 'race_final') {
      this.bgmStep = 0;
    }
  }

  /** Returns live mixed Web Audio stream (BGM + SFX + engine) for highlight video recording */
  getAudioStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (!this.recordDest && this.masterGain && typeof ctx.createMediaStreamDestination === 'function') {
      this.recordDest = ctx.createMediaStreamDestination();
      this.masterGain.connect(this.recordDest);
    }
    return this.recordDest ? this.recordDest.stream : null;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.03);
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private getSongForMode(mode: BgmMode): SongArrangement {
    if (mode === 'title') return TITLE_SONG;
    if (mode === 'garage') return GARAGE_SONG;
    if (mode === 'star') return STAR_SONG;
    if (mode === 'results') return RESULTS_SONG;

    if (this.courseId) {
      let cached = COURSE_SONG_CACHE.get(this.courseId);
      if (!cached) {
        cached = buildCourseSong(this.courseId);
        COURSE_SONG_CACHE.set(this.courseId, cached);
      }
      return cached;
    }

    return this.region === 'europe'
      ? RACE_EUROPE_SONG
      : this.region === 'americas'
        ? RACE_AMERICAS_SONG
        : this.region === 'oceania_africa'
          ? RACE_OCEANIA_SONG
          : RACE_ASIA_SONG;
  }

  private playTone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
    slideToFreq?: number,
    filterCutoff?: number,
    opts?: {
      pan?: number;
      vibratoHz?: number;
      vibratoDepth?: number;
      attack?: number;
      q?: number;
      reverb?: number;
      delaySend?: number;
      detune?: number;
    }
  ) {
    const ctx = this.ensureContext();
    const out = this.preMasterGain ?? this.masterGain;
    if (!ctx || !out || this.muted) return;
    const t0 = ctx.currentTime + delay;
    const atk = opts?.attack ?? 0.012;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (opts?.detune) osc.detune.setValueAtTime(opts.detune, t0);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), t0 + dur);
    }

    // Optional expressive vibrato LFO for leads & strings
    let lfo: OscillatorNode | null = null;
    if (opts?.vibratoHz && opts?.vibratoDepth && dur >= 0.16) {
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = opts.vibratoHz;
      lfoGain.gain.setValueAtTime(0.01, t0);
      lfoGain.gain.linearRampToValueAtTime(opts.vibratoDepth, t0 + Math.min(0.14, dur * 0.4));
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.03);
    }

    g.gain.setValueAtTime(0.0008, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

    let lastNode: AudioNode = osc;
    if (filterCutoff) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = opts?.q ?? 1.1;
      // Punchy dynamic filter envelope sweep
      f.frequency.setValueAtTime(Math.min(12000, filterCutoff * 1.45), t0);
      f.frequency.exponentialRampToValueAtTime(Math.max(180, filterCutoff * 0.36), t0 + Math.min(dur, 0.28));
      lastNode.connect(f);
      lastNode = f;
    }
    lastNode.connect(g);

    let destNode: AudioNode = g;
    if (opts?.pan !== undefined && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, opts.pan));
      g.connect(panner);
      destNode = panner;
    }

    destNode.connect(out);

    // Parallel FX sends for studio cohesion
    if (this.reverbSend && (opts?.reverb ?? 0) > 0) {
      const rs = ctx.createGain();
      rs.gain.value = opts!.reverb!;
      destNode.connect(rs);
      rs.connect(this.reverbSend);
    }
    if (this.delaySend && (opts?.delaySend ?? 0) > 0) {
      const ds = ctx.createGain();
      ds.gain.value = opts!.delaySend!;
      destNode.connect(ds);
      ds.connect(this.delaySend);
    }

    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  private playNoiseDrum(
    dur: number,
    vol: number,
    filterType: BiquadFilterType,
    freq: number,
    q = 1.0,
    delay = 0,
    pan = 0,
    reverb = 0
  ) {
    const ctx = this.ctx;
    const out = this.preMasterGain ?? this.masterGain;
    if (!ctx || !out || !this.noiseBuffer || this.muted) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(freq, t0);
    f.Q.value = q;

    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);

    src.connect(f);
    f.connect(g);
    let dest: AudioNode = g;
    if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(p);
      dest = p;
    }
    dest.connect(out);
    if (this.reverbSend && reverb > 0) {
      const rs = ctx.createGain();
      rs.gain.value = reverb;
      dest.connect(rs);
      rs.connect(this.reverbSend);
    }
    src.start(t0);
    src.stop(t0 + dur + 0.025);
  }

  private playDrumKick(vol = 0.1) {
    this.playTone(164, 0.12, 'sine', vol, 0, 40, undefined, { attack: 0.004 });
    this.playTone(112, 0.045, 'triangle', vol * 0.42, 0, 36, undefined, { attack: 0.003 });
  }

  private playDrumSnare(vol = 0.052) {
    this.playNoiseDrum(0.12, vol, 'bandpass', 1920, 0.85, 0, 0, 0.35);
    this.playTone(205, 0.065, 'triangle', vol * 0.65, 0, 92, undefined, { attack: 0.003 });
  }

  private playHiHat(open: boolean, vol = 0.02) {
    this.playNoiseDrum(open ? 0.14 : 0.032, open ? vol * 1.25 : vol, 'highpass', 6600, 1.35, 0, 0.24, open ? 0.25 : 0.06);
  }

  private playCrash(vol = 0.044) {
    this.playNoiseDrum(0.68, vol, 'highpass', 4100, 0.65, 0, -0.18, 0.55);
  }

  // ── BGM Sequencer (4-bar Intro + 32-bar A->B->Chorus->Bridge Loop!) ──
  setBgmMode(mode: BgmMode) {
    if (mode === this.bgmMode) return;
    const prev = this.bgmMode;
    this.bgmMode = mode;
    this.stopBgmTimer();

    if (mode === 'race_final' && prev === 'race') {
      this.playFinalLapFanfare();
    }
    if (mode === 'results') {
      this.playResultsFanfare();
    }
    if (mode === 'none') return;

    // Skip intro when jumping straight into Final Lap adrenaline mode
    this.bgmStep = mode === 'race_final' || mode === 'star' ? 32 : 0;

    const tickMs = () => {
      const song = this.getSongForMode(this.bgmMode);
      const tempoMult = this.bgmMode === 'race_final' ? 1.2 : 1.0;
      const eighthNoteMs = (60 / (song.bpm * tempoMult)) * 500;
      return Math.max(70, Math.round(eighthNoteMs));
    };

    const runStep = () => {
      if (this.bgmMode === 'none') return;
      this.triggerBgmStep(this.bgmMode, this.bgmStep);
      this.bgmStep++;
      // Loop back to start of Aメロ (step 32) after Bridge finishes (288)
      if (this.bgmStep >= 288) this.bgmStep = 32;
      this.bgmTimer = window.setTimeout(runStep, tickMs());
    };
    this.bgmTimer = window.setTimeout(runStep, mode === 'race_final' ? 880 : 90);
  }

  private stopBgmTimer() {
    if (this.bgmTimer !== null) {
      window.clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private triggerBgmStep(mode: BgmMode, stepRaw: number) {
    if (this.muted) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const song = this.getSongForMode(mode);
    // Dedicated course songs already bake in transposeSemis; Final Lap still steps up +1 semitone!
    const semi = mode === 'race_final' ? 1 : 0;
    const tempoMult = mode === 'race_final' ? 1.2 : 1.0;
    const stepDur = (60 / (song.bpm * tempoMult)) * 0.48;

    // ── Dramatic 4-Bar Intro (steps 0..31) ──
    if (stepRaw < 32) {
      const introBar = Math.floor(stepRaw / 8); // 0..3
      const beat = stepRaw % 8;
      const chorusChord = song.sections[2].chords[introBar % song.sections[2].chords.length];
      if (stepRaw === 0) this.playCrash(0.048);

      // Rising warm chord swell + bright synth hook preview
      if (beat === 0) {
        chorusChord.slice(0, 3).forEach((n, idx) => {
          this.playTone(
            this.midiToFreq(n + semi),
            stepDur * 7.6,
            song.flavorMode === 'europe' || song.flavorMode === 'euro_strings' ? 'sawtooth' : 'triangle',
            0.014,
            0,
            undefined,
            1350 + introBar * 360,
            { pan: (idx - 1) * 0.45, attack: 0.06, reverb: 0.6 }
          );
        });
      }
      // Teaser melodic arpeggio rising across bars
      const arpNote = chorusChord[beat % chorusChord.length] + 12 + semi;
      this.playTone(
        this.midiToFreq(arpNote),
        stepDur * 0.9,
        song.arpWave,
        0.013 + introBar * 0.0025,
        0,
        undefined,
        2400 + introBar * 450,
        { pan: beat % 2 === 0 ? -0.35 : 0.35, reverb: 0.35, delaySend: 0.3 }
      );
      // Driving bass pedal
      if (beat === 0 || beat === 4) {
        this.playTone(
          this.midiToFreq(chorusChord[0] - 12 + semi),
          stepDur * 1.4,
          song.bassWave,
          0.044,
          0,
          undefined,
          760 + introBar * 180,
          { q: 3.4, attack: 0.006 }
        );
      }
      // Build-up percussion leading into Bar 1 of Aメロ!
      if (introBar >= 1 && (beat === 0 || beat === 4)) this.playDrumKick(0.072);
      if (introBar === 2 && beat === 4) this.playDrumSnare(0.042);
      if (introBar === 3) {
        this.playDrumSnare(0.032 + beat * 0.0045);
        this.playHiHat(beat === 6, 0.016);
      } else if (beat % 2 === 0) {
        this.playHiHat(false, 0.012);
      }
      return;
    }

    const step = (stepRaw - 32) % 256; // 32 bars × 8 eighth-notes per bar!
    const sectionIdx = Math.floor(step / 64) as 0 | 1 | 2 | 3; // A -> B -> Chorus -> Bridge
    const stepInSection = step % 64;
    const barIdx = Math.floor(stepInSection / 8);
    const beat = stepInSection % 8; // 0..7 eighth notes in bar

    const section = song.sections[sectionIdx];
    const chord = section.chords[barIdx];
    const isChorus = sectionIdx === 2;
    const isBridge = sectionIdx === 3;

    // Crash cymbal on every 8-bar section transition!
    if (stepInSection === 0) {
      this.playCrash(isChorus ? 0.052 : 0.032);
    }

    // ── Track 1: Expressive Lead Melody (vibrato + punchy attack + chorus double!) ──
    const leadNote = section.lead[stepInSection];
    if (leadNote > 0) {
      const vol = isChorus ? 0.042 : isBridge ? 0.031 : 0.035;
      const cutoff =
        song.flavorMode === 'americas' || song.flavorMode === 'funk_brass' || song.flavorMode === 'rock_highway'
          ? 3400
          : song.flavorMode === 'europe' || song.flavorMode === 'euro_strings' || song.flavorMode === 'desert_oud'
            ? 2700
            : 3800;
      const freq = this.midiToFreq(leadNote + semi);
      this.playTone(freq, stepDur * 1.55, song.leadWave, vol, 0, undefined, cutoff, {
        pan: -0.05,
        vibratoHz: song.flavorMode === 'desert_oud' ? 6.4 : 5.6,
        vibratoDepth: isChorus ? 5.2 : 3.2,
        attack: song.flavorMode === 'koto_fusion' || song.flavorMode === 'tropical_marimba' ? 0.005 : 0.01,
        reverb: isChorus ? 0.42 : 0.28,
        delaySend: isChorus ? 0.28 : 0.16,
      });
      // Slight detuned unison sheen on chorus so main theme sings!
      if (isChorus) {
        this.playTone(freq, stepDur * 1.4, 'triangle', 0.018, 0, undefined, cutoff, {
          pan: 0.22,
          detune: 7,
          reverb: 0.35,
        });
      }
      // Octave sparkle on chorus for bright electronic/koto/tropical/star themes
      if (
        isChorus &&
        (song.flavorMode === 'asia' ||
          song.flavorMode === 'electro_neon' ||
          song.flavorMode === 'koto_fusion' ||
          song.flavorMode === 'tropical_marimba' ||
          song.flavorMode === 'star')
      ) {
        this.playTone(this.midiToFreq(leadNote + semi + 12), stepDur * 0.85, 'triangle', 0.013, 0, undefined, undefined, {
          pan: 0.38,
          delaySend: 0.32,
        });
      }
    }

    // ── Track 2: Counter-Melody / Harmony (panned left for wide mix) ──
    const counterNote = section.counter[stepInSection];
    if (counterNote > 0 && (mode !== 'garage' || beat % 2 === 0)) {
      this.playTone(
        this.midiToFreq(counterNote + semi),
        stepDur * 1.55,
        song.counterWave,
        isChorus ? 0.022 : 0.016,
        0,
        undefined,
        2400,
        { pan: -0.46, vibratoHz: 4.8, vibratoDepth: 2.2, reverb: 0.36 }
      );
    }

    // ── Track 3: Groovy Filtered Bassline (dynamic resonant lowpass envelope!) ──
    const bassRoot = chord[0] - 12 + semi;
    const bassOff = section.bassPattern[beat];
    if (beat === 0 || bassOff > 0) {
      const bMidi = bassRoot + (beat === 0 ? 0 : bassOff);
      const bCutoff = song.flavorMode === 'americas' ? 1150 : isChorus ? 980 : 760;
      this.playTone(
        this.midiToFreq(bMidi),
        stepDur * 0.94,
        song.bassWave,
        mode === 'garage' ? 0.054 : 0.052,
        0,
        undefined,
        bCutoff,
        { q: isChorus ? 4.2 : 3.2, attack: 0.005, pan: 0 }
      );
      // Warm sub-bass body underneath on strong beats
      if (beat === 0 || beat === 4) {
        this.playTone(this.midiToFreq(bMidi - 12), stepDur * 1.15, 'sine', 0.032, 0, undefined, undefined, {
          attack: 0.006,
        });
      }
    }

    // ── Track 4: Chord Arpeggio / Brass Stabs / Electric Piano Comping / Marimba ──
    const arpMidi = chord[beat % chord.length] + 12 + semi;
    if (song.flavorMode === 'citypop') {
      if (beat === 0 || beat === 3 || beat === 6) {
        chord.forEach((n, idx) => {
          this.playTone(this.midiToFreq(n + semi), stepDur * 2.3, 'triangle', 0.015, 0, undefined, 2600, {
            pan: -0.35 + idx * 0.25,
            reverb: 0.42,
            delaySend: 0.18,
          });
        });
      }
    } else if ((song.flavorMode === 'americas' || song.flavorMode === 'funk_brass') && (beat === 0 || beat === 3 || beat === 6)) {
      chord.forEach((n, idx) => {
        this.playTone(this.midiToFreq(n + 12 + semi), stepDur * 0.98, 'sawtooth', 0.011, 0, undefined, 2300, {
          pan: -0.42 + idx * 0.28,
          q: 1.6,
          reverb: 0.3,
        });
      });
    } else if (song.flavorMode === 'tropical_marimba') {
      this.playTone(this.midiToFreq(arpMidi), stepDur * 0.42, 'sine', 0.018, 0, undefined, 3600, {
        pan: beat % 2 === 0 ? 0.48 : -0.48,
        attack: 0.004,
        delaySend: 0.26,
      });
    } else if (song.flavorMode === 'rock_highway' && beat % 2 === 0) {
      chord.slice(0, 2).forEach((n, idx) => {
        this.playTone(this.midiToFreq(n + semi), stepDur * 1.1, 'sawtooth', 0.012, 0, undefined, 2100, {
          pan: idx === 0 ? -0.4 : 0.4,
          q: 1.8,
        });
      });
    } else {
      this.playTone(this.midiToFreq(arpMidi), stepDur * 0.78, song.arpWave, 0.013, 0, undefined, 3200, {
        pan: beat % 2 === 0 ? 0.52 : -0.42,
        delaySend: 0.3,
        reverb: 0.24,
      });
    }

    // ── Track 5: Thick Layered Warm Pad / Strings ──
    if (beat === 0) {
      const isStrings = song.flavorMode === 'europe' || song.flavorMode === 'euro_strings';
      const padVol = isStrings ? 0.016 : isChorus ? 0.014 : 0.01;
      chord.slice(0, 3).forEach((n, idx) => {
        const pan = (idx - 1) * 0.62;
        this.playTone(
          this.midiToFreq(n + semi),
          stepDur * 7.6,
          isStrings ? 'sawtooth' : 'sine',
          padVol,
          0,
          undefined,
          isStrings ? 1450 : 1800,
          { pan, attack: 0.08, reverb: 0.58, detune: idx === 0 ? -5 : idx === 2 ? 5 : 0 }
        );
      });
    }

    // ── Track 6: Full Drum Kit (Kick, Snare, Closed/Open Hi-Hat + Section Fills) ──
    const isFillBar = barIdx === 7 && beat >= 4;
    if (section.kick[beat]) {
      this.playDrumKick(mode === 'garage' ? 0.068 : isChorus ? 0.105 : 0.094);
    }
    if (section.snare[beat] || (isFillBar && beat % 2 === 1)) {
      this.playDrumSnare(isFillBar ? 0.056 : isChorus ? 0.05 : 0.044);
    }
    const hatCode = section.hat[beat];
    if (hatCode > 0 || (mode === 'race_final' && beat % 2 === 1)) {
      this.playHiHat(hatCode === 2, mode === 'garage' ? 0.014 : isChorus ? 0.022 : 0.018);
    }
  }

  // ── Continuous Engine & Drift Loops ──
  updateEngine(speedRatio: number, active: boolean, drifting: boolean, driftTier: number) {
    if (!active || this.muted) {
      if (this.engineGain && this.ctx) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      }
      if (this.driftGain && this.ctx) {
        this.driftGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      }
      return;
    }

    const ctx = this.ctx;
    if (!ctx || !this.masterGain || ctx.state !== 'running') return;

    if (!this.engineOsc) {
      this.engineOsc = ctx.createOscillator();
      this.engineSubOsc = ctx.createOscillator();
      this.engineGain = ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      this.engineSubOsc.type = 'triangle';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 460;
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      this.engineSubOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();
      this.engineSubOsc.start();
    }

    const rpmFreq = 62 + Math.max(0, Math.min(1.4, speedRatio)) * 168;
    this.engineOsc.frequency.setTargetAtTime(rpmFreq, ctx.currentTime, 0.04);
    this.engineSubOsc?.frequency.setTargetAtTime(rpmFreq * 0.5, ctx.currentTime, 0.04);
    this.engineGain?.gain.setTargetAtTime(0.042 + Math.min(1, speedRatio) * 0.036, ctx.currentTime, 0.05);

    if (drifting) {
      if (!this.driftNoise) {
        const buf = ctx.createBuffer(1, ctx.sampleRate * 1.2, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1400;
        bp.Q.value = 2.6;
        this.driftGain = ctx.createGain();
        this.driftGain.gain.value = 0;
        src.connect(bp);
        bp.connect(this.driftGain);
        this.driftGain.connect(this.masterGain);
        src.start();
        this.driftNoise = src;
      }
      this.driftGain?.gain.setTargetAtTime(0.036 + driftTier * 0.014, ctx.currentTime, 0.04);
    } else if (this.driftGain) {
      this.driftGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    }
  }

  // ── One-Shot SFX ──
  playClick() {
    this.playTone(760, 0.06, 'triangle', 0.09, 0, 980);
  }

  playPartSnap() {
    this.playTone(420, 0.08, 'square', 0.07, 0, 740);
    this.playTone(980, 0.11, 'sine', 0.08, 0.04);
  }

  playCountdownBeep(go: boolean) {
    if (go) {
      this.playTone(880, 0.36, 'square', 0.085, 0);
      this.playTone(1108, 0.36, 'triangle', 0.09, 0);
      this.playTone(1320, 0.42, 'sine', 0.1, 0);
    } else {
      this.playTone(440, 0.16, 'triangle', 0.1);
    }
  }

  playCoin() {
    this.playTone(987, 0.07, 'sine', 0.11, 0);
    this.playTone(1318, 0.18, 'sine', 0.11, 0.065);
  }

  playItemRouletteTick() {
    this.playTone(680 + Math.random() * 240, 0.03, 'square', 0.035);
  }

  playBoost(tier: 1 | 2 | 3) {
    const start = tier === 3 ? 340 : tier === 2 ? 260 : 210;
    const end = tier === 3 ? 1120 : tier === 2 ? 880 : 660;
    this.playTone(start, 0.28, 'sawtooth', 0.08, 0, end);
    this.playTone(start * 1.5, 0.24, 'triangle', 0.07, 0.03, end * 1.2);
  }

  playRocketStart() {
    // Rising turbine sweep + punchy sub chord + filtered whoosh burst
    this.playTone(190, 0.52, 'sawtooth', 0.095, 0, 1280, 3200);
    this.playTone(285, 0.48, 'triangle', 0.085, 0.02, 1620);
    this.playTone(110, 0.32, 'sine', 0.13, 0, 58);
    this.playNoiseDrum(0.45, 0.085, 'bandpass', 1400, 0.85, 0.02);
    this.playTone(1046, 0.28, 'sine', 0.075, 0.08, 1568);
  }

  playStall() {
    // Descending sputter + muted backfire puff
    this.playTone(220, 0.24, 'sawtooth', 0.085, 0, 68, 700);
    this.playTone(165, 0.22, 'square', 0.06, 0.12, 52, 500);
    this.playNoiseDrum(0.28, 0.075, 'lowpass', 620, 1.2, 0);
  }

  playHit() {
    this.playTone(280, 0.24, 'sawtooth', 0.12, 0, 72);
    this.playTone(190, 0.18, 'square', 0.08, 0.06, 58);
  }

  playShellLaunch() {
    this.playTone(540, 0.12, 'triangle', 0.09, 0, 180);
  }

  playBlueShellLaunch() {
    // High-drama rising siren jet sweep for Blue Shell lock-on!
    this.playTone(320, 0.34, 'sawtooth', 0.095, 0, 1480, 3200);
    this.playTone(480, 0.34, 'triangle', 0.08, 0.06, 1760);
    this.playNoiseDrum(0.28, 0.06, 'bandpass', 1800, 1.4, 0.02);
  }

  playSlipstream() {
    // Airy aerodynamic drafting whoosh
    this.playNoiseDrum(0.45, 0.075, 'bandpass', 950, 1.6, 0);
    this.playTone(360, 0.28, 'sine', 0.06, 0, 880);
  }

  playLapAdvance(isFinal: boolean) {
    if (isFinal) {
      this.playFinalLapFanfare();
      return;
    }
    const seq = [523, 659, 784, 1046];
    seq.forEach((f, idx) => this.playTone(f, 0.16, 'triangle', 0.09, idx * 0.065, undefined, 3200));
  }

  playFinalLapFanfare() {
    const seq = [587, 659, 740, 880, 987, 1174];
    seq.forEach((f, idx) => this.playTone(f, 0.18, 'sawtooth', 0.07, idx * 0.08, undefined, 2800));
    this.playCrash(0.055);
  }

  playResultsFanfare() {
    const seq = [523, 659, 784, 1046, 784, 1046];
    seq.forEach((f, idx) => this.playTone(f, 0.26, 'triangle', 0.09, idx * 0.11));
    this.playCrash(0.045);
  }

  dispose() {
    this.stopBgmTimer();
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.driftNoise?.stop();
    } catch {
      // ignore
    }
    this.engineOsc = null;
    this.engineSubOsc = null;
    this.driftNoise = null;
  }
}

export const soundEngine = new SoundEngine();
