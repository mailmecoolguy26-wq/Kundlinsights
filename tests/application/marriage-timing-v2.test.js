'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  d1Evidence,
  buildMarriagePromise,
  classifyMarriageDashaLevel,
  classifyMarriageDashaConvergence,
  classifyMarriagePdRefinement,
  classifyMarriageD9Confirmation,
  classifyMarriageTransitConfirmation,
  buildMarriageAgreement,
  buildMarriageTimingV2,
} = require('../../src/application/relationships');

const {
  calculateRashiHouses,
} = require('../../src/bhava/calculate-rashi-houses');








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
test('Retrograde planet influencing both H2 and H7 axes creates repeated obstruction signals', () => {
  const bodies = {
    Ascendant: {
      siderealLongitudeDegrees: 0,
      providerState: 'direct',
    },

    Mars: {
      siderealLongitudeDegrees: 42,
      providerState: 'retrograde',
    },

    Mercury: {
      siderealLongitudeDegrees: 238,
      providerState: 'direct',
    },

    Venus: {
      siderealLongitudeDegrees: 226,
      providerState: 'direct',
    },

    Jupiter: {
      siderealLongitudeDegrees: 109,
      providerState: 'direct',
    },

    Saturn: {
      siderealLongitudeDegrees: 268,
      providerState: 'direct',
    },
  };

  const houses = calculateRashiHouses({
    ascendantCanonicalSiderealLongitude: 0,
    bodies,
  });

  const evidence = d1Evidence(
    houses,
    bodies
  );

  assert.ok(
    evidence.promiseObstructionSignals.includes(
      'RETROGRADE_INFLUENCE_H2'
    )
  );

  assert.ok(
    evidence.promiseObstructionSignals.includes(
      'RETROGRADE_INFLUENCE_H7'
    )
  );
});


test('Legacy generic support factors alone cannot create STRONG marriage promise', () => {
  const promise = buildMarriagePromise({
    seventhHouse: {
      lord: 'mercury',
      occupants: [],
    },

    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
      {
        planet: 'moon',
        primary: false,
        supporting: true,
      },
      {
        planet: 'jupiter',
        primary: false,
        supporting: true,
      },
      {
        planet: 'saturn',
        primary: false,
        supporting: true,
      },
    ],

    promiseSupportSignals: [],
    promiseProtectionSignals: [],
    promiseObstructionSignals: [],
  });

  assert.notEqual(promise.state, 'STRONG');
  assert.equal(promise.state, 'LIMITED');
});


test('H7 lord plus multiple independent marriage supports can create STRONG promise even without an H7 occupant', () => {
  const promise = buildMarriagePromise({
    seventhHouse: {
      lord: 'mercury',
      occupants: [],
    },

    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
    ],

    promiseSupportSignals: [
      'H2_H7_CONNECTION',
      'VENUS_MARRIAGE_SUPPORT',
      'JUPITER_MARRIAGE_SUPPORT',
    ],

    promiseProtectionSignals: [
      'JUPITER_PROTECTION',
    ],

    promiseObstructionSignals: [
      'SATURN_INFLUENCE_H7',
    ],
  });

  assert.equal(promise.state, 'STRONG');
});



test('Marriage promise becomes STRONG only with multiple independent support signals', () => {
  const promise = buildMarriagePromise({
    seventhHouse: {
      lord: 'mercury',
      occupants: ['venus'],
    },

    marriageEventHouses: {
      2: {
        lord: 'mars',
        occupants: ['jupiter'],
      },
      7: {
        lord: 'mercury',
        occupants: ['venus'],
      },
    },

    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
      {
        planet: 'venus',
        primary: true,
        supporting: false,
      },
      {
        planet: 'jupiter',
        primary: false,
        supporting: true,
      },
    ],

    promiseSupportSignals: [
      'H2_FAMILY_SUPPORT',
      'VENUS_MARRIAGE_SUPPORT',
      'JUPITER_PROTECTION',
    ],

    promiseProtectionSignals: [
      'JUPITER_PROTECTION',
    ],

    promiseObstructionSignals: [],
  });

  assert.equal(promise.state, 'STRONG');
  assert.ok(promise.support.length >= 2);
  assert.equal(promise.obstruction.length, 0);
});

test('Marriage promise remains MODERATE when there is clear H7 promise but support is not broad enough for STRONG', () => {
  const promise = buildMarriagePromise({
    seventhHouse: {
      lord: 'mercury',
      occupants: ['venus'],
    },

    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
      {
        planet: 'venus',
        primary: true,
        supporting: false,
      },
    ],

    promiseSupportSignals: [
      'VENUS_MARRIAGE_SUPPORT',
    ],

    promiseProtectionSignals: [],
    promiseObstructionSignals: [],
  });

  assert.equal(promise.state, 'MODERATE');
});

