'use strict';

const { calculateRashiHouses } = require('../bhava');
const { calculateGocharSnapshot } = require('../gochar');
const { calculateVimshottariDasha, SOLAR_RETURN_VIMSHOTTARI_RULESET } = require('../dasha');
const { d1Evidence, d9Evidence, parentEvidence, refinement, transitEvidence, state, coalesce, buildMarriageTimingV2 } = require('../application/relationships');

const REPORT_VERSION = 'marriage-v2-certification-v1';
const SUPPORTED_EVENTS = new Set(['ENGAGEMENT', 'MARRIAGE']);
const PRECISIONS = new Set(['DAY', 'MONTH', 'YEAR']);
const V1_VISIBLE_STATES = new Set(['Supportive', 'Improving', 'Consolidation']);
const DAY = 86_400_000;

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

function round(value) { return Math.round(value * 100) / 100; }
function percentage(count, total) { return total ? round(count * 100 / total) : 0; }
function iso(epoch) { return new Date(epoch).toISOString(); }
function validDateParts({ year, month, day }) {
  const value = new Date(Date.UTC(year, month - 1, day));
  return value.getUTCFullYear() === year && value.getUTCMonth() === month - 1 && value.getUTCDate() === day;
}

function eventInterval(eventDate) {
  if (!eventDate || !PRECISIONS.has(eventDate.precision) || !Number.isInteger(eventDate.year) || eventDate.year < 1900 || eventDate.year > 2200) throw new TypeError('Supported events require a valid date precision and year.');
  if (eventDate.precision !== 'YEAR' && (!Number.isInteger(eventDate.month) || eventDate.month < 1 || eventDate.month > 12)) throw new TypeError('DAY and MONTH events require a valid month.');
  if (eventDate.precision === 'DAY' && (!Number.isInteger(eventDate.day) || !validDateParts(eventDate))) throw new TypeError('DAY events require a real calendar date.');
  const start = eventDate.precision === 'YEAR' ? Date.UTC(eventDate.year, 0, 1) : Date.UTC(eventDate.year, eventDate.month - 1, eventDate.precision === 'DAY' ? eventDate.day : 1);
  const end = eventDate.precision === 'DAY' ? start + DAY : eventDate.precision === 'MONTH' ? Date.UTC(eventDate.year, eventDate.month, 1) : Date.UTC(eventDate.year + 1, 0, 1);
  const samples = eventDate.precision === 'DAY' ? [start] : [start, start + Math.floor((end - start) / 2), end - 1];
  return freeze({ start: iso(start), end: iso(end), samples: freeze(samples.map(iso)) });
}

function validateBirthData(value) {
  if (!value || Object.keys(value).some((key) => !['localDate', 'localTime', 'timezone', 'latitude', 'longitude'].includes(key))) throw new TypeError('Each profile requires only supported birthData fields.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.localDate || '') || !/^\d{2}:\d{2}(:\d{2})?$/.test(value.localTime || '') || typeof value.timezone !== 'string' || !value.timezone || !Number.isFinite(value.latitude) || value.latitude < -90 || value.latitude > 90 || !Number.isFinite(value.longitude) || value.longitude < -180 || value.longitude > 180) throw new TypeError('Each profile requires valid local birth data.');
  const [year, month, day] = value.localDate.split('-').map(Number); const [hour, minute, second = 0] = value.localTime.split(':').map(Number); const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) throw new TypeError('Each profile requires a real local birth date and time.');
  return freeze({ ...value });
}

