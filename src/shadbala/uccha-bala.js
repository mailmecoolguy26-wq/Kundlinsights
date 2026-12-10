'use strict';

const { normalizeSiderealLongitude } = require('../jyotish/classify-sidereal-longitude');
const { DEBILITATION_LONGITUDES, SEVEN_CLASSICAL_BODIES, SHADBALA_CORE_RULESET_ID, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID } = require('./reference-data');
const { calculatedComponent } = require('./contracts');

function shortestAngularDistance(firstDegrees, secondDegrees) {
  const difference = Math.abs(normalizeSiderealLongitude(firstDegrees) - normalizeSiderealLongitude(secondDegrees));
  return Math.min(difference, 360 - difference);
}
function calculateUcchaBala(planet, canonicalSiderealLongitudeDegrees, { rulesetId = SHADBALA_CORE_RULESET_ID } = {}) {
  if (!SEVEN_CLASSICAL_BODIES.includes(planet)) throw new RangeError(`Uccha Bala is defined only for seven classical planets; received ${String(planet)}.`);
  const normalizedLongitudeDegrees = normalizeSiderealLongitude(canonicalSiderealLongitudeDegrees);
  const debilitationLongitudeDegrees = DEBILITATION_LONGITUDES[planet];
  const distanceFromDebilitationDegrees = shortestAngularDistance(normalizedLongitudeDegrees, debilitationLongitudeDegrees);
  const rawVirupas = distanceFromDebilitationDegrees / 3;
  if (rulesetId !== SHADBALA_CORE_RULESET_ID && rulesetId !== SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID) throw new RangeError(`Unsupported Uccha Bala ruleset: ${rulesetId}`);
  return calculatedComponent('ucchaBala', rawVirupas, { planet, unit: 'virupa', formula: 'shortestAngularDistanceFromDebilitationDegrees / 3', normalizedLongitudeDegrees, debilitationLongitudeDegrees, distanceFromDebilitationDegrees, rangeVirupas: [0, 60], astronomyCalculation: 'not-performed' }, rulesetId);
}
module.exports = { calculateUcchaBala, shortestAngularDistance };
