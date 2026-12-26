import { COURSES, getCoursesByCity } from './worlds';
import type { CityId, CourseId, CourseVisualTheme } from './types';

export type StreetlightStyle = 'classic_globe' | 'modern_arm' | 'lantern' | 'sleek_arch';

export interface CityVisualPalette extends CourseVisualTheme {
  cityId: CityId;
}

/**
 * Lookup the rich visual color palette for a specific course (each of the 60
 * distinct city courses owns its own unique theme palette!).
 */
export function getCoursePalette(courseId: CourseId): CityVisualPalette {
  const course = COURSES.find((c) => c.id === courseId) ?? COURSES[0];
  return {
    cityId: course.cityId,
    ...course.theme,
  };
}

/** Fallback lookup by Country/Cup ID (uses its first city course's palette). */
export function getCityPalette(cityId: CityId): CityVisualPalette {
  const first = getCoursesByCity(cityId)[0] ?? COURSES[0];
  return {
    cityId: first.cityId,
    ...first.theme,
  };
}
