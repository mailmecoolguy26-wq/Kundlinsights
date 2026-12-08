'use strict';

const { classifySiderealLongitude } = require('../jyotish/classify-sidereal-longitude');
const { ENGINE_ID, ENGINE_VERSION, CHARA_KARAKA_COMPARISON_TOLERANCE_ARCSECONDS, CHARA_KARAKA_COMPARISON_TOLERANCE_DEGREES, resolveCharaKarakaRuleset } = require('./reference-data');

function freeze(value) { return Object.freeze(value); }
function longitudeFor(body, input) {
  const canonical = input && input.canonicalSiderealLongitudeDegrees;
  const sidereal = input && input.siderealLongitudeDegrees;
  if (canonical !== undefined && sidereal !== undefined && canonical !== sidereal) throw new RangeError(`Body ${body} supplies contradictory canonical sidereal longitudes.`);
  const longitude = canonical === undefined ? sidereal : canonical;
  if (typeof longitude !== 'number' || !Number.isFinite(longitude)) throw new TypeError(`Body ${body} must provide a finite canonicalSiderealLongitudeDegrees.`);
  return longitude;
}
function evidence(body, input, ruleset) {
  const canonicalSiderealLongitudeDegrees = longitudeFor(body, input);
  const coordinates = classifySiderealLongitude(canonicalSiderealLongitudeDegrees);
  const rawDegreesWithinRashi = coordinates.rashi.degreesWithinRashi;
  const effectiveDegreesWithinRashi = body === 'Rahu' && ruleset.rahuTreatment === 'reverse-within-rashi' ? 30 - rawDegreesWithinRashi : rawDegreesWithinRashi;
  return freeze({ body, canonicalSiderealLongitudeDegrees, normalizedCanonicalSiderealLongitudeDegrees: coordinates.normalizedLongitudeDegrees, rashi: freeze({ ...coordinates.rashi }), rawDegreesWithinRashi, effectiveDegreesWithinRashi, rahuTreatment: body === 'Rahu' ? ruleset.rahuTreatment : 'not-applicable' });
}
function tied(a, b) { return Math.abs(a.effectiveDegreesWithinRashi - b.effectiveDegreesWithinRashi) <= CHARA_KARAKA_COMPARISON_TOLERANCE_DEGREES; }

function calculateCharaKarakas({ bodies, rulesetId, coordinateProvenance = null } = {}) {
  if (!bodies || typeof bodies !== 'object' || Array.isArray(bodies)) throw new TypeError('bodies must be an object keyed by canonical body name.');
  const ruleset = resolveCharaKarakaRuleset(rulesetId);
  const ranking = ruleset.bodies.map((body) => {
    if (!Object.prototype.hasOwnProperty.call(bodies, body)) throw new RangeError(`Missing required Chara Karaka body: ${body}.`);
    return evidence(body, bodies[body], ruleset);
  }).sort((a, b) => b.effectiveDegreesWithinRashi - a.effectiveDegreesWithinRashi || a.body.localeCompare(b.body));
  const tieGroups = [];
  for (let index = 0; index < ranking.length;) {
    let end = index + 1;
    while (end < ranking.length && tied(ranking[index], ranking[end])) end += 1;
    if (end - index > 1) tieGroups.push(freeze({ rankStart: index + 1, rankEnd: end, bodies: freeze(ranking.slice(index, end).map((item) => item.body)), comparisonToleranceArcseconds: CHARA_KARAKA_COMPARISON_TOLERANCE_ARCSECONDS }));
    index = end;
  }
  const tiedRanks = new Set(tieGroups.flatMap((group) => Array.from({ length: group.rankEnd - group.rankStart + 1 }, (_, offset) => group.rankStart + offset)));
  const hasUnresolvedTie = tieGroups.length > 0;
  const rankedBodies = freeze(ranking.map((item, index) => freeze({ ...item, rank: index + 1, role: tiedRanks.has(index + 1) ? null : ruleset.roles[index] })));
  const assignments = freeze(Object.fromEntries(rankedBodies.filter((item) => item.role).map((item) => [item.role, item.body])));
  return freeze({ engineId: ENGINE_ID, engineVersion: ENGINE_VERSION, calculationStatus: hasUnresolvedTie ? 'unresolved-tie' : 'complete', rulesetId: ruleset.id, ruleset, charaKarakas: assignments, rankedBodies, tieGroups: freeze(tieGroups), limitations: freeze(hasUnresolvedTie ? ['Role assignment is withheld when rank evidence is tied at configured comparison precision.'] : ['No interpretive or product-specific logic is included.']), provenance: freeze({ coordinateAuthority: 'canonical-sidereal', coordinateProvenance, comparison: freeze({ ranking: 'descending effective degrees within rashi', toleranceArcseconds: CHARA_KARAKA_COMPARISON_TOLERANCE_ARCSECONDS, tiePolicy: 'unresolved; no implicit body-order tie-break' }), boundaryPolicy: '[0, 30) within rashi; 360 normalizes to 0', source: ruleset.source }) });
}
module.exports = { calculateCharaKarakas };