function validateCohort(input) {
  if (!input || Object.keys(input).some((key) => key !== 'profiles') || !Array.isArray(input.profiles) || !input.profiles.length) throw new TypeError('Marriage certification requires a non-empty profiles array.');
  const keys = new Set(); let eventNumber = 0;
  const profiles = input.profiles.map((profile, index) => {
    if (!profile || Object.keys(profile).some((key) => !['profileKey', 'birthData', 'events', 'controls'].includes(key)) || typeof profile.profileKey !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(profile.profileKey) || keys.has(profile.profileKey) || !Array.isArray(profile.events)) throw new TypeError('Each profile requires a unique anonymous profileKey, birthData, and events.');
    keys.add(profile.profileKey);
    const events = [];

const controls = Array.isArray(profile.controls)
  ? profile.controls.map((control) => {
      if (
        !control ||
        Object.keys(control).some(
          (key) => !['start', 'end'].includes(key)
        )
      ) {
        throw new TypeError(
          'Negative controls contain unsupported fields.'
        );
      }

      const start = Date.parse(`${control.start}T00:00:00.000Z`);
      const endInclusive = Date.parse(`${control.end}T00:00:00.000Z`);

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(endInclusive) ||
        start > endInclusive
      ) {
        throw new TypeError(
          'Negative controls require valid start and end dates.'
        );
      }

      return freeze({
        start: iso(start),
        end: iso(endInclusive + DAY),
      });
    })
  : [];



    for (const event of profile.events) {
      if (!event || Object.keys(event).some((key) => !['eventType', 'eventDate'].includes(key)) || typeof event.eventType !== 'string') throw new TypeError('Life events contain unsupported fields.');
      if (!SUPPORTED_EVENTS.has(event.eventType)) continue;
      if (!event.eventDate || Object.keys(event.eventDate).some((key) => !['year', 'month', 'day', 'precision'].includes(key))) throw new TypeError('Supported event dates contain unsupported fields.');
      eventNumber += 1;
      events.push(freeze({ eventRef: `event-${String(eventNumber).padStart(3, '0')}`, eventType: event.eventType, precision: event.eventDate.precision, interval: eventInterval(event.eventDate) }));
    }
    return freeze({ profileLabel: `profile-${String(index + 1).padStart(3, '0')}`, birthData: validateBirthData(profile.birthData), events: freeze(events), controls: freeze(controls), });
  });
  if (!eventNumber) throw new TypeError('Marriage certification requires at least one supported ENGAGEMENT or MARRIAGE event.');
  return freeze({ profiles: freeze(profiles) });
}

function overlaps(candidate, interval) {
  if (!candidate || !Number.isFinite(Date.parse(candidate.start)) || !Number.isFinite(Date.parse(candidate.end))) return false;
  const intervalOverlap = Date.parse(candidate.start) < Date.parse(interval.end) && Date.parse(interval.start) < Date.parse(candidate.end);
  return intervalOverlap || interval.samples.some((sample) => Date.parse(candidate.start) <= Date.parse(sample) && Date.parse(sample) < Date.parse(candidate.end));
}

function supportiveDurationDays(candidates, interval) {
  const dayMs = 24 * 60 * 60 * 1000;

  const rangeStart = Date.parse(interval.start);
  const rangeEnd = Date.parse(interval.end);

  if (
    !Number.isFinite(rangeStart) ||
    !Number.isFinite(rangeEnd) ||
    rangeStart >= rangeEnd
  ) {
    return 0;
  }

  const segments = candidates
    .map((candidate) => ({
      start: Math.max(
        Date.parse(candidate.start),
        rangeStart
      ),
      end: Math.min(
        Date.parse(candidate.end),
        rangeEnd
      ),
    }))
    .filter((segment) =>
      Number.isFinite(segment.start) &&
      Number.isFinite(segment.end) &&
      segment.start < segment.end
    )
    .sort((a, b) => a.start - b.start);

  const merged = [];

  for (const segment of segments) {
    const prior = merged.at(-1);

    if (prior && segment.start <= prior.end) {
      prior.end = Math.max(prior.end, segment.end);
    } else {
      merged.push({ ...segment });
    }
  }

  const totalMs = merged.reduce(
    (total, segment) =>
      total + segment.end - segment.start,
    0
  );

  return totalMs / dayMs;
}