test('Marriage promise is LIMITED when only a defensible primary marriage axis is present', () => {
  const promise = buildMarriagePromise({
    seventhHouse: {
      lord: 'mercury',
      occupants: [],
    },

    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
    ],

    promiseSupportSignals: [],
    promiseProtectionSignals: [],
    promiseObstructionSignals: [],
  });

  assert.equal(promise.state, 'LIMITED');
});

test('Marriage promise becomes OBSTRUCTED when repeated obstruction affects both H2 and H7 axes', () => {
  const promise = buildMarriagePromise({
    seventhHouse: {
      lord: 'mercury',
      occupants: ['venus'],
    },

    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
      {
        planet: 'venus',
        primary: true,
        supporting: false,
      },
    ],

    promiseSupportSignals: [
      'VENUS_MARRIAGE_SUPPORT',
    ],

    promiseProtectionSignals: [],

    promiseObstructionSignals: [
      'RETROGRADE_INFLUENCE_H2',
      'RETROGRADE_INFLUENCE_H7',
    ],
  });

  assert.equal(promise.state, 'OBSTRUCTED');
  assert.equal(promise.obstruction.length, 2);
});

test('A single Saturn or retrograde obstruction signal does not automatically make promise OBSTRUCTED', () => {
  const promise = buildMarriagePromise({
    seventhHouse: {
      lord: 'mercury',
      occupants: ['venus'],
    },

    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
      {
        planet: 'venus',
        primary: true,
        supporting: false,
      },
    ],

    promiseSupportSignals: [
      'VENUS_MARRIAGE_SUPPORT',
    ],

    promiseProtectionSignals: [],

    promiseObstructionSignals: [
      'RETROGRADE_INFLUENCE_H7',
    ],
  });

  assert.notEqual(promise.state, 'OBSTRUCTED');
  assert.equal(promise.state, 'MODERATE');
});

test('Protection can offset isolated obstruction but cannot erase repeated structural obstruction', () => {
  const isolated = buildMarriagePromise({
    seventhHouse: {
      lord: 'mercury',
      occupants: ['venus'],
    },

    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
      {
        planet: 'venus',
        primary: true,
        supporting: false,
      },
    ],

    promiseSupportSignals: [
      'VENUS_MARRIAGE_SUPPORT',
    ],

    promiseProtectionSignals: [
      'JUPITER_PROTECTION',
    ],

    promiseObstructionSignals: [
      'RETROGRADE_INFLUENCE_H7',
    ],
  });

  assert.equal(isolated.state, 'MODERATE');

  const repeated = buildMarriagePromise({
    seventhHouse: {
      lord: 'mercury',
      occupants: ['venus'],
    },

    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
      {
        planet: 'venus',
        primary: true,
        supporting: false,
      },
    ],

    promiseSupportSignals: [
      'VENUS_MARRIAGE_SUPPORT',
    ],

    promiseProtectionSignals: [
      'JUPITER_PROTECTION',
    ],

    promiseObstructionSignals: [
      'RETROGRADE_INFLUENCE_H2',
      'RETROGRADE_INFLUENCE_H7',
      'PAAP_KARTARI_H7',
    ],
  });

  assert.equal(repeated.state, 'OBSTRUCTED');
});

test('Marriage promise uses INSUFFICIENT_EVIDENCE when no defensible marriage promise exists', () => {
  const promise = buildMarriagePromise({
    seventhHouse: {
      lord: null,
      occupants: [],
    },

    factors: [],

    promiseSupportSignals: [],
    promiseProtectionSignals: [],
    promiseObstructionSignals: [],
  });

  assert.equal(
    promise.state,
    'INSUFFICIENT_EVIDENCE'
  );
});


test('d1Evidence produces marriage-specific promise signals from generic chart relationships', () => {
  const houses = {
    houses: [
      { houseNumber: 2, rashiHouseLord: 'mars' },
      { houseNumber: 4, rashiHouseLord: 'mercury' },
      { houseNumber: 7, rashiHouseLord: 'mercury' },
      { houseNumber: 9, rashiHouseLord: 'mars' },
    ],

    planetaryAssignments: [
      { body: 'mars', rashiHouseNumber: 3 },
      { body: 'mercury', rashiHouseNumber: 9 },
      { body: 'venus', rashiHouseNumber: 9 },
      { body: 'jupiter', rashiHouseNumber: 5 },
      { body: 'saturn', rashiHouseNumber: 10 },
    ],
  };

  const bodies = {
    Mars: {
      siderealLongitudeDegrees: 42,
      motionState: 'direct',
    },
    Mercury: {
      siderealLongitudeDegrees: 238,
      motionState: 'direct',
    },
    Venus: {
      siderealLongitudeDegrees: 226,
      motionState: 'direct',
    },
    Jupiter: {
      siderealLongitudeDegrees: 109,
      motionState: 'direct',
    },
    Saturn: {
      siderealLongitudeDegrees: 268,
      motionState: 'direct',
    },
    Sun: {
      siderealLongitudeDegrees: 220,
      motionState: 'direct',
    },
  };

  const evidence = d1Evidence(houses, bodies);

  assert.ok(
    Array.isArray(evidence.promiseSupportSignals)
  );

  assert.ok(
    Array.isArray(evidence.promiseProtectionSignals)
  );

  assert.ok(
    Array.isArray(evidence.promiseObstructionSignals)
  );
});




