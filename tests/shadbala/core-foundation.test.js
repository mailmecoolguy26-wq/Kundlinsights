'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const shadbala = require('../../src/shadbala');

test('returns the source-backed natural constants for every classical planet', () => {
  const expected = { Sun: 60, Moon: 51, Mars: 17, Mercury: 26, Jupiter: 34, Venus: 43, Saturn: 9 };
  for (const [planet, virupas] of Object.entries(expected)) assert.equal(shadbala.calculateNaisargikaBala(planet).rawVirupas, virupas);
  assert.throws(() => shadbala.calculateNaisargikaBala('Rahu'), /seven classical/);
});

test('converts units without presentation rounding and rounds only explicitly', () => {
  const raw = 123.456789;
  assert.ok(Math.abs(shadbala.rupasToVirupas(shadbala.virupasToRupas(raw)) - raw) < 1e-12);
  assert.equal(shadbala.roundForPresentation(raw), 123.46);
  assert.deepEqual(shadbala.presentVirupas(raw), { rawVirupas: raw, rawRupas: raw / 60, displayVirupas: 123.46, displayRupas: 2.06, decimalPlaces: 2 });
  assert.throws(() => shadbala.virupasToRupas(NaN), /finite/);
  assert.throws(() => shadbala.roundForPresentation(1, -1), /\[0, 12\]/);
});

test('Uccha Bala reaches zero at debilitation and sixty at exact exaltation for every planet', () => {
  for (const planet of shadbala.SEVEN_CLASSICAL_BODIES) {
    const debilitation = shadbala.DEBILITATION_LONGITUDES[planet];
    assert.equal(shadbala.calculateUcchaBala(planet, debilitation).rawVirupas, 0, planet);
    assert.equal(shadbala.calculateUcchaBala(planet, debilitation + 180).rawVirupas, 60, planet);
  }
});

test('Uccha Bala uses shortest circular distance across the zodiac boundary without rounding', () => {
  assert.equal(shadbala.shortestAngularDistance(359, 1), 2);
  assert.equal(shadbala.shortestAngularDistance(-1, 1), 2);
  assert.equal(shadbala.calculateUcchaBala('Sun', 10).rawVirupas, 60);
  assert.equal(shadbala.calculateUcchaBala('Sun', 100).rawVirupas, 30);
  assert.throws(() => shadbala.calculateUcchaBala('Sun', Infinity), /finite/);
});

test('partial engine conservatively withholds totals, thresholds, and unresolved components', () => {
  const input = Object.freeze({ bodies: Object.freeze({ Sun: Object.freeze({ canonicalSiderealLongitudeDegrees: 10 }) }) });
  const first = shadbala.calculatePartialShadbala(input);
  const second = shadbala.calculatePartialShadbala(input);
  assert.deepEqual(first, second);
  assert.equal(first.totalShadbala, null);
  assert.equal(first.byPlanet.Sun.components.sthanaBala.calculatedSubcomponents.ucchaBala.rawVirupas, 60);
  assert.equal(first.byPlanet.Sun.totalShadbala.rawVirupas, null);
  assert.equal(first.byPlanet.Sun.totalShadbala.meetsMinimum, null);
  assert.equal(first.byPlanet.Moon.components.sthanaBala.calculatedSubcomponents.ucchaBala.availability, 'unavailable');
  assert.deepEqual(input, { bodies: { Sun: { canonicalSiderealLongitudeDegrees: 10 } } });
  assert.equal(Object.isFrozen(first), true);
});

test('partial engine rejects invalid requested planets and contradictory inputs', () => {
  assert.throws(() => shadbala.calculatePartialShadbala({ bodies: {}, planets: ['Rahu'] }), /classical/);
  assert.throws(() => shadbala.calculatePartialShadbala({ bodies: { Sun: { canonicalSiderealLongitudeDegrees: 1, siderealLongitudeDegrees: 2 } } }), /contradictory/);
  assert.throws(() => shadbala.calculatePartialShadbala({}), /bodies/);
});

test('fixture schema accepts only declared owner-supplied independent references', () => {
  const fixture = shadbala.validateIndependentReferenceFixture({ fixtureId: 'owner-1', authority: 'owner-supplied-independent-reference', reference: {}, input: {}, conventions: {}, expected: {}, toleranceVirupas: 0.000001 });
  assert.equal(fixture.schemaVersion, 'shadbala-independent-reference-fixture-v1');
  assert.throws(() => shadbala.validateIndependentReferenceFixture({}), /fixtureId/);
  assert.throws(() => shadbala.validateIndependentReferenceFixture({ fixtureId: 'x', authority: 'internal', reference: {}, input: {}, conventions: {}, expected: {}, toleranceVirupas: 0 }), /owner-supplied/);
  assert.deepEqual(shadbala.EXPECTED_STHANA_SUBCOMPONENTS, ['uccha', 'saptavargaja', 'ojayugma', 'kendradi', 'drekkana']);
  assert.deepEqual(shadbala.EXPECTED_DIG_INPUTS, ['ascendantDegrees', 'descendantDegrees', 'midheavenDegrees', 'imumCoeliDegrees', 'weakPointDegrees', 'angularDistanceDegrees']);
});