function uniqueCandidates(values) {
  const byKey = new Map();
  for (const value of values) {
    if (!value || !Number.isFinite(Date.parse(value.start)) || !Number.isFinite(Date.parse(value.end)) || Date.parse(value.start) >= Date.parse(value.end)) continue;
    const key = `${value.start}:${value.end}:${value.classification || value.state || ''}`;
    if (!byKey.has(key)) byKey.set(key, freeze({ ...value }));
  }
  return freeze([...byKey.values()].sort((left, right) => left.start.localeCompare(right.start) || left.end.localeCompare(right.end)));
}
function coalesceV2Candidates(items) {
  const result = [];

  for (const item of [...items].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start)
  )) {
    const prior = result.at(-1);

    const merge =
      prior &&
      Date.parse(prior.end) === Date.parse(item.start) &&
      prior.customerFacing === item.customerFacing &&
      prior.classification === item.classification &&
      prior.promise === item.promise &&
      prior.convergence === item.convergence &&
prior.pd === item.pd &&
      prior.d9 === item.d9 &&
      prior.transitRegime === item.transitRegime;

    if (!merge) {
      result.push(freeze({ ...item }));
      continue;
    }

    result[result.length - 1] = freeze({
      ...prior,
      end: item.end
    });
  }

  return freeze(result);
}

function evaluationRange(events, controls = []) {
  const starts = [
    ...events.map((event) =>
      Date.parse(event.interval.start)
    ),
    ...controls.map((control) =>
      Date.parse(control.start)
    ),
  ];

  const ends = [
    ...events.map((event) =>
      Date.parse(event.interval.end)
    ),
    ...controls.map((control) =>
      Date.parse(control.end)
    ),
  ];

  return freeze({
    start: iso(Math.min(...starts)),
    end: iso(Math.max(...ends)),
  });
}
function evaluateCoverage(
  events,
  v1Candidates,
  v2Candidates,
  profileLabel
) {
  return freeze(
    events.map((event) => {
      const matchingV2 = v2Candidates.filter(
        (candidate) =>
          candidate.customerFacing === true &&
          overlaps(candidate, event.interval)
      );

      return freeze({
        profile: profileLabel,
        eventRef: event.eventRef,
        eventType: event.eventType,
        precision: event.precision,

        v1Covered: v1Candidates.some(
          (candidate) =>
            overlaps(candidate, event.interval)
        ),

        v2Covered: matchingV2.length > 0,

        v2Matches: freeze(
          matchingV2.map((candidate) =>
            freeze({
              classification: candidate.classification,
              promise: candidate.promise,
              convergence: candidate.convergence,
              pd: candidate.pd,
              d9: candidate.d9,
              transitRegime: candidate.transitRegime,
            })
          )
        ),
      });
    })
  );
}





function evaluateControls(
  controls,
  v1Candidates,
  v2Candidates,
  profileLabel
) {
  return freeze(
    (controls || []).map((control, index) => {
      const interval = freeze({
        start: control.start,
        end: control.end,
        samples: freeze([]),
      });

      const matchingV2 = v2Candidates.filter(
        (candidate) =>
          candidate.customerFacing === true &&
          overlaps(candidate, interval)
      );


const controlDurationDays =
  (Date.parse(interval.end) -
    Date.parse(interval.start)) /
  (24 * 60 * 60 * 1000);

const v1SupportiveDays =
  supportiveDurationDays(v1Candidates, interval);

const v2SupportiveDays =
  supportiveDurationDays(matchingV2, interval);


      return freeze({
        profile: profileLabel,
        controlRef:
          `control-${String(index + 1).padStart(3, '0')}`,

controlDurationDays: round(controlDurationDays),

v1SupportiveDays: round(v1SupportiveDays),

v2SupportiveDays: round(v2SupportiveDays),

v1SupportiveExposurePct: percentage(
  v1SupportiveDays,
  controlDurationDays
),

v2SupportiveExposurePct: percentage(
  v2SupportiveDays,
  controlDurationDays
),


        v1FalsePositive:
          v1Candidates.some((candidate) =>
            overlaps(candidate, interval)
          ),
        v2FalsePositive:
          v2Candidates.some(
            (candidate) =>
              candidate.customerFacing === true &&
              overlaps(candidate, interval)
          ),

v2Matches: freeze(
  matchingV2.map((candidate) =>
    freeze({
      classification: candidate.classification,
      promise: candidate.promise,
      convergence: candidate.convergence,
pd: candidate.pd,
      d9: candidate.d9,
      transitRegime: candidate.transitRegime,
    })
  )
),


    });
    })
  );
}
function increment(target, key) { target[key || 'UNAVAILABLE'] = (target[key || 'UNAVAILABLE'] || 0) + 1; }

