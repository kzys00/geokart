import { getCoursesByCity } from './worlds';
import type { CityId, CourseId, GpStanding, RaceResultEntry } from './types';

/** Official Grand Prix points per race rank (1st through 8th). */
export const GP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1] as const;

export function calculateGpPoints(rank: number): number {
  if (!Number.isFinite(rank) || rank < 1) return 0;
  return GP_POINTS[rank - 1] ?? 0;
}

/** Always returns the 3 courses of the city in slot order (1 -> 2 -> 3). */
export function getGpCourseSequence(cityId: CityId): CourseId[] {
  return getCoursesByCity(cityId)
    .slice()
    .sort((a, b) => a.slotNumber - b.slotNumber)
    .map((c) => c.id);
}

/** Sort GP standings by total points desc, then total time asc, then last rank asc. */
export function sortGpStandings(standings: GpStanding[]): GpStanding[] {
  return standings.slice().sort((a, b) => {
    if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
    const aTime = a.totalTimeMs ?? Number.MAX_SAFE_INTEGER;
    const bTime = b.totalTimeMs ?? Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;
    return a.lastRank - b.lastRank;
  });
}

/**
 * Merges a completed race's results into cumulative GP standings and returns
 * the updated sorted standings table.
 */
export function applyRaceToGpStandings(
  prevStandings: GpStanding[],
  raceResults: RaceResultEntry[]
): GpStanding[] {
  const map = new Map<string, GpStanding>();
  for (const s of prevStandings) {
    map.set(s.id, { ...s });
  }

  for (const r of raceResults) {
    const earned = calculateGpPoints(r.rank);
    const existing = map.get(r.id);
    if (existing) {
      existing.name = r.name;
      existing.color = r.color;
      existing.totalPoints += earned;
      existing.lastPoints = earned;
      existing.lastRank = r.rank;
      existing.lastFinishTimeMs = r.finishTimeMs;
      existing.totalTimeMs =
        r.finishTimeMs === null
          ? existing.totalTimeMs
          : (existing.totalTimeMs ?? 0) + r.finishTimeMs;
      existing.isLocal = r.isLocal;
      existing.isCpu = r.isCpu;
      existing.chassisId = r.chassisId;
      existing.tireId = r.tireId;
      existing.gliderId = r.gliderId;
    } else {
      map.set(r.id, {
        id: r.id,
        name: r.name,
        color: r.color,
        totalPoints: earned,
        lastPoints: earned,
        totalTimeMs: r.finishTimeMs,
        lastRank: r.rank,
        lastFinishTimeMs: r.finishTimeMs,
        isLocal: r.isLocal,
        isCpu: r.isCpu,
        chassisId: r.chassisId,
        tireId: r.tireId,
        gliderId: r.gliderId,
      });
    }
  }

  return sortGpStandings(Array.from(map.values()));
}
