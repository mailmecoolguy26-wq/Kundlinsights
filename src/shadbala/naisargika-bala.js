'use strict';

const { NAISARGIKA_BALA_VIRUPAS, SEVEN_CLASSICAL_BODIES } = require('./reference-data');
const { calculatedComponent } = require('./contracts');

function calculateNaisargikaBala(planet) {
  if (!SEVEN_CLASSICAL_BODIES.includes(planet)) throw new RangeError(`Naisargika Bala is defined only for seven classical planets; received ${String(planet)}.`);
  return calculatedComponent('naisargikaBala', NAISARGIKA_BALA_VIRUPAS[planet], { planet, unit: 'virupa', formula: 'fixed-source-backed-constant' });
}
module.exports = { calculateNaisargikaBala };
