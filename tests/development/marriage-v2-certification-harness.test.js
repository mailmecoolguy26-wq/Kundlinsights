'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCohort, eventInterval, evaluateCoverage, MarriageV2CertificationHarness } = require('../../src/development/marriage-v2-certification-harness');

const birthData = Object.freeze({ localDate: '1990-01-01', localTime: '12:00:00', timezone: 'UTC', latitude: 1.25, longitude: 2.5 });
function event(eventType, precision, year = 2020, month = 6, day = 15) { return { eventType, eventDate: { precision, year, ...(precision !== 'YEAR' ? { month } : {}), ...(precision === 'DAY' ? { day } : {}) } }; }
function cohort(events = [event('ENGAGEMENT', 'DAY'), event('MARRIAGE', 'MONTH', 2021, 7)]) { return { profiles: [{ profileKey: 'anonymous-a', birthData, events }] }; }
function candidate({
  start = '2020-01-01T00:00:00.000Z',
  end = '2020-12-31T00:00:00.000Z',
  state = 'Supportive',
  classification = 'SUPPORTIVE',
  customerFacing = true,
  pd = 'CONFIRMING_REFINEMENT',
} = {}) {
  return {
    start,
    end,
    state,
    classification,
    customerFacing,
    promise: 'MODERATE',
    convergence: 'STRONG_CONVERGENCE',
    pd,
    d9: 'CONFIRMS',
    transitRegime: 'JUPITER_ONLY',
  };
}
function harness(packet, generatedAt = '2026-01-01T00:00:00.000Z') { return new MarriageV2CertificationHarness({ evidenceProvider: async () => packet, clock: () => generatedAt }); }

test('cohort validation accepts Marriage/Engagement and ignores unsupported event types', () => {
  const validated = validateCohort(cohort([event('ENGAGEMENT', 'DAY'), event('MARRIAGE', 'MONTH'), event('PROPERTY_PURCHASE', 'DAY')]));
  assert.deepEqual(validated.profiles[0].events.map((item) => item.eventType), ['ENGAGEMENT', 'MARRIAGE']);
});

test('cohort validation accepts explicit negative control periods', () => {
  const input = {
    profiles: [
      {
        profileKey: 'anonymous-a',
        birthData,
        events: [
          event('MARRIAGE', 'DAY')
        ],
        controls: [
          {
            start: '2018-01-01',
            end: '2018-12-31'
          }
        ]
      }
    ]
  };

  const validated = validateCohort(input);

  assert.deepEqual(
    validated.profiles[0].controls,
    [
      {
        start: '2018-01-01T00:00:00.000Z',
        end: '2019-01-01T00:00:00.000Z'
      }
    ]
  );
});



test('malformed cohort input fails closed and at least one supported event is required', () => {
  assert.throws(() => validateCohort({ profiles: [] }), /non-empty/);
  assert.throws(() => validateCohort(cohort([event('PROPERTY_PURCHASE', 'DAY')])), /at least one supported/);
  assert.throws(() => validateCohort({ profiles: [{ profileKey: 'a', birthData, events: [{ eventType: 'MARRIAGE', eventDate: { precision: 'DAY', year: 2020, month: 2, day: 31 } }] }] }), /real calendar/);
  assert.throws(() => validateCohort({ profiles: [{ profileKey: 'a', birthData, events: [{ ...event('MARRIAGE', 'DAY'), note: 'private' }] }] }), /unsupported fields/);
  assert.throws(() => validateCohort({ profiles: [{ profileKey: 'a', birthData: { ...birthData, localDate: '2020-02-31' }, events: [event('MARRIAGE', 'DAY')] }] }), /real local birth/);
});

test('DAY precision uses the exact event instant', () => {
  const interval = eventInterval({ precision: 'DAY', year: 2020, month: 6, day: 15 });
  assert.deepEqual(interval.samples, ['2020-06-15T00:00:00.000Z']);
});

test('MONTH precision samples interval start, midpoint, and end-minus-one', () => {
  const interval = eventInterval({ precision: 'MONTH', year: 2020, month: 6 });
  assert.equal(interval.samples.length, 3); assert.equal(interval.samples[0], interval.start); assert.equal(Date.parse(interval.samples[2]), Date.parse(interval.end) - 1);
});

test('YEAR precision samples interval start, midpoint, and end-minus-one', () => {
  const interval = eventInterval({ precision: 'YEAR', year: 2020 });
  assert.equal(interval.samples.length, 3); assert.equal(interval.samples[0], interval.start); assert.equal(Date.parse(interval.samples[2]), Date.parse(interval.end) - 1);
});

