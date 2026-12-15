'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const shadbala = require('../../src/shadbala');

test('returns the source-backed natural constants for every classical planet', () => {
  const expected = { Sun: 60, Moon: 360 / 7, Mars: 120 / 7, Mercury: 180 / 7, Jupiter: 240 / 7, Venus: 300 / 7, Saturn: 60 / 7 };
  for (const [planet, virupas] of Object.entries(expected)) assert.equal(shadbala.calculateNaisargikaBala(planet).rawVirupas, virupas);
  assert.throws(() => shadbala.calculateNaisargikaBala('Rahu'), /seven classical/);
});

test('keeps legacy Naisargika integers isolated from the Santhanam exact-fraction convention', () => {
  assert.equal(shadbala.calculateNaisargikaBala('Saturn').rawVirupas, 60 / 7);
  assert.equal(shadbala.calculateNaisargikaBala('Sun').rawVirupas, 60);
  assert.equal(shadbala.calculateNaisargikaBala('Mars', { rulesetId: shadbala.SHADBALA_CORE_RULESET_ID }).rawVirupas, 17);
  assert.equal(shadbala.calculateNaisargikaBala('Mars').rulesetId, shadbala.SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID);
});

test('calculates Ojayugma across D1/D9 parity, including Mercury and Saturn', () => {
  assert.equal(shadbala.calculateOjayugmaBala('Sun', 0).rawVirupas, 30);
  assert.equal(shadbala.calculateOjayugmaBala('Moon', 30).rawVirupas, 30);
  assert.equal(shadbala.calculateOjayugmaBala('Mercury', 30).rawVirupas, 0);
  assert.equal(shadbala.calculateOjayugmaBala('Saturn', 30).rawVirupas, 0);
});

test('calculates provisional Sanskrit-order Drekkana at exact boundaries', () => {
  assert.equal(shadbala.calculateDrekkanaBala('Sun', 0).rawVirupas, 15);
  assert.equal(shadbala.calculateDrekkanaBala('Mercury', 10).rawVirupas, 15);
  assert.equal(shadbala.calculateDrekkanaBala('Venus', 20).rawVirupas, 15);
  assert.equal(shadbala.calculateDrekkanaBala('Sun', 10 - 1e-10).rawVirupas, 15);
  assert.equal(shadbala.calculateDrekkanaBala('Sun', 10).rawVirupas, 0);
});

test('maps all whole-sign houses for Kendradi and maps Saptavargaja scoring without aggregation', () => {
  const expected = [60,30,15,60,30,15,60,30,15,60,30,15];
  expected.forEach((value, index) => assert.equal(shadbala.calculateKendradiBala('Sun', index * 30, 0).rawVirupas, value));
  assert.equal(shadbala.scoreSaptavargajaDignity('moolatrikona'), 45);
  assert.equal(shadbala.scoreSaptavargajaDignity('greatEnemy'), 2);
  assert.throws(() => shadbala.scoreSaptavargajaDignity('exalted'), /Unsupported/);
});

test('calculates Dig Bala only from materialized validated angle inputs', () => {
  const angles = { ascendantDegrees: 0, descendantDegrees: 180, midheavenDegrees: 90, imumCoeliDegrees: 270, coordinateProvenance: { provider: 'synthetic-test' } };
  assert.equal(shadbala.calculateDigBala('Sun', 270, angles).rawVirupas, 0);
  assert.equal(shadbala.calculateDigBala('Sun', 0, angles).rawVirupas, 30);
  assert.equal(shadbala.calculateDigBala('Sun', 90, angles).rawVirupas, 60);
  assert.equal(shadbala.calculateDigBala('Saturn', 180, angles).rawVirupas, 60);
  assert.throws(() => shadbala.calculateDigBala('Sun', 0, { ...angles, descendantDegrees: 179 }), /opposite/);
  assert.throws(() => shadbala.calculateDigBala('Sun', 0, { ascendantDegrees: 0 }), /finite angle/);
});