function aggregate(profileReports) {
  const events = profileReports.flatMap((profile) => profile.events);
const controls = profileReports.flatMap(
  (profile) => profile.controls || []
);

const v1FalsePositiveControls = controls.filter(
  (control) => control.v1FalsePositive
);

const v2FalsePositiveControls = controls.filter(
  (control) => control.v2FalsePositive
);


const totalControlDays = controls.reduce(
  (sum, control) =>
    sum + (control.controlDurationDays || 0),
  0
);

const v1SupportiveDays = controls.reduce(
  (sum, control) =>
    sum + (control.v1SupportiveDays || 0),
  0
);

const v2SupportiveDays = controls.reduce(
  (sum, control) =>
    sum + (control.v2SupportiveDays || 0),
  0
);




 const v1Candidates = profileReports.flatMap((profile) => profile.v1Candidates);
  const v2Candidates = profileReports.flatMap((profile) => profile.v2Candidates);
  const customerFacing = v2Candidates.filter((candidate) => candidate.customerFacing);
  const v1Covered = events.filter((event) => event.v1Covered);
  const v2Covered = events.filter((event) => event.v2Covered);
  const breakdown = { promise: {}, convergence: {}, d9: {}, transitRegime: {}, classification: {} };
  for (const candidate of v2Candidates) {
    increment(breakdown.promise, candidate.promise);
    increment(breakdown.convergence, candidate.convergence);
    increment(breakdown.d9, candidate.d9);
    increment(breakdown.transitRegime, candidate.transitRegime);
    increment(breakdown.classification, candidate.classification);
  }
  const retained = events.filter((event) => event.v1Covered && event.v2Covered).length;
  const lost = events.filter((event) => event.v1Covered && !event.v2Covered).length;
  const gained = events.filter((event) => !event.v1Covered && event.v2Covered).length;
  return freeze({
    summary: freeze({ profiles: profileReports.length, events: events.length, engagementEvents: events.filter((event) => event.eventType === 'ENGAGEMENT').length, marriageEvents: events.filter((event) => event.eventType === 'MARRIAGE').length }),
    v1: freeze({ candidateCount: v1Candidates.length, coveredEvents: v1Covered.length, coveragePct: percentage(v1Covered.length, events.length) }),
    v2: freeze({ candidateCount: v2Candidates.length, customerFacingCandidateCount: customerFacing.length, backgroundActivationCount: v2Candidates.filter((item) => item.classification === 'BACKGROUND_ACTIVATION').length, supportiveCount: v2Candidates.filter((item) => item.classification === 'SUPPORTIVE').length, supportiveWithConditionsCount: v2Candidates.filter((item) => item.classification === 'SUPPORTIVE_WITH_CONDITIONS').length, coveredEvents: v2Covered.length, coveragePct: percentage(v2Covered.length, events.length) }),
    comparison: freeze({ retainedEvents: retained, lostEvents: lost, gainedEvents: gained, v1OnlyEvents: lost, v2OnlyEvents: gained, candidateReductionPct: v1Candidates.length ? round((v1Candidates.length - customerFacing.length) * 100 / v1Candidates.length) : 0 }),
    v2Breakdown: freeze(breakdown),
controls: freeze({
  total: controls.length,
  v1FalsePositiveControls:
    v1FalsePositiveControls.length,
  v1FalsePositivePct: percentage(
    v1FalsePositiveControls.length,
    controls.length
  ),
  v2FalsePositiveControls:
    v2FalsePositiveControls.length,
  v2FalsePositivePct: percentage(
    v2FalsePositiveControls.length,
    controls.length
  ),
}),
exposure: freeze({
  totalControlDays: round(totalControlDays),

  v1SupportiveDays: round(v1SupportiveDays),

  v2SupportiveDays: round(v2SupportiveDays),

  v1SupportiveExposurePct: percentage(
    v1SupportiveDays,
    totalControlDays
  ),

  v2SupportiveExposurePct: percentage(
    v2SupportiveDays,
    totalControlDays
  ),

  exposureReductionPct: v1SupportiveDays > 0
    ? round(
        (v1SupportiveDays - v2SupportiveDays) *
        100 / v1SupportiveDays
      )
    : null,
}),
controlResults: freeze(controls),
});
}

