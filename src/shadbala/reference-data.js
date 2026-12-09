'use strict';

const { SEVEN_CLASSICAL_BODIES, SEVEN_GRAHA_DIGNITIES } = require('../dignity/reference-data');

const SHADBALA_CORE_RULESET_ID = 'bphs-shadbala-core-v1';
const SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID = 'bphs-santhanam-engineering-v2';
const AVAILABILITY = Object.freeze({ CALCULATED: 'calculated', UNAVAILABLE: 'unavailable', UNRESOLVED: 'unresolvedMethodology' });
const VALIDATION = Object.freeze({ INTERNAL_ONLY: 'internalMathematicalOnly', NOT_VALIDATED: 'notIndependentlyValidated' });
const SOURCE = Object.freeze({
  work: 'Brihat Parashara Hora Shastra', edition: 'R. Santhanam translation, vol. 1, Ranjan Publications',
  chapter: '27, Evaluation of Strengths', url: 'https://enjoylearningsanskrit.com/scriptures/parashara/chapter-27/'
});

const NAISARGIKA_BALA_VIRUPAS_V1 = Object.freeze({ Sun: 60, Moon: 51, Mars: 17, Mercury: 26, Jupiter: 34, Venus: 43, Saturn: 9 });
const NAISARGIKA_MULTIPLIERS = Object.freeze({ Saturn: 1, Mars: 2, Mercury: 3, Jupiter: 4, Venus: 5, Moon: 6, Sun: 7 });
const NAISARGIKA_BALA_VIRUPAS = Object.freeze(Object.fromEntries(Object.entries(NAISARGIKA_MULTIPLIERS).map(([planet, multiplier]) => [planet, 60 * multiplier / 7])));
const OJAYUGMA_PARITY = Object.freeze({ Sun: 'odd', Moon: 'even', Mars: 'odd', Mercury: 'odd', Jupiter: 'odd', Venus: 'even', Saturn: 'odd' });
const DREKKANA_ORDINAL = Object.freeze({ Sun: 1, Mars: 1, Jupiter: 1, Mercury: 2, Saturn: 2, Moon: 3, Venus: 3 });
const KENDRADI_VIRUPAS = Object.freeze({ 1: 60, 2: 30, 3: 15, 4: 60, 5: 30, 6: 15, 7: 60, 8: 30, 9: 15, 10: 60, 11: 30, 12: 15 });
const SAPTAVARGAJA_SCORES = Object.freeze({ moolatrikona: 45, own: 30, greatFriend: 20, friend: 15, neutral: 10, enemy: 4, greatEnemy: 2 });

function absoluteLongitude(definition, point) { return ((definition[`${point}RashiIndex`] - 1) * 30) + definition[`${point}PointDegreesWithinRashi`]; }
const DEBILITATION_LONGITUDES = Object.freeze(Object.fromEntries(SEVEN_CLASSICAL_BODIES.map((planet) => [planet, absoluteLongitude(SEVEN_GRAHA_DIGNITIES[planet], 'debilitation')])));

module.exports = { SHADBALA_CORE_RULESET_ID, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID, AVAILABILITY, VALIDATION, SOURCE, SEVEN_CLASSICAL_BODIES, NAISARGIKA_BALA_VIRUPAS, NAISARGIKA_BALA_VIRUPAS_V1, NAISARGIKA_MULTIPLIERS, OJAYUGMA_PARITY, DREKKANA_ORDINAL, KENDRADI_VIRUPAS, SAPTAVARGAJA_SCORES, DEBILITATION_LONGITUDES };
