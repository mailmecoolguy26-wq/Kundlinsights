'use strict';
const { freeze } = require('./contracts');
function instant(value, name) { const date = new Date(value); if (typeof value !== 'string' || Number.isNaN(date.getTime())) throw new TypeError(`${name} must be an ISO UTC instant.`); return date; }
function unavailableTemporalEvidence(reason, missing) { return freeze({ availability: 'unavailable', reason, missing: freeze([...missing]), evidence: null }); }
function validateTemporalEvidence(input = {}) {
  const required = ['birthInstantUtc', 'previousSunriseUtc', 'previousSunsetUtc', 'nextSunriseUtc', 'nextSunsetUtc', 'apparentLocalSolarTimeMinutes', 'observer', 'timezoneProvenance', 'calendarProvenance', 'provenance'];
  const missing = required.filter((key) => input[key] === undefined || input[key] === null); if (missing.length) return unavailableTemporalEvidence('Required temporal evidence is absent.', missing);
  if (!input.provenance || typeof input.provenance !== 'object' || typeof input.provenance.provider !== 'string' || typeof input.provenance.solarEventConvention !== 'string') throw new TypeError('Temporal provenance must identify provider and solar-event convention.');
  if (!input.observer || !Number.isFinite(input.observer.latitude) || !Number.isFinite(input.observer.longitude) || input.observer.coordinateReference !== 'WGS84') throw new TypeError('Temporal evidence requires a WGS84 observer.');
  if (typeof input.timezoneProvenance !== 'string' || typeof input.calendarProvenance !== 'string') throw new TypeError('Temporal evidence requires timezone and calendar provenance.');
  const values = Object.fromEntries(['birthInstantUtc','previousSunriseUtc','previousSunsetUtc','nextSunriseUtc','nextSunsetUtc'].map((key) => [key, instant(input[key], key).toISOString()]));
  if (!Number.isFinite(input.apparentLocalSolarTimeMinutes) || input.apparentLocalSolarTimeMinutes < 0 || input.apparentLocalSolarTimeMinutes >= 1440) throw new RangeError('apparentLocalSolarTimeMinutes must be in [0, 1440).');
  if (!(Date.parse(values.previousSunriseUtc) < Date.parse(values.previousSunsetUtc) && Date.parse(values.previousSunsetUtc) < Date.parse(values.nextSunriseUtc) && Date.parse(values.nextSunriseUtc) < Date.parse(values.nextSunsetUtc))) return unavailableTemporalEvidence('Solar-event boundaries are not chronologically usable.', ['chronological-solar-boundaries']);
  return freeze({ availability: 'calculated', reason: null, missing: freeze([]), evidence: freeze({ ...values, apparentLocalSolarTimeMinutes: input.apparentLocalSolarTimeMinutes, observer: freeze({ ...input.observer }), timezoneProvenance: input.timezoneProvenance, calendarProvenance: input.calendarProvenance, provenance: freeze({ ...input.provenance }) }) });
}
module.exports = { validateTemporalEvidence, unavailableTemporalEvidence };
