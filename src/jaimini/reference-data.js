'use strict';

const { SIGN_CLASSIFICATIONS } = require('../varga/reference-data');

const ENGINE_ID = 'jaimini';
const ENGINE_VERSION = 'jaimini-core-v1';
const CHARA_KARAKA_COMPARISON_TOLERANCE_ARCSECONDS = 1e-9;
const CHARA_KARAKA_COMPARISON_TOLERANCE_DEGREES = CHARA_KARAKA_COMPARISON_TOLERANCE_ARCSECONDS / 3600;
const SEVEN_BODIES = Object.freeze(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn']);
const EIGHT_BODIES = Object.freeze([...SEVEN_BODIES, 'Rahu']);
const SEVEN_ROLES = Object.freeze(['AK', 'AmK', 'BK', 'MK', 'PiK', 'GK', 'DK']);
const EIGHT_ROLES = Object.freeze(['AK', 'AmK', 'BK', 'MK', 'PiK', 'PuK', 'GK', 'DK']);

const CHARA_KARAKA_RULESETS = Object.freeze({
  'jaimini-chara-karaka-7-v1': Object.freeze({ id: 'jaimini-chara-karaka-7-v1', bodies: SEVEN_BODIES, roles: SEVEN_ROLES, rahuTreatment: 'excluded', source: 'Jaimini Upadesha Sutras 1.1.10–19; BPHS chapter 32' }),
  'jaimini-chara-karaka-8-rahu-reversed-v1': Object.freeze({ id: 'jaimini-chara-karaka-8-rahu-reversed-v1', bodies: EIGHT_BODIES, roles: EIGHT_ROLES, rahuTreatment: 'reverse-within-rashi', source: 'Jaimini Upadesha Sutras 1.1.10–19; BPHS chapter 32' })
});

function resolveCharaKarakaRuleset(rulesetId) {
  if (typeof rulesetId !== 'string' || !CHARA_KARAKA_RULESETS[rulesetId]) throw new RangeError('A supported explicit Chara Karaka rulesetId is required; no public default is selected.');
  return CHARA_KARAKA_RULESETS[rulesetId];
}

module.exports = { ENGINE_ID, ENGINE_VERSION, SIGN_CLASSIFICATIONS, CHARA_KARAKA_COMPARISON_TOLERANCE_ARCSECONDS, CHARA_KARAKA_COMPARISON_TOLERANCE_DEGREES, SEVEN_BODIES, EIGHT_BODIES, SEVEN_ROLES, EIGHT_ROLES, CHARA_KARAKA_RULESETS, resolveCharaKarakaRuleset };
