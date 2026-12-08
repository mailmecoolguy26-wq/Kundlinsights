'use strict';

const { classifySiderealLongitude } = require('../jyotish/classify-sidereal-longitude');
const { RASHI_DEFINITIONS } = require('../jyotish/reference-data');
const { ENGINE_ID, ENGINE_VERSION, SIGN_CLASSIFICATIONS } = require('./reference-data');

function modality(index) { return Object.entries(SIGN_CLASSIFICATIONS).find(([name, values]) => ['movable', 'fixed', 'dual'].includes(name) && values.includes(index))[0]; }
function targetsFor(index) {
  const kind = modality(index);
  if (kind === 'dual') return SIGN_CLASSIFICATIONS.dual.filter((candidate) => candidate !== index);
  const candidates = kind === 'movable' ? SIGN_CLASSIFICATIONS.fixed : SIGN_CLASSIFICATIONS.movable;
  const excluded = kind === 'movable' ? (index % 12) + 1 : ((index + 10) % 12) + 1;
  return candidates.filter((candidate) => candidate !== excluded);
}
function bodyPlacement(body, input) {
  const canonical = input && input.canonicalSiderealLongitudeDegrees;
  const sidereal = input && input.siderealLongitudeDegrees;
  if (canonical !== undefined && sidereal !== undefined && canonical !== sidereal) throw new RangeError(`Body ${body} supplies contradictory canonical sidereal longitudes.`);
  const longitude = canonical === undefined ? sidereal : canonical;
  if (typeof longitude !== 'number' || !Number.isFinite(longitude)) throw new TypeError(`Body ${body} must provide a finite canonicalSiderealLongitudeDegrees.`);
  const c = classifySiderealLongitude(longitude);
  return Object.freeze({ body, canonicalSiderealLongitudeDegrees: longitude, normalizedCanonicalSiderealLongitudeDegrees: c.normalizedLongitudeDegrees, rashi: Object.freeze({ ...c.rashi }) });
}
function calculateJaiminiRashiDrishti({ bodies, coordinateProvenance = null } = {}) {
  if (!bodies || typeof bodies !== 'object' || Array.isArray(bodies)) throw new TypeError('bodies must be an object keyed by body name.');
  const placements = Object.freeze(Object.entries(bodies).map(([body, input]) => bodyPlacement(body, input)));
  const relationships = Object.freeze(RASHI_DEFINITIONS.map((source) => {
    const sourceModality = modality(source.rashiIndex);
    const targets = targetsFor(source.rashiIndex);
    return Object.freeze({ sourceRashi: Object.freeze({ ...source }), sourceModality, targetRashis: Object.freeze(targets.map((targetIndex) => { const target = RASHI_DEFINITIONS[targetIndex - 1]; return Object.freeze({ rashi: Object.freeze({ ...target }), bodies: Object.freeze(placements.filter((body) => body.rashi.rashiIndex === targetIndex)) }); })) });
  }));
  return Object.freeze({ engineId: ENGINE_ID, engineVersion: ENGINE_VERSION, calculationStatus: 'complete', rulesetId: 'jaimini-rashi-drishti-v1', relationships, bodyPlacements: placements, limitations: Object.freeze(['Sign aspects only: no Parashari Graha Drishti, degree orb, fractional aspect strength, or interpretation.']), provenance: Object.freeze({ coordinateAuthority: 'canonical-sidereal', coordinateProvenance, source: 'Jaimini Upadesha Sutras 1.1.2–4; BPHS chapter 8', adjacencyPolicy: 'movable excludes following fixed sign; fixed excludes preceding movable sign' }) });
}
module.exports = { calculateJaiminiRashiDrishti, targetsFor };
