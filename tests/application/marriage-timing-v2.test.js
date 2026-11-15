'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildMarriagePromise,
  classifyMarriageDashaLevel,
  classifyMarriageDashaConvergence,
  classifyMarriagePdRefinement,
  classifyMarriageD9Confirmation,
  classifyMarriageTransitConfirmation,
  buildMarriageAgreement,
  buildMarriageTimingV2,
} = require('../../src/application/relationships');

function d1({ lord = 'venus', occupants = ['jupiter'], support = ['moon'], context = ['mars'] } = {}) {
  const factors = [
    ...(occupants || []).map((planet) => ({ planet, primary: true, supporting: false, context: false })),
    ...(support || []).map((planet) => ({ planet, primary: false, supporting: true, context: false })),
    ...(context || []).map((planet) => ({ planet, primary: false, supporting: false, context: true })),
  ];
  return { seventhHouse: { lord, occupants: occupants || [] }, factors, constructiveSignals: [...(occupants || []), ...(support || [])] };
}
const reinforcingD9 = { available: true, confirmation: 'Reinforcing' };
const majorTransit = { jupiter: true, saturn: false, venus: false, caution: 0, rows: [] };

function result(overrides = {}) {
  return buildMarriageTimingV2({ d1Evidence: d1(), md: 'venus', ad: 'moon', pd: 'jupiter', d9Evidence: reinforcingD9, transitEvidence: majorTransit, ...overrides });
}

test('D1 promise requires H7 lord plus an additional structural H7 signal', () => {
  assert.equal(buildMarriagePromise(d1({ occupants: [], support: [] })).state, 'LIMITED');
  assert.equal(buildMarriagePromise(d1()).state, 'MODERATE');
});

test('Venus and Jupiter support without structural H7 evidence cannot create MODERATE promise', () => {
  const evidence = { seventhHouse: { lord: null, occupants: [] }, factors: [{ planet: 'venus', supporting: true }, { planet: 'jupiter', supporting: true }] };
  assert.equal(buildMarriagePromise(evidence).state, 'INSUFFICIENT');
});

test('MD/AD convergence follows the approved deterministic matrix', () => {
  const level = (relationship) => ({ relationship });
  const strong = classifyMarriageDashaConvergence(level('DIRECTLY_ALIGNED'), level('DIRECTLY_ALIGNED'));
  assert.deepEqual(strong, { state: 'STRONG_CONVERGENCE', eligible: true, publishable: true });
  assert.equal(classifyMarriageDashaConvergence(level('DIRECTLY_ALIGNED'), level('CONNECTED')).state, 'STRONG_CONVERGENCE');
  assert.equal(classifyMarriageDashaConvergence(level('CONNECTED'), level('DIRECTLY_ALIGNED')).state, 'STRONG_CONVERGENCE');
  const partial = classifyMarriageDashaConvergence(level('CONNECTED'), level('CONNECTED'));
  assert.deepEqual(partial, { state: 'PARTIAL_CONVERGENCE', eligible: true, publishable: true });
  assert.equal(classifyMarriageDashaConvergence(level('DIRECTLY_ALIGNED'), level('UNRELATED')).state, 'PARTIAL_CONVERGENCE');
  const weak = classifyMarriageDashaConvergence(level('CONNECTED'), level('UNRELATED'));
  assert.equal(weak.state, 'WEAK_CONVERGENCE'); assert.equal(weak.eligible, false); assert.equal(weak.publishable, false);
  const none = classifyMarriageDashaConvergence(level('UNRELATED'), level('UNRELATED'));
  assert.deepEqual(none, { state: 'NONE', eligible: false, publishable: false });
  const unavailable = classifyMarriageDashaConvergence(level('UNAVAILABLE'), level('DIRECTLY_ALIGNED'));
  assert.equal(unavailable.state, 'UNAVAILABLE'); assert.equal(unavailable.eligible, false); assert.equal(unavailable.publishable, false);
});

test('Dasha levels use only existing direct and connected relationship evidence', () => {
  assert.equal(classifyMarriageDashaLevel({ level: 'MD', lord: 'venus', d1Evidence: d1() }).relationship, 'DIRECTLY_ALIGNED');
  assert.equal(classifyMarriageDashaLevel({ level: 'AD', lord: 'moon', d1Evidence: d1() }).relationship, 'CONNECTED');
  const supportingOnly = d1({ support: ['moon'] });
  supportingOnly.constructiveSignals = supportingOnly.constructiveSignals.filter((planet) => planet !== 'moon');
  const unrelated = classifyMarriageDashaLevel({ level: 'AD', lord: 'moon', d1Evidence: supportingOnly });
  assert.equal(unrelated.relationship, 'UNRELATED');
  assert.deepEqual(unrelated.evidence, []);
  assert.equal(classifyMarriageDashaLevel({ level: 'AD', lord: 'saturn', d1Evidence: d1() }).relationship, 'UNRELATED');
  assert.equal(classifyMarriageDashaLevel({ level: 'AD', lord: null, d1Evidence: d1() }).relationship, 'UNAVAILABLE');
});

test('PD remains refinement-only and cannot rescue weak or ineligible parents', () => {
  assert.equal(classifyMarriagePdRefinement({ lord: 'jupiter', d1Evidence: d1() }).state, 'PRIMARY_REFINEMENT');
  assert.equal(classifyMarriagePdRefinement({ lord: 'moon', d1Evidence: d1() }).state, 'CONFIRMING_REFINEMENT');
  assert.equal(classifyMarriagePdRefinement({ lord: 'mars', d1Evidence: d1() }).state, 'CAUTION');
  assert.equal(classifyMarriagePdRefinement({ lord: 'saturn', d1Evidence: d1() }).state, 'NOT_RELEVANT');
  assert.equal(classifyMarriagePdRefinement({ lord: null, d1Evidence: d1() }).state, 'UNAVAILABLE');
  assert.equal(result({ md: 'moon', ad: 'saturn', pd: 'jupiter' }).classification, 'BACKGROUND_ACTIVATION');
  assert.equal(result({ md: 'saturn', ad: 'sun', pd: 'jupiter' }).classification, 'INSUFFICIENT');
});