test('V2 coverage excludes background activation and includes both customer-facing states', async () => {
  const input = cohort([event('ENGAGEMENT', 'DAY', 2020, 6, 15)]);
  const base = { start: '2020-06-01T00:00:00.000Z', end: '2020-07-01T00:00:00.000Z' };
  const background = await harness({ v1Candidates: [], v2Candidates: [candidate({ ...base, classification: 'BACKGROUND_ACTIVATION', customerFacing: false })] }).run(input);
  assert.equal(background.v2.coveredEvents, 0); assert.equal(background.v2.backgroundActivationCount, 1);
  const supportive = await harness({ v1Candidates: [], v2Candidates: [candidate({ ...base, classification: 'SUPPORTIVE' })] }).run(input);
  assert.equal(supportive.v2.coveredEvents, 1); assert.equal(supportive.v2.supportiveCount, 1);
  const conditional = await harness({ v1Candidates: [], v2Candidates: [candidate({ ...base, classification: 'SUPPORTIVE_WITH_CONDITIONS' })] }).run(input);
  assert.equal(conditional.v2.coveredEvents, 1); assert.equal(conditional.v2.supportiveWithConditionsCount, 1);
});

test('retained, lost, gained, and candidate reduction are calculated correctly', async () => {
  const input = cohort([event('ENGAGEMENT', 'DAY', 2020, 2, 1), event('MARRIAGE', 'DAY', 2020, 6, 1), event('ENGAGEMENT', 'DAY', 2020, 10, 1)]);
  const report = await harness({
    v1Candidates: [candidate({ start: '2020-01-01T00:00:00.000Z', end: '2020-03-01T00:00:00.000Z' }), candidate({ start: '2020-05-01T00:00:00.000Z', end: '2020-07-01T00:00:00.000Z' })],
    v2Candidates: [candidate({ start: '2020-05-01T00:00:00.000Z', end: '2020-07-01T00:00:00.000Z' }), candidate({ start: '2020-09-01T00:00:00.000Z', end: '2020-11-01T00:00:00.000Z', classification: 'SUPPORTIVE_WITH_CONDITIONS' })],
  }).run(input);
  assert.deepEqual(report.comparison, { retainedEvents: 1, lostEvents: 1, gainedEvents: 1, v1OnlyEvents: 1, v2OnlyEvents: 1, candidateReductionPct: 0 });
  const reduced = await harness({ v1Candidates: [candidate(), candidate({ start: '2021-01-01T00:00:00.000Z', end: '2021-12-31T00:00:00.000Z' })], v2Candidates: [candidate()] }).run(cohort([event('MARRIAGE', 'DAY')]));
  assert.equal(reduced.comparison.candidateReductionPct, 50);
});

test('candidate generation receives only birth data and the retrospective range', async () => {
  let request;
  const report = await new MarriageV2CertificationHarness({
    evidenceProvider: async (value) => { request = value; return { v1Candidates: [], v2Candidates: [] }; },
    clock: () => '2026-01-01T00:00:00.000Z',
  }).run(cohort([event('ENGAGEMENT', 'DAY', 2020, 6, 15), event('MARRIAGE', 'MONTH', 2021, 7)]));
  assert.deepEqual(Object.keys(request).sort(), ['birthData', 'range']);
  assert.deepEqual(request.range, { start: '2020-06-15T00:00:00.000Z', end: '2021-08-01T00:00:00.000Z' });
  assert.equal('sampleInstants' in request, false);
  assert.equal(report.summary.events, 2);
});

test('moving an interior event inside the same range does not change the generated universe', async () => {
  const requests = [];
  const packet = { v1Candidates: [candidate()], v2Candidates: [candidate(), candidate({ start: '2021-01-01T00:00:00.000Z', end: '2021-03-01T00:00:00.000Z', classification: 'BACKGROUND_ACTIVATION', customerFacing: false })] };
  const evidenceProvider = async (request) => { requests.push(request); return packet; };
  const runner = new MarriageV2CertificationHarness({ evidenceProvider, clock: () => '2026-01-01T00:00:00.000Z' });
  const fixed = [event('ENGAGEMENT', 'DAY', 2020, 1, 1), event('MARRIAGE', 'DAY', 2021, 12, 31)];
  const first = await runner.run(cohort([fixed[0], event('ENGAGEMENT', 'DAY', 2020, 4, 1), fixed[1]]));
  const second = await runner.run(cohort([fixed[0], event('ENGAGEMENT', 'DAY', 2021, 8, 1), fixed[1]]));
  assert.deepEqual(requests[0].range, requests[1].range);
  assert.equal(first.v1.candidateCount, second.v1.candidateCount);
  assert.equal(first.v2.candidateCount, second.v2.candidateCount);
  assert.deepEqual(first.v2Breakdown, second.v2Breakdown);
});