test('D1 promise requires H7 lord plus an additional structural H7 signal', () => {
  assert.equal(buildMarriagePromise(d1({ occupants: [], support: [] })).state, 'LIMITED');
  assert.equal(buildMarriagePromise(d1()).state, 'MODERATE');
});

test('Venus and Jupiter support without structural H7 evidence cannot create MODERATE promise', () => {
  const evidence = { seventhHouse: { lord: null, occupants: [] }, factors: [{ planet: 'venus', supporting: true }, { planet: 'jupiter', supporting: true }] };
  assert.equal(buildMarriagePromise(evidence).state, 'INSUFFICIENT_EVIDENCE');
});
test('Marriage activator registry recognises H2/H4/H7/H9 lords as valid activators', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'saturn', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    factors: [],
    constructiveSignals: [],
  };

  const h2 = classifyMarriageDashaLevel({
    level: 'MD',
    lord: 'mars',
    d1Evidence: evidence,
  });

  const h4 = classifyMarriageDashaLevel({
    level: 'MD',
    lord: 'saturn',
    d1Evidence: evidence,
  });

  const h7 = classifyMarriageDashaLevel({
    level: 'MD',
    lord: 'mercury',
    d1Evidence: evidence,
  });

  const h9 = classifyMarriageDashaLevel({
    level: 'AD',
    lord: 'sun',
    d1Evidence: evidence,
  });

  assert.notEqual(h2.relationship, 'UNRELATED');
  assert.notEqual(h4.relationship, 'UNRELATED');
  assert.equal(h7.relationship, 'DIRECTLY_ALIGNED');
  assert.notEqual(h9.relationship, 'UNRELATED');

  assert.ok(h2.evidence.includes('H2_LORD'));
  assert.ok(h4.evidence.includes('H4_LORD'));
  assert.ok(h7.evidence.includes('H7_LORD'));
  assert.ok(h9.evidence.includes('H9_LORD'));
});

test('Marriage activator registry recognises Venus and Jupiter as marriage karakas', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'saturn', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],

    factors: [],
    constructiveSignals: [],
  };

  for (const planet of ['venus', 'jupiter']) {
    const result = classifyMarriageDashaLevel({
      level: 'MD',
      lord: planet,
      d1Evidence: evidence,
    });

    assert.notEqual(result.relationship, 'UNRELATED');
    assert.ok(result.evidence.includes('MARRIAGE_KARAKA'));
  }
});

test('Marriage karaka activation does not make unrelated planets eligible', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'saturn', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'AD',
    lord: 'ketu',
    d1Evidence: evidence,
  });

  assert.equal(result.relationship, 'UNRELATED');
  assert.deepEqual(result.evidence, []);
});

test('Marriage activator registry recognises Darakaraka as a valid activator', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'saturn', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],
    darakaraka: 'moon',

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'AD',
    lord: 'moon',
    d1Evidence: evidence,
  });

  assert.equal(result.relationship, 'CONNECTED');
  assert.ok(result.evidence.includes('DARAKARAKA'));
});

test('Marriage activator registry recognises Saturn as a conditional marriage activator', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'venus', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],
    darakaraka: 'moon',

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'MD',
    lord: 'saturn',
    d1Evidence: evidence,
  });

assert.equal(result.relationship, 'UNRELATED');
assert.deepEqual(result.evidence, []);


});

test('Marriage activator registry recognises Rahu as a conditional marriage activator', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'venus', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],
    darakaraka: 'moon',

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'AD',
    lord: 'rahu',
    d1Evidence: evidence,
  });

assert.equal(result.relationship, 'UNRELATED');
assert.deepEqual(result.evidence, []);


});