class MarriageV2CertificationHarness {
  constructor({ evidenceProvider, clock = () => new Date().toISOString() } = {}) {
    if (typeof evidenceProvider !== 'function') throw new TypeError('MarriageV2CertificationHarness requires an offline evidenceProvider.');
    this.evidenceProvider = evidenceProvider; this.clock = clock; Object.freeze(this);
  }

  async run(input) {
    const cohort = validateCohort(input); const profileReports = [];
    for (const profile of cohort.profiles) {
      const range = evaluationRange(profile.events,   profile.controls);
      const evidence = await this.evidenceProvider({ birthData: profile.birthData, range });
      if (!evidence || !Array.isArray(evidence.v1Candidates) || !Array.isArray(evidence.v2Candidates)) throw new TypeError('Marriage evidence provider returned an invalid packet.');
      const v1Candidates = uniqueCandidates(evidence.v1Candidates.filter((candidate) => V1_VISIBLE_STATES.has(candidate.state)));
      const v2Candidates = uniqueCandidates(evidence.v2Candidates);
      const publicEvents = evaluateCoverage(profile.events, v1Candidates, v2Candidates, profile.profileLabel);
const publicControls = evaluateControls(
  profile.controls,
  v1Candidates,
  v2Candidates,
  profile.profileLabel
);
      profileReports.push(freeze({ profile: profile.profileLabel, events: freeze(publicEvents),controls: freeze(publicControls), v1Candidates, v2Candidates }));
    }
    const aggregated = aggregate(profileReports);
    return freeze({ version: REPORT_VERSION, generatedAt: new Date(this.clock()).toISOString(), ...aggregated, events: freeze(profileReports.flatMap((profile) => profile.events)), safeguards: freeze({ localInputOnly: true, productionDatabaseAccess: false, exactBirthDataPersisted: false, exactEventDatesPersisted: false, historyAffectsEligibility: false }) });
  }
}

