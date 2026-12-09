'use strict';
const { classifySiderealLongitude } = require('../jyotish/classify-sidereal-longitude');
const { deriveVargaFromSiderealLongitude } = require('../varga');
const { calculateRashiHouses } = require('../bhava');
const { SEVEN_CLASSICAL_BODIES, OJAYUGMA_PARITY, DREKKANA_ORDINAL, KENDRADI_VIRUPAS, SAPTAVARGAJA_SCORES, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID } = require('./reference-data');
const { calculatedComponent } = require('./contracts');
function ensurePlanet(planet) { if (!SEVEN_CLASSICAL_BODIES.includes(planet)) throw new RangeError(`Sthana Bala is defined only for seven classical planets; received ${String(planet)}.`); }
function parity(rashiIndex) { return rashiIndex % 2 === 1 ? 'odd' : 'even'; }
function calculateOjayugmaBala(planet, canonicalSiderealLongitudeDegrees) {
  ensurePlanet(planet); const d1 = classifySiderealLongitude(canonicalSiderealLongitudeDegrees); const d9 = deriveVargaFromSiderealLongitude('D9', canonicalSiderealLongitudeDegrees);
  const expectedParity = OJAYUGMA_PARITY[planet]; const d1Match = parity(d1.rashi.rashiIndex) === expectedParity; const d9Match = parity(d9.resultingRashi.rashiIndex) === expectedParity;
  return calculatedComponent('ojayugmaBala', (d1Match ? 15 : 0) + (d9Match ? 15 : 0), { planet, d1RashiIndex: d1.rashi.rashiIndex, d9RashiIndex: d9.resultingRashi.rashiIndex, expectedParity, d1Match, d9Match, unit: 'virupa' }, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID);
}
function calculateDrekkanaBala(planet, canonicalSiderealLongitudeDegrees) {
  ensurePlanet(planet); const d1 = classifySiderealLongitude(canonicalSiderealLongitudeDegrees); const degree = d1.rashi.degreesWithinRashi; const ordinal = Math.floor(degree / 10) + 1; const expectedOrdinal = DREKKANA_ORDINAL[planet];
  return calculatedComponent('drekkanaBala', ordinal === expectedOrdinal ? 15 : 0, { planet, degreesWithinRashi: degree, ordinal, expectedOrdinal, interval: ordinal === 1 ? '[0,10)' : ordinal === 2 ? '[10,20)' : '[20,30)', unit: 'virupa', convention: 'provisional-sanskrit-order; Santhanam-English-order-conflict-recorded' }, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID);
}
function calculateKendradiBala(planet, canonicalSiderealLongitudeDegrees, ascendantCanonicalSiderealLongitude) {
  ensurePlanet(planet); const houses = calculateRashiHouses({ ascendantCanonicalSiderealLongitude, bodies: { [planet]: canonicalSiderealLongitudeDegrees } }); const assignment = houses.planetaryAssignments[0]; const houseNumber = assignment.rashiHouseNumber;
  return calculatedComponent('kendradiBala', KENDRADI_VIRUPAS[houseNumber], { planet, houseSystemId: houses.houseSystemId, houseNumber, unit: 'virupa', convention: 'explicit-whole-sign-only; not-compatible-with-cusp-based-houses' }, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID);
}
function scoreSaptavargajaDignity(status) { if (!Object.hasOwn(SAPTAVARGAJA_SCORES, status)) throw new RangeError(`Unsupported Saptavargaja dignity status: ${String(status)}.`); return SAPTAVARGAJA_SCORES[status]; }
module.exports = { calculateOjayugmaBala, calculateDrekkanaBala, calculateKendradiBala, scoreSaptavargajaDignity, parity };
