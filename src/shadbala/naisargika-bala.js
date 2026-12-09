'use strict';

const { NAISARGIKA_BALA_VIRUPAS, NAISARGIKA_BALA_VIRUPAS_V1, SEVEN_CLASSICAL_BODIES, SHADBALA_CORE_RULESET_ID, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID } = require('./reference-data');
const { calculatedComponent } = require('./contracts');

function calculateNaisargikaBala(planet, { rulesetId = SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID } = {}) {
  if (!SEVEN_CLASSICAL_BODIES.includes(planet)) throw new RangeError(`Naisargika Bala is defined only for seven classical planets; received ${String(planet)}.`);
  if (rulesetId !== SHADBALA_CORE_RULESET_ID && rulesetId !== SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID) throw new RangeError(`Unsupported Naisargika Bala ruleset: ${rulesetId}`);
  const rawVirupas = rulesetId === SHADBALA_CORE_RULESET_ID ? NAISARGIKA_BALA_VIRUPAS_V1[planet] : NAISARGIKA_BALA_VIRUPAS[planet];
  return calculatedComponent('naisargikaBala', rawVirupas, { planet, unit: 'virupa', formula: rulesetId === SHADBALA_CORE_RULESET_ID ? 'legacy-rounded-integer-constant' : '60 * multiplier / 7', multiplier: rulesetId === SHADBALA_CORE_RULESET_ID ? null : rawVirupas * 7 / 60, convention: rulesetId === SHADBALA_CORE_RULESET_ID ? 'legacy-v1' : 'BPHS-27.14-Santhanam-exact-fraction' }, rulesetId);
}
module.exports = { calculateNaisargikaBala };
