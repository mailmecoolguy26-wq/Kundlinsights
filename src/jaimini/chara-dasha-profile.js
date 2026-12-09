'use strict';

const { SIGN_CLASSIFICATIONS } = require('./reference-data');
const SAVYA = Object.freeze([1, 2, 3, 7, 8, 9]);
const STANDARD_LORDS = Object.freeze({ 1: ['Mars'], 2: ['Venus'], 3: ['Mercury'], 4: ['Moon'], 5: ['Sun'], 6: ['Mercury'], 7: ['Venus'], 8: ['Mars', 'Ketu'], 9: ['Jupiter'], 10: ['Saturn'], 11: ['Saturn', 'Rahu'], 12: ['Jupiter'] });
const DASHA_YEAR_CONVENTIONS = Object.freeze({ 'civil-365.25-day-v1': Object.freeze({ id: 'civil-365.25-day-v1', milliseconds: '31557600000' }), 'civil-365.2425-day-v1': Object.freeze({ id: 'civil-365.2425-day-v1', milliseconds: '31556952000' }), 'savana-360-day-v1': Object.freeze({ id: 'savana-360-day-v1', milliseconds: '31104000000' }) });
const CHARA_DASHA_PROFILES = Object.freeze({
  'jaimini-chara-dasha-lagna-ninth-savya-v1': Object.freeze({ id: 'jaimini-chara-dasha-lagna-ninth-savya-v1', start: 'lagna-rashi-at-birth', sequenceDirection: 'ninth-from-lagna-savya-apasavya', durationDirection: 'per-dasha-rashi-savya-apasavya', sameSignYears: 12, durationAdjustment: 'none', coLordPolicy: 'scorpio-aquarius-occupancy-modality-duration-v1', subperiodPolicy: 'twelve-equal-from-parent-in-md-direction-v1', dashaYear: DASHA_YEAR_CONVENTIONS['civil-365.25-day-v1'], boundaryPolicy: '[start, end)', source: 'Jaimini Sutras/BPHS sign-dasha count; conventions matrix documents conflicts.' }),
  'jaimini-chara-dasha-lagna-ninth-savya-rao-ad-candidate-v1': Object.freeze({ id: 'jaimini-chara-dasha-lagna-ninth-savya-rao-ad-candidate-v1', start: 'lagna-rashi-at-birth', sequenceDirection: 'ninth-from-lagna-savya-apasavya', durationDirection: 'per-dasha-rashi-savya-apasavya', sameSignYears: 12, durationAdjustment: 'none', coLordPolicy: 'scorpio-aquarius-occupancy-modality-duration-v1', subperiodPolicy: 'twelve-equal-next-sign-ninth-from-parent-v1', dashaYear: DASHA_YEAR_CONVENTIONS['civil-365.25-day-v1'], boundaryPolicy: '[start, end)', source: 'Asterwise documents this as K.N. Rao; candidate only because full lineage/profile parity is not independently validated.' })
});
function resolveCharaDashaProfile(profileId) { if (typeof profileId !== 'string' || !CHARA_DASHA_PROFILES[profileId]) throw new RangeError('A supported explicit Chara Dasha profileId is required; no public default is selected.'); return CHARA_DASHA_PROFILES[profileId]; }
function isSavya(rashiIndex) { return SAVYA.includes(rashiIndex); }
function modality(rashiIndex) { return SIGN_CLASSIFICATIONS.dual.includes(rashiIndex) ? 'dual' : SIGN_CLASSIFICATIONS.fixed.includes(rashiIndex) ? 'fixed' : 'movable'; }
module.exports = { SAVYA, STANDARD_LORDS, DASHA_YEAR_CONVENTIONS, CHARA_DASHA_PROFILES, resolveCharaDashaProfile, isSavya, modality };