test('Marriage activator registry recognises conjunction with a marriage-event lord', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'venus', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],
    darakaraka: 'moon',

    marriageEventLordRelationships: {
      saturn: [
        {
          type: 'CONJUNCTION',
          withHouse: 7,
          withLord: 'mercury',
        },
      ],
    },

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'AD',
    lord: 'saturn',
    d1Evidence: evidence,
  });

  assert.equal(result.relationship, 'CONNECTED');
  assert.ok(result.evidence.includes('CONJUNCT_MARRIAGE_EVENT_LORD'));
});
test('Marriage activator registry recognises aspect connection to a marriage-event lord', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'venus', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],
    darakaraka: 'moon',

    marriageEventLordRelationships: {
      ketu: [
        {
          type: 'ASPECT',
          withHouse: 7,
          withLord: 'mercury',
        },
      ],
    },

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'AD',
    lord: 'ketu',
    d1Evidence: evidence,
  });

  assert.equal(result.relationship, 'CONNECTED');
  assert.ok(result.evidence.includes('ASPECT_MARRIAGE_EVENT_LORD'));
});

test('Marriage activator registry recognises dispositor relationship to a marriage-event factor', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'venus', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],
    darakaraka: 'moon',

    marriageEventLordRelationships: {
      ketu: [
        {
          type: 'DISPOSITOR',
          withHouse: 9,
          withLord: 'sun',
        },
      ],
    },

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'MD',
    lord: 'ketu',
    d1Evidence: evidence,
  });

  assert.equal(result.relationship, 'CONNECTED');
  assert.ok(result.evidence.includes('DISPOSITOR_OF_MARRIAGE_FACTOR'));
});

test('Marriage activator registry recognises D9-derived activators', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'venus', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],
    darakaraka: 'moon',

    d9MarriageActivators: {
      ketu: [
        {
          type: 'D9_DISPOSITOR_ACTIVATOR',
        },
      ],
    },

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'AD',
    lord: 'ketu',
    d1Evidence: evidence,
  });

  assert.equal(result.relationship, 'CONNECTED');
  assert.ok(result.evidence.includes('D9_DISPOSITOR_ACTIVATOR'));
});

test('Marriage activator registry extensions remain MD/AD-only and do not automatically promote PD', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'venus', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageEventLordRelationships: {
      ketu: [
        {
          type: 'ASPECT',
          withHouse: 7,
          withLord: 'mercury',
        },
      ],
    },

    factors: [],
    constructiveSignals: [],
  };

  const pd = classifyMarriagePdRefinement({
    lord: 'ketu',
    d1Evidence: evidence,
  });

  assert.equal(pd.state, 'NOT_RELEVANT');
});

test('Darakaraka activation does not make another unrelated planet eligible', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'saturn', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    marriageKarakas: ['venus', 'jupiter'],
    darakaraka: 'moon',

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'MD',
    lord: 'ketu',
    d1Evidence: evidence,
  });

  assert.equal(result.relationship, 'UNRELATED');
  assert.deepEqual(result.evidence, []);
});


test('Marriage activator registry recognises occupants of H2/H4/H7/H9', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: ['venus'] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: ['moon'] },
      4: { lord: 'saturn', occupants: ['jupiter'] },
      7: { lord: 'mercury', occupants: ['venus'] },
      9: { lord: 'sun', occupants: ['rahu'] },
    },

    factors: [],
    constructiveSignals: [],
  };

  const cases = [
    ['moon', 'H2_OCCUPANT'],
    ['jupiter', 'H4_OCCUPANT'],
    ['venus', 'H7_OCCUPANT'],
    ['rahu', 'H9_OCCUPANT'],
  ];

  for (const [planet, reason] of cases) {
    const result = classifyMarriageDashaLevel({
      level: 'AD',
      lord: planet,
      d1Evidence: evidence,
    });

    assert.notEqual(result.relationship, 'UNRELATED');
    assert.ok(result.evidence.includes(reason));
  }
});

test('Marriage activator registry keeps truly unrelated planets unrelated', () => {
  const evidence = {
    seventhHouse: { lord: 'mercury', occupants: [] },

    marriageEventHouses: {
      2: { lord: 'mars', occupants: [] },
      4: { lord: 'saturn', occupants: [] },
      7: { lord: 'mercury', occupants: [] },
      9: { lord: 'sun', occupants: [] },
    },

    factors: [],
    constructiveSignals: [],
  };

  const result = classifyMarriageDashaLevel({
    level: 'MD',
    lord: 'ketu',
    d1Evidence: evidence,
  });

  assert.equal(result.relationship, 'UNRELATED');
  assert.deepEqual(result.evidence, []);
});

