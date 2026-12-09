'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateCharaDasha, duration, isSavya, DASHA_YEAR_CONVENTIONS } = require('../../src/jaimini');
const { RASHI_DEFINITIONS } = require('../../src/jyotish');
const profileId = 'jaimini-chara-dasha-lagna-ninth-savya-v1';
const bodies = Object.freeze({ Sun:{canonicalSiderealLongitudeDegrees:120}, Moon:{canonicalSiderealLongitudeDegrees:95}, Mars:{canonicalSiderealLongitudeDegrees:195}, Mercury:{canonicalSiderealLongitudeDegrees:65}, Jupiter:{canonicalSiderealLongitudeDegrees:330}, Venus:{canonicalSiderealLongitudeDegrees:35}, Saturn:{canonicalSiderealLongitudeDegrees:285}, Rahu:{canonicalSiderealLongitudeDegrees:15}, Ketu:{canonicalSiderealLongitudeDegrees:225} });
function calculate(ascendant, options = {}) { return calculateCharaDasha({ birthInstant:'2000-01-01T00:00:00.000Z', ascendantCanonicalSiderealLongitude:ascendant, bodies, profileId, ...options }); }
function contains(period, instant) { const value = BigInt(Date.parse(instant)); return BigInt(period.startInstant.epochMilliseconds) <= value && value < BigInt(period.endInstant.epochMilliseconds); }

test('requires an explicit isolated profile and completes all twelve Lagna starts', () => {
  for (const sign of RASHI_DEFINITIONS) { const result = calculate(sign.startDegrees); assert.equal(result.startSign.rashiIndex, sign.rashiIndex); assert.equal(result.periods.length, 12); assert.equal(new Set(result.periods.map((period) => period.sign.rashiIndex)).size, 12); }
  assert.throws(() => calculateCharaDasha({ birthInstant:'2000-01-01T00:00:00Z', ascendantCanonicalSiderealLongitude:0, bodies }), /explicit Chara Dasha profileId/);
});
test('separates ninth-sign sequence direction from per-sign duration direction', () => {
  const forward = calculate(0); const reverse = calculate(90);
  assert.equal(forward.sequenceDirection, 'forward'); assert.equal(reverse.sequenceDirection, 'reverse');
  assert.equal(forward.periods[0].sign.rashiIndex, 1); assert.equal(forward.periods[1].sign.rashiIndex, 2);
  assert.equal(reverse.periods[0].sign.rashiIndex, 4); assert.equal(reverse.periods[1].sign.rashiIndex, 3);
  assert.equal(forward.periods.find((period) => period.sign.rashiIndex === 4).duration.durationDirection, 'reverse');
});
test('handles sign-lord own placement, counting, and documented co-lord policy', () => {
  const result = calculate(0); const aries = result.periods[0]; assert.equal(aries.duration.selectedLord.body, 'Mars'); assert.equal(aries.duration.years, 6);
  const scorpio = result.periods.find((period) => period.sign.rashiIndex === 8); assert.equal(scorpio.duration.selectedLord.decision, 'one-co-lord-home-use-other');
  const contested = duration(8, { ...bodies, Ketu:{canonicalSiderealLongitudeDegrees:0} }, result.provenance.profile); assert.equal(contested.selectedLord.decision, 'co-lord-occupancy-modality-duration');
  const own = duration(1, { ...bodies, Mars:{canonicalSiderealLongitudeDegrees:5} }, result.provenance.profile); assert.equal(own.years, 12);
  assert.equal(isSavya(1), true); assert.equal(isSavya(4), false);
});
test('builds contiguous half-open MD and equal AD timelines without gaps or overlaps', () => {
  const result = calculate(0, { asOfInstant:'2008-01-01T00:00:00.000Z' });
  for (let index = 1; index < result.periods.length; index += 1) assert.equal(result.periods[index - 1].endInstant.epochMilliseconds, result.periods[index].startInstant.epochMilliseconds);
  for (const period of result.periods) { assert.equal(period.children.length, 12); assert.equal(period.children[0].startInstant.epochMilliseconds, period.startInstant.epochMilliseconds); assert.equal(period.children.at(-1).endInstant.epochMilliseconds, period.endInstant.epochMilliseconds); for (let index = 1; index < period.children.length; index += 1) assert.equal(period.children[index - 1].endInstant.epochMilliseconds, period.children[index].startInstant.epochMilliseconds); }
  assert.ok(result.activeAt === null || contains(result.activeAt, '2008-01-01T00:00:00.000Z'));
});
test('is deterministic, immutable, and rejects unavailable evidence', () => {
  const first = calculate(0); assert.deepEqual(first, calculate(0)); assert.equal(Object.isFrozen(first), true); assert.throws(() => { first.periods.push('x'); }, TypeError);
  assert.throws(() => calculateCharaDasha({ birthInstant:'invalid', ascendantCanonicalSiderealLongitude:0, bodies, profileId }), TypeError);
  assert.throws(() => calculateCharaDasha({ birthInstant:'2000-01-01T00:00:00Z', ascendantCanonicalSiderealLongitude:0, bodies:{ ...bodies, Mars:undefined }, profileId }), /Mars/);
  const snapshot = JSON.stringify(bodies); calculate(0); assert.equal(JSON.stringify(bodies), snapshot);
});
test('keeps V1 parent-first ADs and isolates the provisional ninth-from-parent candidate', () => {
  const v1 = calculate(0); const candidate = calculateCharaDasha({ birthInstant:'2000-01-01T00:00:00.000Z', ascendantCanonicalSiderealLongitude:0, bodies, profileId:'jaimini-chara-dasha-lagna-ninth-savya-rao-ad-candidate-v1' });
  assert.equal(v1.periods[0].children[0].sign.rashiIndex, v1.periods[0].sign.rashiIndex);
  assert.notEqual(candidate.periods[0].children[0].sign.rashiIndex, candidate.periods[0].sign.rashiIndex);
  assert.equal(candidate.periods[0].children.at(-1).sign.rashiIndex, candidate.periods[0].sign.rashiIndex);
  const cancer = candidate.periods.find((period) => period.sign.rashiIndex === 4); assert.notEqual(cancer.children[0].sequenceDirection, candidate.sequenceDirection);
});
test('exposes alternative time conventions without changing the V1 year and marks first-cycle expiry unavailable', () => {
  assert.equal(DASHA_YEAR_CONVENTIONS['civil-365.25-day-v1'].milliseconds, '31557600000');
  assert.notEqual(DASHA_YEAR_CONVENTIONS['civil-365.2425-day-v1'].milliseconds, DASHA_YEAR_CONVENTIONS['civil-365.25-day-v1'].milliseconds);
  assert.notEqual(DASHA_YEAR_CONVENTIONS['savana-360-day-v1'].milliseconds, DASHA_YEAR_CONVENTIONS['civil-365.25-day-v1'].milliseconds);
  const first = calculate(0); const expired = calculate(0, { asOfInstant: new Date(Number(first.periods.at(-1).endInstant.epochMilliseconds) + 1).toISOString() }); assert.equal(expired.calculationStatus, 'unavailable-first-cycle-expired'); assert.equal(expired.activeAt, null);
});
