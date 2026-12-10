'use strict';
const { normalizeSiderealLongitude } = require('../jyotish/classify-sidereal-longitude');
const { validateAngles } = require('./dig-bala');
const { freeze } = require('./contracts');

function unavailable(reason, missing = []) { return freeze({ availability: 'unavailable', reason, missing: freeze([...missing]), angles: null }); }
function calculateSwissNativeDigAngles({ nativeAdapter, jdUt, observer, calculationStatus } = {}) {
  if (!nativeAdapter || !nativeAdapter.binding || typeof nativeAdapter.binding.houses_ex2 !== 'function') return unavailable('Swiss houses_ex2 binding is unavailable.', ['houses_ex2']);
  if (!Number.isFinite(jdUt)) throw new TypeError('jdUt must be finite.');
  if (!observer || !Number.isFinite(observer.latitude) || !Number.isFinite(observer.longitude) || observer.coordinateReference !== 'WGS84') throw new TypeError('A WGS84 observer is required.');
  const binding = nativeAdapter.binding; const flags = binding.constants.SEFLG_SIDEREAL; const result = binding.houses_ex2(jdUt, flags, observer.latitude, observer.longitude, 'W');
  const points = result && result.data && result.data.points;
  if (!result || result.flag !== binding.constants.OK || result.error || !Array.isArray(points)) return unavailable('Swiss houses_ex2 did not return usable native angles.', ['ascendantDegrees', 'midheavenDegrees']);
  if (!Number.isFinite(points[0]) || !Number.isFinite(points[1])) return unavailable('Swiss houses_ex2 does not expose both Ascendant and Midheaven in this binding result.', ['ascendantDegrees', 'midheavenDegrees']);
  const ascendantDegrees = normalizeSiderealLongitude(points[0]); const midheavenDegrees = normalizeSiderealLongitude(points[1]);
  const angles = { ascendantDegrees, descendantDegrees: normalizeSiderealLongitude(ascendantDegrees + 180), midheavenDegrees, imumCoeliDegrees: normalizeSiderealLongitude(midheavenDegrees + 180), coordinateProvenance: { provider: 'Swiss Ephemeris', api: 'houses_ex2', coordinateSystem: 'native-sidereal-ecliptic-lahiri', siderealMode: 'SE_SIDM_LAHIRI', flags, jdUt, observer: { latitude: observer.latitude, longitude: observer.longitude, coordinateReference: observer.coordinateReference }, calculationStatus: calculationStatus || 'UNKNOWN' } };
  validateAngles(angles);
  return freeze({ availability: 'calculated', reason: null, missing: freeze([]), angles: freeze(angles) });
}
module.exports = { calculateSwissNativeDigAngles };