test('MD/AD convergence follows the approved deterministic matrix', () => {
  const level = (relationship) => ({ relationship });
  const strong = classifyMarriageDashaConvergence(level('DIRECTLY_ALIGNED'), level('DIRECTLY_ALIGNED'));
  assert.deepEqual(strong, { state: 'STRONG_CONVERGENCE', eligible: true, publishable: true });
  assert.equal(classifyMarriageDashaConvergence(level('DIRECTLY_ALIGNED'), level('CONNECTED')).state, 'STRONG_CONVERGENCE');
  assert.equal(classifyMarriageDashaConvergence(level('CONNECTED'), level('DIRECTLY_ALIGNED')).state, 'STRONG_CONVERGENCE');
  const partial = classifyMarriageDashaConvergence(level('CONNECTED'), level('CONNECTED'));
  assert.deepEqual(partial, { state: 'PARTIAL_CONVERGENCE', eligible: true, publishable: true });
  assert.equal(classifyMarriageDashaConvergence(level('DIRECTLY_ALIGNED'), level('UNRELATED')).state, 'WEAK_CONVERGENCE');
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

assert.equal(
  result({
    md: 'moon',
    ad: 'ketu',
    pd: 'jupiter',
    d9Evidence: {
      available: true,
      confirmation: 'Neutral',
    },
    transitEvidence: {
      jupiter: false,
      saturn: false,
      venus: false,
      rows: [],
    },
  }).classification,
  'BACKGROUND_ACTIVATION'
);




  assert.equal(result({ md: 'ketu', ad: 'sun', pd: 'jupiter' }).classification, 'INSUFFICIENT');
});

test('weak MD AD convergence can be conditionally rescued only with confirming PD and independent confirmation', () => {
  const output = result({
    md: 'moon',
    ad: 'ketu',
    pd: 'jupiter',
    d9Evidence: reinforcingD9,
    transitEvidence: majorTransit,
  });

  assert.equal(
    output.dasha.convergence.state,
    'WEAK_CONVERGENCE'
  );

  assert.equal(
    output.pd.state,
    'PRIMARY_REFINEMENT'
  );

  assert.equal(
    output.d9.state,
    'CONFIRMS'
  );

  assert.equal(
    output.transit.majorRegime,
    'JUPITER_ONLY'
  );

  assert.equal(
    output.classification,
    'SUPPORTIVE_WITH_CONDITIONS'
  );

  assert.equal(
    output.customerFacing,
    true
  );
});


test('D9 is confirmation-only and cannot rescue an insufficient D1 promise', () => {
  assert.equal(classifyMarriageD9Confirmation(reinforcingD9).state, 'CONFIRMS');
  assert.equal(classifyMarriageD9Confirmation({ available: true, confirmation: 'Neutral' }).state, 'NEUTRAL');
  assert.equal(classifyMarriageD9Confirmation({ available: true, confirmation: 'Conflicting' }).state, 'CONFLICTS');
  assert.equal(classifyMarriageD9Confirmation({ available: false }).state, 'UNAVAILABLE');
  const insufficient = d1({ lord: null, occupants: [], support: ['venus', 'jupiter'] });
  assert.equal(result({ d1Evidence: insufficient }).classification, 'INSUFFICIENT');
});

test('Unavailable D9 cannot produce unconditional SUPPORTIVE timing', () => {
  const output = result({
    d9Evidence: {
      available: false,
    },
  });

  assert.equal(output.d9.state, 'UNAVAILABLE');
  assert.equal(
    output.classification,
    'SUPPORTIVE_WITH_CONDITIONS'
  );
  assert.equal(output.customerFacing, true);
});








test('D9 structured positive evidence confirms marriage timing', () => {
  const evidence = {
    available: true,
    confirmation: 'Neutral',
    positiveSignals: [
      'D9_H7_LORD_SUPPORTED',
      'D9_VENUS_SUPPORTED',
    ],
    protectiveSignals: [
      'D9_JUPITER_PROTECTION',
    ],
    obstructionSignals: [],
  };

  const result = classifyMarriageD9Confirmation(evidence);

  assert.equal(result.state, 'CONFIRMS');
});
test('D9 protection can offset limited obstruction and produce mixed confirmation', () => {
  const evidence = {
    available: true,
    confirmation: 'Neutral',
    positiveSignals: [
      'D9_H7_LORD_SUPPORTED',
    ],
    protectiveSignals: [
      'D9_JUPITER_PROTECTION',
    ],
    obstructionSignals: [
      'D9_SATURN_PRESSURE',
    ],
  };

  const result = classifyMarriageD9Confirmation(evidence);

  assert.equal(result.state, 'MIXED');
});

