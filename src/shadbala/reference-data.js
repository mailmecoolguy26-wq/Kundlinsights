'use strict';

const { SEVEN_CLASSICAL_BODIES, SEVEN_GRAHA_DIGNITIES } = require('../dignity/reference-data');

const SHADBALA_CORE_RULESET_ID = 'bphs-shadbala-core-v1';
const AVAILABILITY = Object.freeze({ CALCULATED: 'calculated', UNAVAILABLE: 'unavailable', UNRESOLVED: 'unresolvedMethodology' });
const VALIDATION = Object.freeze({ INTERNAL_ONLY: 'internalMathematicalOnly', NOT_VALIDATED: 'notIndependentlyValidated' });
const SOURCE = Object.freeze({
  work: 'Brihat Parashara Hora Shastra', edition: 'R. Santhanam translation, vol. 1, Ranjan Publications',
  chapter: '27, Evaluation of Strengths', url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-27/'
});

const NAISARGIKA_BALA_VIRUPAS = Object.freeze({ Sun: 60, Moon: 51, Mars: 17, Mercury: 26, Jupiter: 34, Venus: 43, Saturn: 9 });

function absoluteLongitude(definition, point) { return ((definition[`${point}RashiIndex`] - 1) * 30) + definition[`${point}PointDegreesWithinRashi`]; }
const DEBILITATION_LONGITUDES = Object.freeze(Object.fromEntries(SEVEN_CLASSICAL_BODIES.map((planet) => [planet, absoluteLongitude(SEVEN_GRAHA_DIGNITIES[planet], 'debilitation')])));

module.exports = { SHADBALA_CORE_RULESET_ID, AVAILABILITY, VALIDATION, SOURCE, SEVEN_CLASSICAL_BODIES, NAISARGIKA_BALA_VIRUPAS, DEBILITATION_LONGITUDES };
