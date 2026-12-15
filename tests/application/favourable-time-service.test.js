'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { FavourableTimeService } = require('../../src/application/favourable-time');

function service(overrides = {}) {
  const answer = async () => ({ answerability: 'SUPPORTED', state: 'Supportive', currentPhase: 'Supportive', summary: 'Existing domain explanation.', strongerWindow: { start: '2027-01-01T00:00:00.000Z', end: '2027-02-01T00:00:00.000Z' }, limitations: ['NO_GUARANTEE'] });
  return new FavourableTimeService({ birthProfileService: { get: async () => ({ status: 'active' }) }, careerAnswerService: { answer }, relationshipAnswerService: { answer }, wealthAnswerService: { answer }, propertyAnswerService: { answer }, vehicleAnswerService: { answer }, familyExpansionAnswerService: { answer }, clock: () => '2026-12-09T00:00:00.000Z', ...overrides });
}
test('preserves domain classifications and dates without manufacturing windows', async () => {
  const result = await service().get({ principal: {}, birthProfileId: 'profile-1' });
  assert.equal(result.domains.length, 6);
  assert.equal(result.domains[2].originalClassification, 'Supportive');
  assert.deepEqual(result.domains[2].window, { start: '2027-01-01T00:00:00.000Z', end: '2027-02-01T00:00:00.000Z', status: 'UPCOMING', originalClassification: 'Supportive' });
});
test('excludes Marriage background activation from customer-facing windows', async () => {
  const relationshipAnswerService = { answer: async () => ({ answerability: 'SUPPORTED', state: 'Mixed', strongerWindow: { start: '2027-01-01T00:00:00.000Z', end: '2027-02-01T00:00:00.000Z', marriageV2Classification: 'BACKGROUND_ACTIVATION' } }) };
  const result = await service({ relationshipAnswerService }).get({ principal: {}, birthProfileId: 'profile-1' });
  assert.equal(result.domains[1].displayCategory, 'CONTEXTUAL');
  assert.equal(result.domains[1].window, null);
});
test('retains partial results when one domain fails', async () => {
  const vehicleAnswerService = { answer: async () => { throw new Error('calculation unavailable'); } };
  const result = await service({ vehicleAnswerService }).get({ principal: {}, birthProfileId: 'profile-1' });
  assert.equal(result.partial, true);
  assert.equal(result.domains[4].availability, 'TEMPORARILY_UNAVAILABLE');
  assert.equal(result.domains.filter((item) => item.window).length, 5);
});
test('fails profile ownership before invoking domain services', async () => {
  let calls = 0; const answer = async () => { calls++; return {}; };
  const subject = service({ birthProfileService: { get: async () => { const error = new Error('NOT_FOUND_OR_FORBIDDEN'); error.code = error.message; throw error; } }, careerAnswerService: { answer } });
  await assert.rejects(subject.get({ principal: {}, birthProfileId: 'foreign' }), /NOT_FOUND_OR_FORBIDDEN/);
  assert.equal(calls, 0);
});
test('preserves premium gating per domain', async () => {
  const wealthAnswerService = { answer: async () => ({ answerability: 'PREMIUM_REQUIRED', state: 'Insufficient Evidence' }) };
  const result = await service({ wealthAnswerService }).get({ principal: {}, birthProfileId: 'profile-1' });
  assert.equal(result.domains[2].displayCategory, 'PREMIUM_REQUIRED');
  assert.equal(result.domains[2].window, null);
  assert.match(result.domains[2].action.route, /^\/premium\?returnTo=/);
});