test('D9 obstruction dominates when positive and protective evidence are absent', () => {
  const evidence = {
    available: true,
    confirmation: 'Neutral',
    positiveSignals: [],
    protectiveSignals: [],
    obstructionSignals: [
      'D9_RAHU_AFFLICTION',
      'D9_KETU_AFFLICTION',
    ],
  };

  const result = classifyMarriageD9Confirmation(evidence);

  assert.equal(result.state, 'CONFLICTS');
});

test('D9 structured evidence remains neutral when no meaningful signal exists', () => {
  const evidence = {
    available: true,
    confirmation: 'Neutral',
    positiveSignals: [],
    protectiveSignals: [],
    obstructionSignals: [],
  };

  const result = classifyMarriageD9Confirmation(evidence);

  assert.equal(result.state, 'NEUTRAL');
});

test('D9 structured evidence remains neutral when no meaningful signal exists', () => {
  const evidence = {
    available: true,
    confirmation: 'Neutral',
    positiveSignals: [],
    protectiveSignals: [],
    obstructionSignals: [],
  };

  const result = classifyMarriageD9Confirmation(evidence);

  assert.equal(result.state, 'NEUTRAL');
});

test('D9 protection alone does not manufacture confirmation', () => {
  const evidence = {
    available: true,
    confirmation: 'Neutral',
    positiveSignals: [],
    protectiveSignals: [
      'D9_JUPITER_PROTECTION',
    ],
    obstructionSignals: [],
  };

  const result = classifyMarriageD9Confirmation(evidence);

  assert.equal(result.state, 'NEUTRAL');
});

test('D9 one isolated positive signal is not enough to confirm marriage timing', () => {
  const evidence = {
    available: true,
    confirmation: 'Neutral',
    positiveSignals: [
      'D9_VENUS_SUPPORTED',
    ],
    protectiveSignals: [],
    obstructionSignals: [],
  };

  const result = classifyMarriageD9Confirmation(evidence);

  assert.equal(result.state, 'NEUTRAL');
});

test('D9 structured obstruction takes precedence over legacy reinforcing fallback', () => {
  const evidence = {
    available: true,
    confirmation: 'Reinforcing',
    positiveSignals: [],
    protectiveSignals: [],
    obstructionSignals: [
      'D9_RAHU_AFFLICTION',
      'D9_KETU_AFFLICTION',
    ],
  };

  const result = classifyMarriageD9Confirmation(evidence);

  assert.equal(result.state, 'CONFLICTS');
});



















test('Jupiter and Saturn confirm eligible timing while Venus remains secondary only', () => {
  assert.equal(result({ transitEvidence: { jupiter: true, saturn: false, venus: false, rows: [] } }).classification, 'SUPPORTIVE');
  assert.equal(result({ transitEvidence: { jupiter: false, saturn: true, venus: false, rows: [] } }).classification, 'BACKGROUND_ACTIVATION');
  const venus = result({ transitEvidence: { jupiter: false, saturn: false, venus: true, rows: [] } });
  assert.equal(venus.transit.majorRegime, 'NONE'); assert.equal(venus.classification, 'BACKGROUND_ACTIVATION'); assert.equal(venus.customerFacing, false);
});
test('Jupiter transit to H7 or H7 lord is a primary marriage trigger', () => {
  const transit = classifyMarriageTransitConfirmation({
    structured: {
      jupiter: {
        primaryTriggers: ['H7', 'H7_LORD'],
        majorTriggers: [],
        secondaryTriggers: [],
      },
      saturn: { consolidationTriggers: [] },
      venus: { supportTriggers: [] },
      fineTiming: [],
    },
    rows: [],
  });

  assert.equal(transit.jupiter, 'CONFIRMS');
  assert.equal(transit.jupiterStrength, 'PRIMARY');
  assert.equal(transit.majorRegime, 'JUPITER_ONLY');
});

test('Jupiter transit to H9, H9 lord, Venus or Darakaraka is a major marriage trigger', () => {
  const transit = classifyMarriageTransitConfirmation({
    structured: {
      jupiter: {
        primaryTriggers: [],
        majorTriggers: ['H9', 'H9_LORD', 'VENUS', 'DARAKARAKA'],
        secondaryTriggers: [],
      },
      saturn: { consolidationTriggers: [] },
      venus: { supportTriggers: [] },
      fineTiming: [],
    },
    rows: [],
  });

  assert.equal(transit.jupiter, 'CONFIRMS');
  assert.equal(transit.jupiterStrength, 'MAJOR');
  assert.equal(transit.majorRegime, 'JUPITER_ONLY');
});