test('D9 is confirmation-only and cannot rescue an insufficient D1 promise', () => {
  assert.equal(classifyMarriageD9Confirmation(reinforcingD9).state, 'CONFIRMS');
  assert.equal(classifyMarriageD9Confirmation({ available: true, confirmation: 'Neutral' }).state, 'NEUTRAL');
  assert.equal(classifyMarriageD9Confirmation({ available: true, confirmation: 'Conflicting' }).state, 'CONFLICTS');
  assert.equal(classifyMarriageD9Confirmation({ available: false }).state, 'UNAVAILABLE');
  const insufficient = d1({ lord: null, occupants: [], support: ['venus', 'jupiter'] });
  assert.equal(result({ d1Evidence: insufficient }).classification, 'INSUFFICIENT');
});

test('Jupiter and Saturn confirm eligible timing while Venus remains secondary only', () => {
  assert.equal(result({ transitEvidence: { jupiter: true, saturn: false, venus: false, rows: [] } }).classification, 'SUPPORTIVE');
  assert.equal(result({ transitEvidence: { jupiter: false, saturn: true, venus: false, rows: [] } }).classification, 'SUPPORTIVE');
  const venus = result({ transitEvidence: { jupiter: false, saturn: false, venus: true, rows: [] } });
  assert.equal(venus.transit.majorRegime, 'NONE'); assert.equal(venus.classification, 'BACKGROUND_ACTIVATION'); assert.equal(venus.customerFacing, false);
});

test('Mars and nodes provide caution/context but never eligibility', () => {
  const transit = classifyMarriageTransitConfirmation({ jupiter: false, saturn: false, venus: false, rows: [{ planet: 'Mars', kind: 'CONTEXT', caution: true }, { planet: 'Rahu', kind: 'CONTEXT' }, { planet: 'Ketu', caution: true }] });
  assert.equal(transit.majorRegime, 'NONE'); assert.equal(transit.caution.length, 3);
  assert.equal(result({ md: 'saturn', ad: 'sun', transitEvidence: { jupiter: false, saturn: false, rows: [{ planet: 'Mars', kind: 'CONTEXT' }] } }).classification, 'INSUFFICIENT');
});

test('D9 conflicts blocks supportive publication and caution produces conditional support', () => {
  const conflicts = result({ d9Evidence: { available: true, confirmation: 'Conflicting' } });
  assert.equal(conflicts.classification, 'BACKGROUND_ACTIVATION'); assert.equal(conflicts.customerFacing, false);
  const pdCaution = result({ pd: 'mars' });
  assert.equal(pdCaution.classification, 'SUPPORTIVE_WITH_CONDITIONS'); assert.equal(pdCaution.customerFacing, true);
  const transitCaution = result({ transitEvidence: { ...majorTransit, caution: 1 } });
  assert.equal(transitCaution.classification, 'SUPPORTIVE_WITH_CONDITIONS');
});

test('missing major transit produces background activation', () => {
  const output = result({ transitEvidence: { jupiter: false, saturn: false, venus: false, rows: [] } });
  assert.equal(output.classification, 'BACKGROUND_ACTIVATION'); assert.equal(output.customerFacing, false);
});

test('agreement is explanatory and cannot manufacture eligibility', () => {
  const agreement = buildMarriageAgreement({ promise: { state: 'MODERATE' }, md: { relationship: 'DIRECTLY_ALIGNED' }, ad: { relationship: 'DIRECTLY_ALIGNED' }, pd: { state: 'PRIMARY_REFINEMENT' }, d9: { state: 'CONFIRMS' }, transit: { jupiter: 'CONFIRMS', saturn: 'CONFIRMS' } });
  assert.equal(agreement.alignedCount, 7); assert.equal(agreement.availableCount, 7);
  const output = result({ d1Evidence: d1({ lord: null, occupants: [], support: ['venus', 'jupiter'] }), transitEvidence: { jupiter: true, saturn: true, rows: [] } });
  assert.equal(output.classification, 'INSUFFICIENT'); assert.equal(output.customerFacing, false);
});

test('Ashtakavarga and historical events are not consumed by Phase 1', () => {
  const baseline = result();
  const withForbiddenContext = buildMarriageTimingV2({ d1Evidence: d1(), md: 'venus', ad: 'moon', pd: 'jupiter', d9Evidence: reinforcingD9, transitEvidence: majorTransit, ashtakavarga: { confirmation: 'STRONG' }, lifeEvents: [{ eventType: 'MARRIAGE' }], calibration: { applied: true } });
  assert.deepEqual(withForbiddenContext, baseline);
  assert.equal('ashtakavarga' in withForbiddenContext, false);
  assert.equal('lifeEvents' in withForbiddenContext, false);
});

test('all public outputs are immutable and remain shadow-only', () => {
  const output = result();
  assert.equal(output.authority, 'SHADOW');
  assert.equal(output.rulesetId, 'marriage-timing-v2-shadow-1');
  assert.equal(Object.isFrozen(output), true);
  assert.equal(Object.isFrozen(output.promise), true);
  assert.equal(Object.isFrozen(output.dasha), true);
  assert.equal(Object.isFrozen(output.agreement.units), true);
  assert.throws(() => { output.classification = 'INSUFFICIENT'; }, TypeError);
});
