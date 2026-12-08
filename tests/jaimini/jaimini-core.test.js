'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateCharaKarakas, calculateKarakamsha, calculateJaiminiRashiDrishti } = require('../../src/jaimini');
const { RASHI_DEFINITIONS } = require('../../src/jyotish');

const bodies = Object.freeze({ Sun: { canonicalSiderealLongitudeDegrees: 10.1 }, Moon: { canonicalSiderealLongitudeDegrees: 44.2 }, Mars: { canonicalSiderealLongitudeDegrees: 78.3 }, Mercury: { canonicalSiderealLongitudeDegrees: 102.4 }, Jupiter: { canonicalSiderealLongitudeDegrees: 136.5 }, Venus: { canonicalSiderealLongitudeDegrees: 170.6 }, Saturn: { canonicalSiderealLongitudeDegrees: 204.7 }, Rahu: { canonicalSiderealLongitudeDegrees: 238.8 } });
function seven() { return calculateCharaKarakas({ bodies, rulesetId: 'jaimini-chara-karaka-7-v1' }); }
function eight() { return calculateCharaKarakas({ bodies, rulesetId: 'jaimini-chara-karaka-8-rahu-reversed-v1' }); }

test('calculates both explicit Chara Karaka rulesets without a public default', () => {
  assert.equal(seven().calculationStatus, 'complete');
  assert.equal(Object.keys(seven().charaKarakas).length, 7);
  assert.equal(eight().calculationStatus, 'complete');
  assert.equal(Object.keys(eight().charaKarakas).length, 8);
  assert.equal(eight().ruleset.rahuTreatment, 'reverse-within-rashi');
  assert.throws(() => calculateCharaKarakas({ bodies }), /explicit Chara Karaka rulesetId/);
});

test('uses within-sign degrees and reverses Rahu only in the eight-karaka rule', () => {
  const input = { ...bodies, Rahu: { canonicalSiderealLongitudeDegrees: 30 }, Sun: { canonicalSiderealLongitudeDegrees: 29.9 } };
  const result = calculateCharaKarakas({ bodies: input, rulesetId: 'jaimini-chara-karaka-8-rahu-reversed-v1' });
  const rahu = result.rankedBodies.find((item) => item.body === 'Rahu');
  assert.equal(rahu.rawDegreesWithinRashi, 0);
  assert.equal(rahu.effectiveDegreesWithinRashi, 30);
  assert.equal(rahu.rank, 1);
  const atEnd = calculateCharaKarakas({ bodies: { ...input, Rahu: { canonicalSiderealLongitudeDegrees: 59.999999999 } }, rulesetId: 'jaimini-chara-karaka-8-rahu-reversed-v1' }).rankedBodies.find((item) => item.body === 'Rahu');
  assert.ok(atEnd.effectiveDegreesWithinRashi < 1e-8);
});

test('withholds only tied ranks and preserves degree evidence', () => {
  const result = calculateCharaKarakas({ bodies: { ...bodies, Sun: { canonicalSiderealLongitudeDegrees: 29 }, Moon: { canonicalSiderealLongitudeDegrees: 59 } }, rulesetId: 'jaimini-chara-karaka-7-v1' });
  assert.equal(result.calculationStatus, 'unresolved-tie');
  assert.deepEqual(result.tieGroups[0].bodies, ['Moon', 'Sun']);
  assert.equal(result.rankedBodies[0].role, null);
  assert.ok(result.rankedBodies.slice(2).every((item) => item.role));
  const near = calculateCharaKarakas({ bodies: { ...bodies, Sun: { canonicalSiderealLongitudeDegrees: 29 }, Moon: { canonicalSiderealLongitudeDegrees: 59 - 1e-8 } }, rulesetId: 'jaimini-chara-karaka-7-v1' });
  assert.equal(near.calculationStatus, 'complete');
});

test('rejects missing or invalid required inputs and does not mutate inputs', () => {
  assert.throws(() => calculateCharaKarakas({ bodies: { Sun: bodies.Sun }, rulesetId: 'jaimini-chara-karaka-7-v1' }), /Missing required/);
  assert.throws(() => calculateCharaKarakas({ bodies: { ...bodies, Mars: { canonicalSiderealLongitudeDegrees: NaN } }, rulesetId: 'jaimini-chara-karaka-7-v1' }), TypeError);
  const snapshot = JSON.stringify(bodies); seven(); assert.equal(JSON.stringify(bodies), snapshot);
});

test('derives Karakamsha exclusively from validated D9 output and selected AK', () => {
  const karakas = eight(); const result = calculateKarakamsha({ charaKarakas: karakas });
  assert.equal(result.calculationStatus, 'complete');
  assert.equal(result.atmakaraka, karakas.charaKarakas.AK);
  assert.equal(result.navamsha.varga.id, 'D9');
  assert.equal(result.karakamshaRashi.rashiIndex, result.navamsha.resultingRashi.rashiIndex);
  assert.throws(() => calculateKarakamsha({ charaKarakas: calculateCharaKarakas({ bodies: { ...bodies, Sun: { canonicalSiderealLongitudeDegrees: 29 }, Moon: { canonicalSiderealLongitudeDegrees: 59 } }, rulesetId: 'jaimini-chara-karaka-7-v1' }) }), /unambiguous Atmakaraka/);
});

test('creates all-twelve-sign Jaimini Rashi Drishti graph separately from Graha Drishti', () => {
  const input = Object.fromEntries(RASHI_DEFINITIONS.map((sign) => [`B${sign.rashiIndex}`, { canonicalSiderealLongitudeDegrees: sign.startDegrees }]));
  const result = calculateJaiminiRashiDrishti({ bodies: input });
  assert.equal(result.relationships.length, 12);
  for (const relationship of result.relationships) assert.equal(relationship.targetRashis.length, 3);
  assert.deepEqual(result.relationships[0].targetRashis.map((target) => target.rashi.rashiIndex), [5, 8, 11]);
  assert.deepEqual(result.relationships[1].targetRashis.map((target) => target.rashi.rashiIndex), [4, 7, 10]);
  assert.deepEqual(result.relationships[2].targetRashis.map((target) => target.rashi.rashiIndex), [6, 9, 12]);
  assert.ok(result.relationships[0].targetRashis.every((target) => target.bodies.length === 1));
});

test('is deterministic and returns immutable results', () => {
  const first = eight(); const second = eight(); assert.deepEqual(first, second);
  assert.equal(Object.isFrozen(first), true); assert.equal(Object.isFrozen(first.rankedBodies), true); assert.equal(Object.isFrozen(first.rankedBodies[0]), true);
  assert.throws(() => { first.rankedBodies.push('x'); }, TypeError);
  const snapshot = JSON.stringify(bodies); calculateJaiminiRashiDrishti({ bodies }); calculateKarakamsha({ charaKarakas: first }); assert.equal(JSON.stringify(bodies), snapshot);
});