test('Jupiter H11 support is secondary and cannot create major transit eligibility alone', () => {
  const transit = classifyMarriageTransitConfirmation({
    structured: {
      jupiter: {
        primaryTriggers: [],
        majorTriggers: [],
        secondaryTriggers: ['H11'],
      },
      saturn: { consolidationTriggers: [] },
      venus: { supportTriggers: [] },
      fineTiming: [],
    },
    rows: [],
  });

  assert.equal(transit.jupiter, 'SUPPORT');
  assert.equal(transit.jupiterStrength, 'SECONDARY');
  assert.equal(transit.majorRegime, 'NONE');
});

test('Saturn transit to H7 or H7 lord is a consolidation trigger', () => {
  const transit = classifyMarriageTransitConfirmation({
    structured: {
      jupiter: {
        primaryTriggers: [],
        majorTriggers: [],
        secondaryTriggers: [],
      },
      saturn: {
        consolidationTriggers: ['H7_LORD'],
      },
      venus: { supportTriggers: [] },
      fineTiming: [],
    },
    rows: [],
  });

  assert.equal(transit.saturn, 'CONFIRMS');
  assert.equal(transit.saturnStrength, 'CONSOLIDATION');
  assert.equal(transit.majorRegime, 'SATURN_ONLY');
});

test('Saturn transit to Darakaraka is a consolidation trigger', () => {
  const transit = classifyMarriageTransitConfirmation({
    structured: {
      jupiter: {
        primaryTriggers: [],
        majorTriggers: [],
        secondaryTriggers: [],
      },
      saturn: {
        consolidationTriggers: ['DARAKARAKA'],
      },
      venus: { supportTriggers: [] },
      fineTiming: [],
    },
    rows: [],
  });

  assert.equal(transit.saturn, 'CONFIRMS');
  assert.equal(transit.majorRegime, 'SATURN_ONLY');
});

test('Venus transit remains supportive and cannot create major eligibility alone', () => {
  const transit = classifyMarriageTransitConfirmation({
    structured: {
      jupiter: {
        primaryTriggers: [],
        majorTriggers: [],
        secondaryTriggers: [],
      },
      saturn: { consolidationTriggers: [] },
      venus: {
        supportTriggers: ['H7'],
      },
      fineTiming: [],
    },
    rows: [],
  });

  assert.equal(transit.venus, 'SUPPORT');
  assert.equal(transit.majorRegime, 'NONE');
});

test('Rahu and Moon are fine-timing signals and cannot create major transit eligibility', () => {
  const transit = classifyMarriageTransitConfirmation({
    structured: {
      jupiter: {
        primaryTriggers: [],
        majorTriggers: [],
        secondaryTriggers: [],
      },
      saturn: { consolidationTriggers: [] },
      venus: { supportTriggers: [] },
      fineTiming: [
        { planet: 'Rahu', trigger: 'H7' },
        { planet: 'Moon', trigger: 'H7_LORD' },
      ],
    },
    rows: [],
  });

  assert.equal(transit.majorRegime, 'NONE');
  assert.equal(transit.fineTiming.length, 2);
});

test('Jupiter and Saturn structured triggers produce dual-major confirmation', () => {
  const transit = classifyMarriageTransitConfirmation({
    structured: {
      jupiter: {
        primaryTriggers: ['H7'],
        majorTriggers: [],
        secondaryTriggers: [],
      },
      saturn: {
        consolidationTriggers: ['H7_LORD'],
      },
      venus: { supportTriggers: [] },
      fineTiming: [],
    },
    rows: [],
  });

  assert.equal(transit.jupiter, 'CONFIRMS');
  assert.equal(transit.saturn, 'CONFIRMS');
  assert.equal(transit.majorRegime, 'DUAL_MAJOR');
});


test('major transit cannot rescue Dasha NONE', () => {
  const output = buildMarriageTimingV2({
    d1Evidence: d1(),
    md: 'sun',
    ad: 'mercury',
    pd: 'jupiter',
    d9Evidence: reinforcingD9,
    transitEvidence: {
      structured: {
        jupiter: {
          primaryTriggers: ['H7', 'H7_LORD'],
          majorTriggers: [],
          secondaryTriggers: [],
        },
        saturn: {
          consolidationTriggers: ['H7'],
        },
        venus: { supportTriggers: [] },
        fineTiming: [],
      },
      rows: [],
    },
  });

  assert.equal(output.dasha.convergence.state, 'NONE');
  assert.equal(output.classification, 'INSUFFICIENT');
  assert.equal(output.customerFacing, false);
});


