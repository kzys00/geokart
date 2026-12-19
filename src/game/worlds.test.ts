import test from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, COURSES, getCitiesByRegion, getCoursesByCity } from './worlds';
import { CHASSIS_CATALOG, TIRE_CATALOG, GLIDER_CATALOG, computeStatBars, computeKartPhysics } from './catalog';

test('contains all 20 cities and 60 unique courses with valid waypoints', () => {
  assert.equal(CITIES.length, 20);
  assert.equal(COURSES.length, 60);

  const uniqueIds = new Set(COURSES.map((c) => c.id));
  assert.equal(uniqueIds.size, 60);

  for (const city of CITIES) {
    const cityCourses = getCoursesByCity(city.id);
    assert.equal(cityCourses.length, 3, `${city.id} should have 3 courses`);
    for (const course of cityCourses) {
      assert.ok(course.waypoints.length >= 5, `${course.id} should have >= 5 waypoints`);
      for (const wp of course.waypoints) {
        assert.ok(wp.lat >= -90 && wp.lat <= 90, `valid lat on ${course.id}`);
        assert.ok(wp.lon >= -180 && wp.lon <= 180, `valid lon on ${course.id}`);
      }
    }
  }
});

test('region filter covers all 20 cities without omission', () => {
  const sum =
    getCitiesByRegion('asia_me').length +
    getCitiesByRegion('europe').length +
    getCitiesByRegion('americas').length +
    getCitiesByRegion('oceania_africa').length;
  assert.equal(sum, 20);
});

test('garage catalog has 5 chassis, 5 tires, 4 gliders and valid physics scaling', () => {
  assert.equal(CHASSIS_CATALOG.length, 5);
  assert.equal(TIRE_CATALOG.length, 5);
  assert.equal(GLIDER_CATALOG.length, 4);

  const fast = computeKartPhysics('hyper_f1', 'slick_pro', 'cyber_delta');
  const nimble = computeKartPhysics('street_b', 'roller_mini', 'cloud_kite');
  assert.ok(fast.maxSpeed > nimble.maxSpeed);
  assert.ok(nimble.accel > fast.accel);
  assert.ok(nimble.handling > fast.handling);

  const bars = computeStatBars('pipe', 'standard', 'super_wing');
  assert.ok(bars.speed >= 0.6 && bars.speed <= 5.0);
  assert.ok(bars.grip >= 0.6 && bars.grip <= 5.0);
});