test('negative controls are included in evidence range and report customer-facing false positives', async () => {
  let request;

  const input = {
    profiles: [
      {
        profileKey: 'anonymous-a',
        birthData,
        events: [
          event('MARRIAGE', 'DAY', 2020, 6, 15),
        ],
        controls: [
          {
            start: '2018-01-01',
            end: '2018-12-31',
          },
        ],
      },
    ],
  };

  const runner = new MarriageV2CertificationHarness({
    evidenceProvider: async (value) => {
      request = value;

      return {
        v1Candidates: [],
        v2Candidates: [
          candidate({
            start: '2018-05-01T00:00:00.000Z',
            end: '2018-06-01T00:00:00.000Z',
            classification: 'SUPPORTIVE_WITH_CONDITIONS',
            customerFacing: true,
          }),
        ],
      };
    },
    clock: () => '2026-01-01T00:00:00.000Z',
  });

  const report = await runner.run(input);

  assert.equal(
    request.range.start,
    '2018-01-01T00:00:00.000Z'
  );

  assert.equal(
    request.range.end,
    '2020-06-16T00:00:00.000Z'
  );

  assert.equal(report.controls.total, 1);
  assert.equal(report.controls.v2FalsePositiveControls, 1);
  assert.equal(report.controls.v2FalsePositivePct, 100);
});



test('independent candidate counts include candidates without events and drive reduction', async () => {
  const report = await harness({
    v1Candidates: [candidate(), candidate({ start: '2021-01-01T00:00:00.000Z', end: '2021-02-01T00:00:00.000Z' }), candidate({ start: '2022-01-01T00:00:00.000Z', end: '2022-02-01T00:00:00.000Z' })],
    v2Candidates: [candidate(), candidate({ start: '2021-01-01T00:00:00.000Z', end: '2021-02-01T00:00:00.000Z', classification: 'BACKGROUND_ACTIVATION', customerFacing: false })],
  }).run(cohort([event('MARRIAGE', 'DAY', 2020, 6, 15)]));
  assert.equal(report.v1.candidateCount, 3);
  assert.equal(report.v2.candidateCount, 2);
  assert.equal(report.v2.customerFacingCandidateCount, 1);
  assert.equal(report.comparison.candidateReductionPct, 66.67);
});

test('coverage can leave an event uncovered while independent V2 candidates exist elsewhere', () => {
  const validated = validateCohort(cohort([event('MARRIAGE', 'DAY', 2020, 6, 15)]));
  const events = validated.profiles[0].events;
  const results = evaluateCoverage(events, [], [candidate({ start: '2020-01-01T00:00:00.000Z', end: '2020-02-01T00:00:00.000Z' })], 'profile-001');
  assert.equal(results[0].v2Covered, false);
});

test('event interval samples are consumed only by coverage evaluation', () => {
  const validated = validateCohort(cohort([event('MARRIAGE', 'MONTH', 2020, 6)]));
  const results = evaluateCoverage(validated.profiles[0].events, [], [candidate({ start: '2020-06-15T00:00:00.000Z', end: '2020-06-16T00:00:00.000Z' })], 'profile-001');
  assert.equal(validated.profiles[0].events[0].interval.samples.length, 3);
  assert.equal(results[0].v2Covered, true);
});

test('report contains only anonymized references and no exact source data', async () => {
  const report = await harness({ v1Candidates: [candidate()], v2Candidates: [candidate()] }).run(cohort());
  const serialized = JSON.stringify(report);
  assert.match(serialized, /profile-001/); assert.match(serialized, /event-001/);
  assert.doesNotMatch(serialized, /anonymous-a/);
  assert.doesNotMatch(serialized, /1990-01-01|12:00:00|1\.25|2\.5/);
  assert.doesNotMatch(serialized, /2020-06-15|2021-07/);
  assert.doesNotMatch(serialized, /birthData|eventDate|profileKey|lifeEventId|userId/);
});