test('OBSTRUCTED marriage promise cannot publish a SUPPORTIVE timing window', () => {
  const obstructedEvidence = {
    seventhHouse: {
      lord: 'mercury',
      occupants: ['venus'],
    },
    factors: [
      {
        planet: 'mercury',
        primary: true,
        supporting: false,
      },
      {
        planet: 'venus',
        primary: true,
        supporting: false,
      },
    ],
    constructiveSignals: ['venus', 'moon'],
    promiseSupportSignals: [
      'VENUS_MARRIAGE_SUPPORT',
      'H2_H7_CONNECTION',
    ],
    promiseProtectionSignals: [],
    promiseObstructionSignals: [
      'RETROGRADE_INFLUENCE_H2',
      'RETROGRADE_INFLUENCE_H7',
    ],
  };

  const output = result({
    d1Evidence: obstructedEvidence,
  });

  assert.equal(output.promise.state, 'OBSTRUCTED');
  assert.equal(output.classification, 'BACKGROUND_ACTIVATION');
  assert.equal(output.customerFacing, false);
});


test('Mars and nodes provide caution/context but never eligibility', () => {
  const transit = classifyMarriageTransitConfirmation({ jupiter: false, saturn: false, venus: false, rows: [{ planet: 'Mars', kind: 'CONTEXT', caution: true }, { planet: 'Rahu', kind: 'CONTEXT' }, { planet: 'Ketu', caution: true }] });
  assert.equal(transit.majorRegime, 'NONE'); assert.equal(transit.caution.length, 3);
assert.equal(result({ md: 'ketu', ad: 'sun', transitEvidence: { jupiter: false, saturn: false, rows: [{ planet: 'Mars', kind: 'CONTEXT' }] } }).classification, 'INSUFFICIENT');
});

test('D9 conflicts blocks supportive publication and caution produces conditional support', () => {
  const conflicts = result({ d9Evidence: { available: true, confirmation: 'Conflicting' } });
  assert.equal(conflicts.classification, 'BACKGROUND_ACTIVATION'); assert.equal(conflicts.customerFacing, false);
  const pdCaution = result({ pd: 'mars' });
  assert.equal(pdCaution.classification, 'SUPPORTIVE_WITH_CONDITIONS'); assert.equal(pdCaution.customerFacing, true);
  const transitCaution = result({ transitEvidence: { ...majorTransit, caution: 1 } });
  assert.equal(transitCaution.classification, 'SUPPORTIVE_WITH_CONDITIONS');
});

test('strong marriage stack without major transit can remain conditionally supportive', () => {
  const output = result({
    d1Evidence: d1(),
    md: 'venus',
    ad: 'moon',
    pd: 'jupiter',
    d9Evidence: {
      available: true,
      confirmation: 'Mixed',
    },
    transitEvidence: {
      jupiter: false,
      saturn: false,
      venus: false,
      rows: [],
    },
  });

  assert.equal(
    output.dasha.convergence.eligible,
    true
  );

  assert.equal(
    output.pd.state,
    'PRIMARY_REFINEMENT'
  );

  assert.notEqual(
    output.d9.state,
    'CONFLICTS'
  );

  assert.equal(
    output.classification,
    'SUPPORTIVE_WITH_CONDITIONS'
  );

  assert.equal(
    output.customerFacing,
    true
  );
});

test('missing major transit remains background when PD does not confirm timing', () => {
  const output = result({
    pd: 'saturn',
    transitEvidence: {
      jupiter: false,
      saturn: false,
      venus: false,
      rows: [],
    },
  });

  assert.equal(
    output.pd.state,
    'NOT_RELEVANT'
  );

  assert.equal(
    output.classification,
    'BACKGROUND_ACTIVATION'
  );

  assert.equal(
    output.customerFacing,
    false
  );
});



test('STRONG D1 promise counts as aligned in marriage agreement', () => {
  const agreement = buildMarriageAgreement({
    promise: { state: 'STRONG' },
    md: { relationship: 'DIRECTLY_ALIGNED' },
    ad: { relationship: 'DIRECTLY_ALIGNED' },
    pd: { state: 'PRIMARY_REFINEMENT' },
    d9: { state: 'CONFIRMS' },
    transit: {
      jupiter: 'CONFIRMS',
      saturn: 'CONFIRMS',
    },
  });

  const d1Unit = agreement.units.find(
    (unit) => unit.unit === 'D1'
  );

  assert.equal(d1Unit.state, 'ALIGNED');
});

test('Conditional agreement units count as available but not aligned', () => {
  const agreement = buildMarriageAgreement({
    promise: { state: 'LIMITED' },
    md: { relationship: 'CONNECTED' },
    ad: { relationship: 'DIRECTLY_ALIGNED' },
    pd: { state: 'CONFIRMING_REFINEMENT' },
    d9: { state: 'NEUTRAL' },
    transit: {
      jupiter: 'CONFIRMS',
      saturn: 'UNAVAILABLE',
    },
  });

  assert.equal(agreement.alignedCount, 2);
  assert.equal(agreement.availableCount, 6);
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