test('adapts native Swiss Ascendant/MC axes only when the binding exposes both', () => {
  const binding = { constants: { SEFLG_SIDEREAL: 64, OK: 0 }, houses_ex2: () => ({ flag: 0, error: '', data: { points: [359, 89] } }) };
  const result = shadbala.calculateSwissNativeDigAngles({ nativeAdapter: { binding }, jdUt: 2450000.5, observer: { latitude: 10, longitude: 20, coordinateReference: 'WGS84' }, calculationStatus: 'SYNTHETIC_TEST' });
  assert.equal(result.availability, 'calculated'); assert.equal(result.angles.descendantDegrees, 179); assert.equal(result.angles.imumCoeliDegrees, 269);
  const missing = shadbala.calculateSwissNativeDigAngles({ nativeAdapter: { binding: { ...binding, houses_ex2: () => ({ flag: 0, data: { points: [1] } }) } }, jdUt: 1, observer: { latitude: 0, longitude: 0, coordinateReference: 'WGS84' } });
  assert.equal(missing.availability, 'unavailable');
});

test('requires provenance-bearing temporal evidence and handles day/night Tribhaga boundaries', () => {
  const base = { previousSunriseUtc: '2020-01-01T06:00:00.000Z', previousSunsetUtc: '2020-01-01T18:00:00.000Z', nextSunriseUtc: '2020-01-02T06:00:00.000Z', nextSunsetUtc: '2020-01-02T18:00:00.000Z', apparentLocalSolarTimeMinutes: 360, observer: { latitude: 0, longitude: 0, coordinateReference: 'WGS84' }, timezoneProvenance: 'UTC', calendarProvenance: 'gregorian', provenance: { provider: 'synthetic', solarEventConvention: 'synthetic-geometric' } };
  assert.equal(shadbala.validateTemporalEvidence({}).availability, 'unavailable');
  assert.equal(shadbala.calculateTribhagaBala('Mercury', { ...base, birthInstantUtc: '2020-01-01T06:00:00.000Z' }).rawVirupas, 60);
  assert.equal(shadbala.calculateTribhagaBala('Sun', { ...base, birthInstantUtc: '2020-01-01T10:00:00.000Z' }).rawVirupas, 60);
  assert.equal(shadbala.calculateTribhagaBala('Saturn', { ...base, birthInstantUtc: '2020-01-01T14:00:00.000Z' }).rawVirupas, 60);
  assert.equal(shadbala.calculateTribhagaBala('Moon', { ...base, birthInstantUtc: '2020-01-01T18:00:00.000Z' }).rawVirupas, 60);
  assert.equal(shadbala.calculateTribhagaBala('Jupiter', { ...base, birthInstantUtc: '2020-01-01T23:00:00.000Z' }).rawVirupas, 60);
  assert.equal(shadbala.calculateNatonnataBala().availability, 'unavailable');
});

test('requires explicit provenance-bearing classifications to aggregate Saptavargaja and all five compatible components for Sthana', () => {
  const evidence = shadbala.REQUIRED_VARGAS.map((vargaId) => ({ vargaId, dignityStatus: 'friend', rulesetId: shadbala.SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID, provenance: { fixture: 'synthetic' } }));
  const saptavargaja = shadbala.calculateSaptavargajaBala(evidence);
  assert.equal(saptavargaja.rawVirupas, 105);
  assert.throws(() => shadbala.calculateSaptavargajaBala(evidence.map((item, i) => i === 0 ? { ...item, provenance: null } : item)), /provenance/);
  const parts = { ucchaBala: shadbala.calculateUcchaBala('Sun', 10, { rulesetId: shadbala.SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID }), saptavargajaBala: saptavargaja, ojayugmaBala: shadbala.calculateOjayugmaBala('Sun', 0), kendradiBala: shadbala.calculateKendradiBala('Sun', 0, 0), drekkanaBala: shadbala.calculateDrekkanaBala('Sun', 0) };
  assert.equal(shadbala.calculateSthanaBala(parts).rawVirupas, 270);
  assert.equal(shadbala.calculateSthanaBala({ ...parts, saptavargajaBala: null }).availability, 'unavailable');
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
