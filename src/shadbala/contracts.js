'use strict';

const { AVAILABILITY, VALIDATION, SOURCE, SHADBALA_CORE_RULESET_ID } = require('./reference-data');

function freeze(value) { return Object.freeze(value); }
function limitation(id, message, dependencies = []) { return freeze({ id, message, dependencies: freeze([...dependencies]) }); }
function unavailableComponent(id, missingDependencies, message) {
  return freeze({ id, availability: AVAILABILITY.UNAVAILABLE, rawVirupas: null, source: SOURCE, rulesetId: SHADBALA_CORE_RULESET_ID,
    validationStatus: VALIDATION.NOT_VALIDATED, missingDependencies: freeze([...missingDependencies]), limitations: freeze([limitation(id, message, missingDependencies)]) });
}
function unresolvedComponent(id, decisions, message) {
  return freeze({ id, availability: AVAILABILITY.UNRESOLVED, rawVirupas: null, source: SOURCE, rulesetId: SHADBALA_CORE_RULESET_ID,
    validationStatus: VALIDATION.NOT_VALIDATED, missingDependencies: freeze([...decisions]), limitations: freeze([limitation(id, message, decisions)]) });
}
function calculatedComponent(id, rawVirupas, trace, rulesetId = SHADBALA_CORE_RULESET_ID) {
  return freeze({ id, availability: AVAILABILITY.CALCULATED, rawVirupas, source: SOURCE, rulesetId,
    validationStatus: VALIDATION.INTERNAL_ONLY, missingDependencies: freeze([]), limitations: freeze([]), trace: freeze({ ...trace }) });
}
module.exports = { freeze, limitation, unavailableComponent, unresolvedComponent, calculatedComponent };
