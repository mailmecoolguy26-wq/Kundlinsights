'use strict';

const { SEVEN_CLASSICAL_BODIES, SHADBALA_CORE_RULESET_ID, AVAILABILITY, VALIDATION } = require('./reference-data');
const { freeze, unavailableComponent, unresolvedComponent } = require('./contracts');
const { calculateNaisargikaBala } = require('./naisargika-bala');
const { calculateUcchaBala } = require('./uccha-bala');
const { virupasToRupas, roundForPresentation } = require('./units');

const UNRESOLVED = Object.freeze({
  saptavargajaBala: ['approved-saptavargaja-dignity-score-table', 'approved-panchadha-maitri-convention'],
  ojayugmaBala: ['approved-planet-sex-classification-transcription'], kendradiBala: ['approved-house-system-convention'],
  drekkanaBala: ['approved-planet-sex-classification-transcription'], digBala: ['authoritative-ascendant-mc-ic'],
  kalaBala: ['approved-kala-bala-methodology', 'sunrise-sunset-local-apparent-time', 'declination-obliquity'],
  cheshtaBala: ['approved-cheshta-methodology', 'mean-true-longitudes-and-sighrocca'],
  drikBala: ['approved-fractional-drik-methodology'], planetaryWarAdjustment: ['approved-planetary-war-methodology']
});

function longitudeFor(body) {
  if (!body || typeof body !== 'object') return null;
  const canonical = body.canonicalSiderealLongitudeDegrees;
  const sidereal = body.siderealLongitudeDegrees;
  if (canonical !== undefined && sidereal !== undefined && canonical !== sidereal) throw new RangeError('Body supplies contradictory canonical sidereal longitudes.');
  const longitude = canonical === undefined ? sidereal : canonical;
  if (longitude === undefined) return null;
  if (typeof longitude !== 'number' || !Number.isFinite(longitude)) throw new TypeError('canonicalSiderealLongitudeDegrees must be a finite number.');
  return longitude;
}
function partialPlanet(planet, body) {
  const longitude = longitudeFor(body);
  const uccha = longitude === null
    ? unavailableComponent('ucchaBala', ['canonicalSiderealLongitudeDegrees'], 'Uccha Bala requires canonical sidereal longitude.')
    : calculateUcchaBala(planet, longitude);
  const components = freeze({
    sthanaBala: freeze({ availability: AVAILABILITY.UNRESOLVED, rawVirupas: null, calculatedSubcomponents: freeze({ ucchaBala: uccha }),
      missingSubcomponents: freeze(['saptavargajaBala', 'ojayugmaBala', 'kendradiBala', 'drekkanaBala']),
      limitations: freeze(['Uccha Bala alone is not total Sthana Bala.']) }),
    digBala: unresolvedComponent('digBala', UNRESOLVED.digBala, 'Dig Bala requires approved angular points.'),
    kalaBala: unresolvedComponent('kalaBala', UNRESOLVED.kalaBala, 'Kala Bala remains methodology- and astronomy-blocked.'),
    cheshtaBala: unresolvedComponent('cheshtaBala', UNRESOLVED.cheshtaBala, 'Cheshta Bala remains methodology- and ephemeris-blocked.'),
    naisargikaBala: calculateNaisargikaBala(planet, { rulesetId: SHADBALA_CORE_RULESET_ID }),
    drikBala: unresolvedComponent('drikBala', UNRESOLVED.drikBala, 'Drik Bala is not the existing full Rashi Drishti engine.'),
    planetaryWarAdjustment: unresolvedComponent('planetaryWarAdjustment', UNRESOLVED.planetaryWarAdjustment, 'Planetary war is not silently included in Kala Bala.')
  });
  return freeze({ planet, input: freeze({ canonicalSiderealLongitudeDegrees: longitude }), components, totalShadbala: freeze({ availability: AVAILABILITY.UNAVAILABLE, rawVirupas: null, rupas: null, meetsMinimum: null, reason: 'Incomplete Shadbala components must not be totalled or classified.' }) });
}
function calculatePartialShadbala({ bodies, planets = SEVEN_CLASSICAL_BODIES } = {}) {
  if (!bodies || typeof bodies !== 'object' || Array.isArray(bodies)) throw new TypeError('bodies must be an object.');
  if (!Array.isArray(planets) || planets.length === 0 || new Set(planets).size !== planets.length || !planets.every((planet) => SEVEN_CLASSICAL_BODIES.includes(planet))) throw new RangeError('planets must be a non-empty unique selection of seven classical planets.');
  const byPlanet = Object.fromEntries(planets.map((planet) => [planet, partialPlanet(planet, bodies[planet]) ]));
  return freeze({ rulesetId: SHADBALA_CORE_RULESET_ID, availability: AVAILABILITY.UNRESOLVED, validationStatus: VALIDATION.NOT_VALIDATED,
    requestedPlanets: freeze([...planets]), byPlanet: freeze(byPlanet), totalShadbala: null,
    limitations: freeze(['This is a partial internal calculation result.', 'No missing component is substituted with zero.', 'No total, ratio, percentage, or strong/weak classification is produced.']),
    provenance: freeze({ astronomyCalculation: 'not-performed', calculationMode: 'partial-methodology-gated', unit: 'virupa', rupaConversion: 'rawVirupas / 60' }) });
}
function presentVirupas(rawVirupas, decimalPlaces = 2) {
  if (rawVirupas === null) return null;
  const rawRupas = virupasToRupas(rawVirupas);
  return freeze({ rawVirupas, rawRupas, displayVirupas: roundForPresentation(rawVirupas, decimalPlaces), displayRupas: roundForPresentation(rawRupas, decimalPlaces), decimalPlaces });
}
module.exports = { calculatePartialShadbala, presentVirupas, UNRESOLVED };
