'use strict';

const VIRUPAS_PER_RUPA = 60;

function finite(value, name) { if (typeof value !== 'number' || !Number.isFinite(value)) throw new TypeError(`${name} must be a finite number.`); }
function virupasToRupas(virupas) { finite(virupas, 'virupas'); return virupas / VIRUPAS_PER_RUPA; }
function rupasToVirupas(rupas) { finite(rupas, 'rupas'); return rupas * VIRUPAS_PER_RUPA; }
function roundForPresentation(value, decimalPlaces = 2) {
  finite(value, 'value');
  if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0 || decimalPlaces > 12) throw new RangeError('decimalPlaces must be an integer in [0, 12].');
  const factor = 10 ** decimalPlaces;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

module.exports = { VIRUPAS_PER_RUPA, virupasToRupas, rupasToVirupas, roundForPresentation };
