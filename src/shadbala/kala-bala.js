'use strict';
const { SEVEN_CLASSICAL_BODIES, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID } = require('./reference-data'); const { calculatedComponent, unavailableComponent } = require('./contracts'); const { validateTemporalEvidence } = require('./temporal-evidence');
const DAY = Object.freeze(['Mercury','Sun','Saturn']); const NIGHT = Object.freeze(['Moon','Venus','Mars']);
function calculateTribhagaBala(planet, temporalInput) {
  if (!SEVEN_CLASSICAL_BODIES.includes(planet)) throw new RangeError('Tribhaga Bala is defined only for seven classical planets.'); const checked = validateTemporalEvidence(temporalInput); if (checked.availability !== 'calculated') return unavailableComponent('tribhagaBala', checked.missing, checked.reason);
  if (planet === 'Jupiter') return calculatedComponent('tribhagaBala', 60, { planet, convention: 'BPHS-27.12-Jupiter-independent-full-strength', temporalProvenance: checked.evidence.provenance }, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID);
  const birth = Date.parse(checked.evidence.birthInstantUtc); const rise = Date.parse(checked.evidence.previousSunriseUtc); const set = Date.parse(checked.evidence.previousSunsetUtc); const nextRise = Date.parse(checked.evidence.nextSunriseUtc); const day = birth >= rise && birth < set; const start = day ? rise : set; const end = day ? set : nextRise;
  if (!(start <= birth && birth < end)) return unavailableComponent('tribhagaBala', ['solar-boundaries-containing-birth-instant'], 'Supplied solar boundaries do not contain the birth instant.'); const third = Math.min(2, Math.floor((birth - start) / ((end - start) / 3))); const assigned = (day ? DAY : NIGHT)[third];
  return calculatedComponent('tribhagaBala', planet === assigned ? 60 : 0, { planet, dayNight: day ? 'day' : 'night', third: third + 1, assignedPlanet: assigned, temporalProvenance: checked.evidence.provenance, convention: 'BPHS-27.12-Santhanam-engineering-sequential-third-allocation' }, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID);
}
function calculateNatonnataBala() { return unavailableComponent('natonnataBala', ['approved-apparent-solar-time-scaling-formula'], 'Mercury 60 is source-recorded, but non-Mercury Natonnata scaling remains unapproved.'); }
module.exports = { calculateTribhagaBala, calculateNatonnataBala, DAY, NIGHT };