test('report is deterministic except for generatedAt', async () => {
  const packet = { v1Candidates: [candidate()], v2Candidates: [candidate()] };
  const first = await harness(packet, '2026-01-01T00:00:00.000Z').run(cohort());
  const second = await harness(packet, '2027-01-01T00:00:00.000Z').run(cohort());
  const withoutTime = ({ generatedAt, ...value }) => value;
  assert.deepEqual(withoutTime(first), withoutTime(second));
  assert.notEqual(first.generatedAt, second.generatedAt);
});


test('adjacent V2 candidates with different PD states remain separate', () => {
  const { coalesceV2Candidates } = require(
    '../../src/development/marriage-v2-certification-harness'
  );

  const first = candidate({
    start: '2020-01-01T00:00:00.000Z',
    end: '2020-02-01T00:00:00.000Z',
    pd: 'PRIMARY_REFINEMENT',
  });

  const second = candidate({
    start: '2020-02-01T00:00:00.000Z',
    end: '2020-03-01T00:00:00.000Z',
    pd: 'CONFIRMING_REFINEMENT',
  });

  const result = coalesceV2Candidates([first, second]);

  assert.equal(result.length, 2);
  assert.equal(result[0].pd, 'PRIMARY_REFINEMENT');
  assert.equal(result[1].pd, 'CONFIRMING_REFINEMENT');
});

test('adjacent V2 candidates with identical PD states merge', () => {
  const { coalesceV2Candidates } = require(
    '../../src/development/marriage-v2-certification-harness'
  );

  const first = candidate({
    start: '2020-01-01T00:00:00.000Z',
    end: '2020-02-01T00:00:00.000Z',
    pd: 'CONFIRMING_REFINEMENT',
  });

  const second = candidate({
    start: '2020-02-01T00:00:00.000Z',
    end: '2020-03-01T00:00:00.000Z',
    pd: 'CONFIRMING_REFINEMENT',
  });

  const result = coalesceV2Candidates([first, second]);

  assert.equal(result.length, 1);
  assert.equal(result[0].start, first.start);
  assert.equal(result[0].end, second.end);
  assert.equal(result[0].pd, 'CONFIRMING_REFINEMENT');
});
test('supportive exposure clips intervals and avoids double counting', async () => {
  const input = {
    profiles: [
      {
        profileKey: 'anonymous-a',
        birthData,
        events: [
          event('MARRIAGE', 'DAY', 2020, 6, 15),
        ],
        controls: [
          {
            start: '2018-01-01',
            end: '2018-01-10',
          },
        ],
      },
    ],
  };

  const report = await harness({
    v1Candidates: [],
    v2Candidates: [
      candidate({
        start: '2017-12-28T00:00:00.000Z',
        end: '2018-01-04T00:00:00.000Z',
      }),
      candidate({
        start: '2018-01-03T00:00:00.000Z',
        end: '2018-01-06T00:00:00.000Z',
      }),
      candidate({
        start: '2018-01-06T00:00:00.000Z',
        end: '2018-01-08T00:00:00.000Z',
        customerFacing: false,
        classification: 'BACKGROUND_ACTIVATION',
      }),
    ],
  }).run(input);

  const control = report.controlResults[0];

  assert.equal(control.controlDurationDays, 10);
  assert.equal(control.v1SupportiveDays, 0);
  assert.equal(control.v2SupportiveDays, 5);
  assert.equal(control.v1SupportiveExposurePct, 0);
  assert.equal(control.v2SupportiveExposurePct, 50);
});
test('aggregate supportive exposure is weighted by control duration', async () => {
  const input = {
    profiles: [
      {
        profileKey: 'anonymous-a',
        birthData,
        events: [
          event('MARRIAGE', 'DAY', 2020, 6, 15),
        ],
        controls: [
          {
            start: '2018-01-01',
            end: '2018-01-10',
          },
          {
            start: '2019-01-01',
            end: '2019-01-20',
          },
        ],
      },
    ],
  };

  const report = await harness({
    v1Candidates: [
      candidate({
        start: '2018-01-01T00:00:00.000Z',
        end: '2018-01-11T00:00:00.000Z',
      }),
    ],
    v2Candidates: [
      candidate({
        start: '2018-01-01T00:00:00.000Z',
        end: '2018-01-06T00:00:00.000Z',
      }),
    ],
  }).run(input);

  assert.equal(report.exposure.totalControlDays, 30);
  assert.equal(report.exposure.v1SupportiveDays, 10);
  assert.equal(report.exposure.v2SupportiveDays, 5);
  assert.equal(report.exposure.v1SupportiveExposurePct, 33.33);
  assert.equal(report.exposure.v2SupportiveExposurePct, 16.67);
  assert.equal(report.exposure.exposureReductionPct, 50);
});
