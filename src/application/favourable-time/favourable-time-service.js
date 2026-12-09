'use strict';

const { CareerQuestionType } = require('../career-answers');
const { PropertyIntent } = require('../property/property-answer-service');
const { VehicleIntent } = require('../vehicle/vehicle-answer-service');
const { WealthIntent } = require('../wealth/wealth-answer-service');
const { RelationshipIntent } = require('../relationships/relationship-answer-service');
const { FamilyExpansionIntent } = require('../family-expansion/family-expansion-answer-service');

const CONTRACT_VERSION = 'favourable-time-v1';
const DOMAINS = Object.freeze(['CAREER', 'MARRIAGE', 'WEALTH', 'PROPERTY', 'VEHICLE', 'FAMILY_EXPANSION']);
const ROUTES = Object.freeze({ CAREER: '/career', MARRIAGE: '/relationships', WEALTH: '/wealth', PROPERTY: '/property', VEHICLE: '/vehicle', FAMILY_EXPANSION: '/relationships' });
const freeze = (value) => { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(freeze); } return value; };
const text = (value) => typeof value === 'string' && value.trim() ? value.trim() : null;
const list = (value) => freeze((Array.isArray(value) ? value : []).filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim()));
function requiredId(value) { if (!text(value)) { const error = new Error('INVALID_BIRTH_PROFILE_ID'); error.code = error.message; throw error; } return value.trim(); }
function windowOf(value, classification, now) { if (!value || typeof value !== 'object') return null; const start = text(value.start), end = text(value.end), from = Date.parse(start), to = Date.parse(end); if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return null; return freeze({ start, end, status: from <= now && now < to ? 'ACTIVE' : from > now ? 'UPCOMING' : 'PAST', originalClassification: text(classification) }); }
function item(domain, result, now) {
  if (result && result.answerability === 'PREMIUM_REQUIRED') return freeze({ domain, originalClassification: text(result.state || result.classification), displayCategory: 'PREMIUM_REQUIRED', currentPhase: null, window: null, explanation: null, limitations: freeze([]), availability: 'PREMIUM_REQUIRED', action: freeze({ type: 'OPEN_PROFILE_PREMIUM', route: `/premium?returnTo=${encodeURIComponent(ROUTES[domain])}` }) });
  if (!result || typeof result !== 'object') throw new Error('INVALID_DOMAIN_RESULT');
  let classification = text(result.state || result.classification || result.answer && result.answer.window && result.answer.window.classification);
  const currentPhase = text(result.currentPhase || result.answer && result.answer.currentPhase);
  let candidate = result.strongerWindow || result.answer && result.answer.window || null;
  const explanation = text(result.summary || result.answer && (result.answer.summary || result.answer.headline));
  const limitations = list([...(result.limitations || []), ...(result.answer && result.answer.limitation ? [result.answer.limitation] : [])]);
  let displayCategory = 'UNAVAILABLE';
  if (domain === 'MARRIAGE') { const v2 = text(candidate && candidate.marriageV2Classification || result.marriageOutlook && result.marriageOutlook.marriageV2Classification); classification = v2 || classification; if (v2 === 'BACKGROUND_ACTIVATION') { candidate = null; displayCategory = 'CONTEXTUAL'; } else if (v2 === 'INSUFFICIENT') { candidate = null; } else if (v2 === 'SUPPORTIVE_WITH_CONDITIONS') displayCategory = 'CONDITIONAL'; else if (v2 === 'SUPPORTIVE') displayCategory = 'SUPPORTIVE'; }
  const window = windowOf(candidate, classification, now);
  if (displayCategory === 'UNAVAILABLE' && window) { const normalized = String(classification || '').toUpperCase(); displayCategory = /CONDITION|MIXED|CAUT/.test(normalized) ? 'CONDITIONAL' : 'SUPPORTIVE'; }
  if (!window && displayCategory === 'UNAVAILABLE' && classification && !/INSUFFICIENT|NOT_SUPPORTED|WEAK/i.test(classification)) displayCategory = 'CONTEXTUAL';
  return freeze({ domain, originalClassification: classification, displayCategory, currentPhase, window, explanation, limitations, availability: 'AVAILABLE', action: freeze({ type: 'OPEN_DOMAIN_HUB', route: ROUTES[domain] }) });
}

class FavourableTimeService {
  constructor({ birthProfileService, careerAnswerService, relationshipAnswerService, wealthAnswerService, propertyAnswerService, vehicleAnswerService, familyExpansionAnswerService, clock = () => new Date().toISOString() } = {}) {
    if (!birthProfileService || typeof birthProfileService.get !== 'function') throw new TypeError('INVALID_BIRTH_PROFILE_SERVICE');
    for (const service of [careerAnswerService, relationshipAnswerService, wealthAnswerService, propertyAnswerService, vehicleAnswerService, familyExpansionAnswerService]) if (!service || typeof service.answer !== 'function') throw new TypeError('INVALID_FAVOURABLE_TIME_DOMAIN_SERVICE');
    Object.assign(this, { profiles: birthProfileService, career: careerAnswerService, marriage: relationshipAnswerService, wealth: wealthAnswerService, property: propertyAnswerService, vehicle: vehicleAnswerService, family: familyExpansionAnswerService, clock }); Object.freeze(this);
  }
  async get({ principal, birthProfileId } = {}) {
    const profileId = requiredId(birthProfileId), profile = await this.profiles.get({ principal, birthProfileId: profileId });
    if (!profile || profile.status !== 'active') { const error = new Error('NOT_FOUND_OR_FORBIDDEN'); error.code = error.message; throw error; }
    const calls = [
      () => this.career.answer({ principal, birthProfileId: profileId, body: { questionType: CareerQuestionType.CAREER_ACTIVITY_TIMING } }),
      () => this.marriage.answer({ principal, birthProfileId: profileId, intent: RelationshipIntent.RELATIONSHIP_STRONGER_WINDOW }),
      () => this.wealth.answer({ principal, birthProfileId: profileId, intent: WealthIntent.WEALTH_STRONGER_WINDOW }),
      () => this.property.answer({ principal, birthProfileId: profileId, intent: PropertyIntent.PROPERTY_STRONGER_WINDOW }),
      () => this.vehicle.answer({ principal, birthProfileId: profileId, intent: VehicleIntent.VEHICLE_STRONGER_WINDOW }),
      () => this.family.answer({ principal, birthProfileId: profileId, intent: FamilyExpansionIntent.FAMILY_EXPANSION_STRONGER_WINDOW }),
    ];
    const settled = await Promise.allSettled(calls.map((call) => call())), generatedAt = new Date(this.clock()).toISOString(), now = Date.parse(generatedAt);
    const domains = settled.map((result, index) => result.status === 'fulfilled' ? item(DOMAINS[index], result.value, now) : freeze({ domain: DOMAINS[index], originalClassification: null, displayCategory: 'UNAVAILABLE', currentPhase: null, window: null, explanation: null, limitations: freeze([]), availability: 'TEMPORARILY_UNAVAILABLE', action: freeze({ type: 'OPEN_DOMAIN_HUB', route: ROUTES[DOMAINS[index]] }) }));
    return freeze({ contractVersion: CONTRACT_VERSION, generatedAt, partial: settled.some((result) => result.status === 'rejected'), domains: freeze(domains), limitations: freeze(['DOMAIN_CLASSIFICATIONS_NOT_COMPARABLE', 'NO_CROSS_DOMAIN_STRENGTH_RANKING', 'NO_NEW_TIMING_CALCULATION']) });
  }
}
module.exports = { FavourableTimeService, CONTRACT_VERSION, DOMAINS, item };