function createLocalMarriageEvidenceProvider({ astronomicalEngine, canonicalSiderealSunSampler } = {}) {
  if (!astronomicalEngine || typeof astronomicalEngine.calculate !== 'function' || !canonicalSiderealSunSampler) throw new TypeError('Local Marriage evidence requires deterministic astronomy and solar-sampler dependencies.');
  const birthRequest = (birth) => ({ date: birth.localDate, time: birth.localTime, timezone: birth.timezone, latitude: birth.latitude, longitude: birth.longitude });
  const transitRequest = (instant, birth) => { const date = new Date(instant); return { date: date.toISOString().slice(0, 10), time: date.toISOString().slice(11, 23), timezone: 'UTC', latitude: birth.latitude, longitude: birth.longitude }; };
  const segmentSamples = (start, end) => { const from = Date.parse(start), to = Date.parse(end); return [...new Set([from, from + Math.floor((to - from) / 2), to - 1])].map(iso); };
  const persistent = (items) => { const count = (key) => items.filter((item) => item[key]).length; return freeze({ jupiter: count('jupiter') >= 2, saturn: count('saturn') >= 2, venus: count('venus') >= 2, caution: items.filter((item) => item.caution > 0).length >= 2 }); };
  return async ({ birthData, range }) => {
    if (!range || !Number.isFinite(Date.parse(range.start)) || !Number.isFinite(Date.parse(range.end)) || Date.parse(range.start) >= Date.parse(range.end)) throw new TypeError('Local Marriage evidence requires a valid retrospective range.');
    const natal = astronomicalEngine.calculate(birthRequest(birthData));
    const houses = calculateRashiHouses({ ascendantCanonicalSiderealLongitude: natal.bodies.Ascendant.siderealLongitudeDegrees, bodies: natal.bodies });
    const d1 = d1Evidence(houses, natal.bodies); const d9 = d9Evidence(natal);
    const tree = calculateVimshottariDasha({ birthInstant: natal.instant.utc, moonCanonicalSiderealLongitude: natal.bodies.Moon.siderealLongitudeDegrees, natalSunCanonicalSiderealLongitude: natal.bodies.Sun.siderealLongitudeDegrees, canonicalSiderealSunSampler, rulesetId: SOLAR_RETURN_VIMSHOTTARI_RULESET.id });
    const v1Segments = []; const v2 = [];
    for (const md of tree.periods || []) for (const ad of md.children || []) for (const pd of ad.children || []) {
      const start = iso(Math.max(Date.parse(range.start), Number(pd.startInstant.epochMilliseconds)));
      const end = iso(Math.min(Date.parse(range.end), Number(pd.endInstant.epochMilliseconds)));
      if (Date.parse(start) >= Date.parse(end)) continue;
      const parent = freeze({ md: md.lord.id, ad: ad.lord.id, mdStart: md.startInstant.utc, mdEnd: md.endInstant.utc, adStart: ad.startInstant.utc, adEnd: ad.endInstant.utc });
      const parentResult = parentEvidence(houses, parent); const pdResult = refinement(houses, pd.lord.id);
      const transitSamples = segmentSamples(start, end).map((instant) => {
        const transitBodies = astronomicalEngine.calculate(transitRequest(instant, birthData));
        return transitEvidence(calculateGocharSnapshot({ snapshotInstant: instant, natalBodies: natal.bodies, natalHouses: houses, transitBodies: transitBodies.bodies }), houses);
      });
      const summary = persistent(transitSamples); const majorRegime = summary.jupiter && summary.saturn ? 'JUPITER_SATURN' : summary.jupiter ? 'JUPITER' : summary.saturn ? 'SATURN' : 'NONE';
      const transit = freeze({ ...summary, major: summary.jupiter || summary.saturn, majorRegime });
      const v1State = state({ d1, parent: parentResult, pd: pdResult, d9, transit, sav: freeze({ available: false, confirmation: 'NEUTRAL', policy: 'CONTEXT_ONLY' }) });
      v1Segments.push(freeze({ start, end, parent, parentEvidence: parentResult, pd: freeze({ lord: pd.lord.id, start, end }), refinement: pdResult, d1, d9, transit, sav: freeze({ available: false, confirmation: 'NEUTRAL', policy: 'CONTEXT_ONLY' }), state: v1State, direction: v1State === 'Consolidation' ? 'CONSOLIDATION' : v1State === 'Supportive' ? 'PROGRESSION' : 'IMPROVING', cautionBreak: ['Mixed', 'Cautious', 'Insufficient Evidence'].includes(v1State) }));
      const shadow = buildMarriageTimingV2({ d1Evidence: d1, md: md.lord.id, ad: ad.lord.id, pd: pd.lord.id, d9Evidence: d9, transitEvidence: transit });

v2.push(freeze({
  start,
  end,
  customerFacing: shadow.customerFacing,
  classification: shadow.classification,
  promise: shadow.promise.state,
  convergence: shadow.dasha.convergence.state,
  pd: shadow.pd.state,
  d9: shadow.d9.state,
  transitRegime: shadow.transit.majorRegime,
}));
}
    const v1 = coalesce(v1Segments).filter((candidate) => V1_VISIBLE_STATES.has(candidate.state)).map((candidate) => freeze({ start: candidate.start, end: candidate.end, state: candidate.state }));
    return freeze({ v1Candidates: uniqueCandidates(v1), v2Candidates:uniqueCandidates(coalesceV2Candidates(v2)) });
  };
}

module.exports = {
  REPORT_VERSION,
  validateCohort,
  eventInterval,
  evaluationRange,
  evaluateCoverage,
  overlaps,
  aggregate,
  coalesceV2Candidates,
  MarriageV2CertificationHarness,
  createLocalMarriageEvidenceProvider,
};
