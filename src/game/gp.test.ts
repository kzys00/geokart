import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyRaceToGpStandings,
  calculateGpPoints,
  getGpCourseSequence,
  GP_POINTS,
  sortGpStandings,
} from './gp';
import type { RaceResultEntry } from './types';

function makeResult(
  id: string,
  rank: number,
  finishTimeMs: number | null,
  isLocal = false
): RaceResultEntry {
  return {
    id,
    name: `Racer ${id}`,
    color: '#38bdf8',
    rank,
    finishTimeMs,
    coins: 5,
    isLocal,
    isCpu: !isLocal,
    chassisId: 'pipe',
    tireId: 'standard',
    gliderId: 'super_wing',
  };
}

test('GP_POINTS awards 15, 12, 10, 8, 6, 4, 2, 1 for ranks 1..8', () => {
  assert.deepEqual([...GP_POINTS], [15, 12, 10, 8, 6, 4, 2, 1]);
  assert.equal(calculateGpPoints(1), 15);
  assert.equal(calculateGpPoints(2), 12);
  assert.equal(calculateGpPoints(3), 10);
  assert.equal(calculateGpPoints(8), 1);
  assert.equal(calculateGpPoints(9), 0);
  assert.equal(calculateGpPoints(0), 0);
});

test('getGpCourseSequence returns 3 distinct cities in slot order for country', () => {
  const seq = getGpCourseSequence('jp');
  assert.equal(seq.length, 3);
  assert.equal(seq[0], 'jp_tokyo');
  assert.equal(seq[1], 'jp_kyoto');
  assert.equal(seq[2], 'jp_osaka');

  const frSeq = getGpCourseSequence('fr');
  assert.deepEqual(frSeq, ['fr_paris', 'fr_nice', 'fr_lyon']);
});

test('applyRaceToGpStandings accumulates points and breaks ties by total time', () => {
  const race1 = [
    makeResult('a', 1, 60000, true),
    makeResult('b', 2, 62000),
    makeResult('c', 3, 65000),
  ];
  const s1 = applyRaceToGpStandings([], race1);
  assert.equal(s1[0].id, 'a');
  assert.equal(s1[0].totalPoints, 15);
  assert.equal(s1[1].id, 'b');
  assert.equal(s1[1].totalPoints, 12);

  // Swap 1st and 2nd in race 2: both have 27 pts! 'a' wins tie-break if faster total time
  const race2 = [
    makeResult('b', 1, 58000),
    makeResult('a', 2, 59000, true),
    makeResult('c', 3, 64000),
  ];
  const s2 = applyRaceToGpStandings(s1, race2);
  assert.equal(s2[0].totalPoints, 27);
  assert.equal(s2[1].totalPoints, 27);
  assert.equal(s2[0].id, 'a'); // 119000 < 120000
  assert.equal(s2[0].lastPoints, 12);
  assert.equal(s2[1].lastPoints, 15);
  assert.equal(s2[2].totalPoints, 20);
});

test('sortGpStandings handles DNF (null time) after timed racers on tie', () => {
  const sorted = sortGpStandings([
    {
      id: 'dnf',
      name: 'DNF',
      color: '#fff',
      totalPoints: 10,
      lastPoints: 10,
      totalTimeMs: null,
      lastRank: 3,
      lastFinishTimeMs: null,
      isLocal: false,
      isCpu: true,
      chassisId: 'pipe',
      tireId: 'standard',
      gliderId: 'super_wing',
    },
    {
      id: 'timed',
      name: 'Timed',
      color: '#000',
      totalPoints: 10,
      lastPoints: 10,
      totalTimeMs: 70000,
      lastRank: 3,
      lastFinishTimeMs: 70000,
      isLocal: true,
      isCpu: false,
      chassisId: 'pipe',
      tireId: 'standard',
      gliderId: 'super_wing',
    },
  ]);
  assert.equal(sorted[0].id, 'timed');
});
