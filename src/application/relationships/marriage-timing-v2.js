'use strict';

const AUTHORITY = 'SHADOW';
const RULESET_ID = 'marriage-timing-v2-shadow-1';
const DIRECT = 'DIRECTLY_ALIGNED';
const CONNECTED = 'CONNECTED';
const UNRELATED = 'UNRELATED';
const UNAVAILABLE = 'UNAVAILABLE';

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }
  return value;
}

function planetId(value) {
  if (value && typeof value === 'object') {
    return planetId(value.id || value.name);
  }

  return String(value || '')
    .trim()
    .toLowerCase();
}






function buildMarriagePromise(d1Evidence) {
  if (
    !d1Evidence ||
    typeof d1Evidence !== 'object'
  ) {
    return freeze({
      state: 'INSUFFICIENT_EVIDENCE',
      evidence: freeze([]),
      support: freeze([]),
      protection: freeze([]),
      obstruction: freeze([]),
    });
  }

  const seventh =
    d1Evidence.seventhHouse || {};

  const lord = planetId(seventh.lord);

  const occupants = [
    ...new Set(
      (seventh.occupants || [])
        .map(planetId)
        .filter(Boolean)
    ),
  ];

  const directFactors =
    (d1Evidence.factors || [])
      .filter(
        (factor) =>
          factor &&
          factor.primary === true
      )
      .map((factor) =>
        planetId(factor.planet)
      )
      .filter(Boolean);

  const evidence = [];

  if (lord) {
    evidence.push(
      freeze({
        type: 'H7_LORD',
        planet: lord,
      })
    );
  }

  for (const planet of occupants) {
    evidence.push(
      freeze({
        type: 'H7_OCCUPANT',
        planet,
      })
    );
  }

  for (const planet of directFactors) {
    if (
      planet !== lord &&
      !occupants.includes(planet)
    ) {
      evidence.push(
        freeze({
          type: 'DIRECT_H7_LINK',
          planet,
        })
      );
    }
  }

  const legacySupport =
    (d1Evidence.factors || [])
      .filter(
        (factor) =>
          factor &&
          factor.supporting === true
      )
      .map((factor) =>
        freeze({
          type: 'RELATIONSHIP_SUPPORT',
          planet: planetId(
            factor.planet
          ),
        })
      )
      .filter((item) => item.planet);

  const explicitSupport = [
    ...new Set(
      (
        d1Evidence.promiseSupportSignals ||
        []
      ).filter(Boolean)
    ),
  ].map((type) =>
    freeze({ type })
  );

  const protection = [
    ...new Set(
      (
        d1Evidence.promiseProtectionSignals ||
        []
      ).filter(Boolean)
    ),
  ].map((type) =>
    freeze({ type })
  );

  const obstruction = [
    ...new Set(
      (
        d1Evidence.promiseObstructionSignals ||
        []
      ).filter(Boolean)
    ),
  ].map((type) =>
    freeze({ type })
  );

  const support = [
    ...legacySupport,
    ...explicitSupport,
  ];

  const hasLord = evidence.some(
    (item) => item.type === 'H7_LORD'
  );

  const additionalDirect =
    evidence.some(
      (item) =>
        item.type !== 'H7_LORD'
    );

  const obstructionTypes =
    obstruction.map((item) => item.type);

  const affectsH2 =
    obstructionTypes.some(
      (type) =>
        type.includes('H2') ||
        type.includes('SECOND')
    );

  const affectsH7 =
    obstructionTypes.some(
      (type) =>
        type.includes('H7') ||
        type.includes('SEVENTH')
    );

  /*
   * Repeated structural obstruction across
   * both the family-formation axis (H2)
   * and marriage axis (H7) is required
   * before escalating to OBSTRUCTED.
   *
   * One isolated Saturn/retrograde signal
   * remains a delay/caution modifier.
   */
  const structurallyObstructed =
    affectsH2 &&
    affectsH7 &&
    obstruction.length >= 2;

  let state;

  if (!hasLord && !evidence.length) {
    state = 'INSUFFICIENT_EVIDENCE';
  } else if (structurallyObstructed) {
    state = 'OBSTRUCTED';
  } else if (
    hasLord &&
   explicitSupport.length >= 2
  ) {
    state = 'STRONG';
  } else if (
    hasLord &&
    (
      additionalDirect ||
     explicitSupport.length >= 1
    )
  ) {
    state = 'MODERATE';
  } else {
    state = 'LIMITED';
  }

  return freeze({
    state,
    evidence: freeze(evidence),
    support: freeze(support),
    protection: freeze(protection),
    obstruction: freeze(obstruction),
  });
}
function relationshipForLord(d1Evidence, lord) {
  const planet = planetId(lord);
  if (!planet) return freeze({ relationship: UNAVAILABLE, evidence: freeze([]) });
  const seventh = d1Evidence && d1Evidence.seventhHouse || {};
  const seventhLord = planetId(seventh.lord);
  const occupants = (seventh.occupants || []).map(planetId);
  const factor = (d1Evidence && d1Evidence.factors || []).find((item) => planetId(item && item.planet) === planet);
  const directEvidence = [];
  if (planet === seventhLord) directEvidence.push('H7_LORD');
  if (occupants.includes(planet)) directEvidence.push('H7_OCCUPANT');
  if (factor && factor.primary === true) directEvidence.push('DIRECT_H7_LINK');
  if (directEvidence.length) return freeze({ relationship: DIRECT, evidence: freeze([...new Set(directEvidence)]) });
const marriageEventHouses =
  d1Evidence && d1Evidence.marriageEventHouses || {};

const eventHouseEvidence = [];

for (const house of [2, 4, 9]) {
  const houseEvidence =
    marriageEventHouses[house] ||
    marriageEventHouses[String(house)] ||
    {};

  const houseLord = planetId(houseEvidence.lord);

  const houseOccupants =
    (houseEvidence.occupants || [])
      .map(planetId)
      .filter(Boolean);

  if (planet === houseLord) {
    eventHouseEvidence.push(`H${house}_LORD`);
  }

  if (houseOccupants.includes(planet)) {
    eventHouseEvidence.push(`H${house}_OCCUPANT`);
  }
}

if (eventHouseEvidence.length) {
  return freeze({
    relationship: CONNECTED,
    evidence: freeze([...new Set(eventHouseEvidence)])
  });
}
const marriageKarakas =
  (d1Evidence && d1Evidence.marriageKarakas || [])
    .map(planetId)
    .filter(Boolean);

if (marriageKarakas.includes(planet)) {
  return freeze({
    relationship: CONNECTED,
    evidence: freeze(['MARRIAGE_KARAKA'])
  });
}

const darakaraka =
  planetId(d1Evidence && d1Evidence.darakaraka);

if (darakaraka && planet === darakaraka) {
  return freeze({
    relationship: CONNECTED,
    evidence: freeze(['DARAKARAKA'])
  });
}









  const connectedEvidence = [];
  if ((d1Evidence && d1Evidence.constructiveSignals || []).map(planetId).includes(planet)) connectedEvidence.push('EXISTING_CONSTRUCTIVE_SIGNAL');
  if (connectedEvidence.length) return freeze({ relationship: CONNECTED, evidence: freeze([...new Set(connectedEvidence)]) });
  return freeze({ relationship: UNRELATED, evidence: freeze([]), caution: Boolean(factor && factor.context === true) });
}

function classifyMarriageDashaLevel({ level, lord, d1Evidence } = {}) {
  if (!['MD', 'AD'].includes(level)) throw new TypeError('INVALID_MARRIAGE_DASHA_LEVEL');
  const classified = relationshipForLord(d1Evidence, lord);
const planet = planetId(lord);

const eventLordRelationships =
  d1Evidence &&
  d1Evidence.marriageEventLordRelationships &&
  d1Evidence.marriageEventLordRelationships[planet] || [];

const relationshipReasons = [];

for (const item of eventLordRelationships) {
  if (!item) continue;

  if (item.type === 'CONJUNCTION') {
    relationshipReasons.push('CONJUNCT_MARRIAGE_EVENT_LORD');
  }

  if (item.type === 'ASPECT') {
    relationshipReasons.push('ASPECT_MARRIAGE_EVENT_LORD');
  }

  if (item.type === 'DISPOSITOR') {
    relationshipReasons.push('DISPOSITOR_OF_MARRIAGE_FACTOR');
  }
}

if (classified.relationship === UNRELATED && relationshipReasons.length) {
  return freeze({
    level,
    lord: planet,
    relationship: CONNECTED,
    evidence: freeze([...new Set(relationshipReasons)])
  });
}


const d9MarriageActivators =
  d1Evidence &&
  d1Evidence.d9MarriageActivators &&
  d1Evidence.d9MarriageActivators[planet] || [];

const d9Reasons = d9MarriageActivators
  .map((item) => item && item.type)
  .filter(Boolean);

if (classified.relationship === UNRELATED && d9Reasons.length) {
  return freeze({
    level,
    lord: planet,
    relationship: CONNECTED,
    evidence: freeze([...new Set(d9Reasons)])
  });
}







  return freeze({ level, lord: planetId(lord) || null, relationship: classified.relationship, evidence: classified.evidence });
}

function classifyMarriageDashaConvergence(md, ad) {
  const left = md && md.relationship || UNAVAILABLE;
  const right = ad && ad.relationship || UNAVAILABLE;
  let state;
  if (left === UNAVAILABLE || right === UNAVAILABLE) state = 'UNAVAILABLE';
  else if ((left === DIRECT && [DIRECT, CONNECTED].includes(right)) || (right === DIRECT && left === CONNECTED)) state = 'STRONG_CONVERGENCE';
  else if (left === CONNECTED && right === CONNECTED) state = 'PARTIAL_CONVERGENCE';
else if (
  (left === CONNECTED && right === UNRELATED) ||
  (left === UNRELATED && right === CONNECTED) ||
  (left === DIRECT && right === UNRELATED) ||
  (left === UNRELATED && right === DIRECT)
) state = 'WEAK_CONVERGENCE';


  else state = 'NONE';
  const eligible = ['STRONG_CONVERGENCE', 'PARTIAL_CONVERGENCE'].includes(state);
  return freeze({ state, eligible, publishable: eligible });
}

function classifyMarriagePdRefinement({ lord, d1Evidence } = {}) {
  const classified = relationshipForLord(d1Evidence, lord);
  const state = classified.relationship === UNAVAILABLE ? 'UNAVAILABLE'
    : classified.relationship === DIRECT ? 'PRIMARY_REFINEMENT'
      : classified.relationship === CONNECTED ? 'CONFIRMING_REFINEMENT'
        : classified.caution ? 'CAUTION' : 'NOT_RELEVANT';
  return freeze({ lord: planetId(lord) || null, state, evidence: classified.evidence });
}
function classifyMarriageD9Confirmation(d9Evidence) {
  if (!d9Evidence || d9Evidence.available === false) {
    return freeze({ state: 'UNAVAILABLE' });
  }

  const hasStructuredEvidence =
    Array.isArray(d9Evidence.positiveSignals) ||
    Array.isArray(d9Evidence.protectiveSignals) ||
    Array.isArray(d9Evidence.obstructionSignals);

  if (hasStructuredEvidence) {
    const positiveSignals = Array.isArray(d9Evidence.positiveSignals)
      ? d9Evidence.positiveSignals.filter(Boolean)
      : [];

    const protectiveSignals = Array.isArray(d9Evidence.protectiveSignals)
      ? d9Evidence.protectiveSignals.filter(Boolean)
      : [];

    const obstructionSignals = Array.isArray(d9Evidence.obstructionSignals)
      ? d9Evidence.obstructionSignals.filter(Boolean)
      : [];

    const positiveCount = positiveSignals.length;
    const protectiveCount = protectiveSignals.length;
    const obstructionCount = obstructionSignals.length;

    if (obstructionCount > 0 && (positiveCount > 0 || protectiveCount > 0)) {
      return freeze({
        state: 'MIXED',
        positiveSignals: freeze(positiveSignals),
        protectiveSignals: freeze(protectiveSignals),
        obstructionSignals: freeze(obstructionSignals),
      });
    }

    if (obstructionCount > 0) {
      return freeze({
        state: 'CONFLICTS',
        positiveSignals: freeze(positiveSignals),
        protectiveSignals: freeze(protectiveSignals),
        obstructionSignals: freeze(obstructionSignals),
      });
    }

    if (
      positiveCount >= 2 ||
      (positiveCount >= 1 && protectiveCount >= 1)
    ) {
      return freeze({
        state: 'CONFIRMS',
        positiveSignals: freeze(positiveSignals),
        protectiveSignals: freeze(protectiveSignals),
        obstructionSignals: freeze(obstructionSignals),
      });
    }

    return freeze({
      state: 'NEUTRAL',
      positiveSignals: freeze(positiveSignals),
      protectiveSignals: freeze(protectiveSignals),
      obstructionSignals: freeze(obstructionSignals),
    });
  }

  const existing = d9Evidence.confirmation;

  if (existing === 'Reinforcing') return freeze({ state: 'CONFIRMS' });
  if (existing === 'Conflicting') return freeze({ state: 'CONFLICTS' });
  if (existing === 'Mixed') return freeze({ state: 'MIXED' });

  const foundation = d9Evidence.foundation && d9Evidence.foundation.state;

  if (foundation === 'CONSTRUCTIVE') return freeze({ state: 'CONFIRMS' });
  if (foundation === 'WEAK') return freeze({ state: 'CONFLICTS' });

  return freeze({ state: 'NEUTRAL' });
}

function classifyMarriageTransitConfirmation(transitEvidence) {
  if (!transitEvidence || typeof transitEvidence !== 'object') {
    return freeze({
      jupiter: 'UNAVAILABLE',
      jupiterStrength: 'UNAVAILABLE',
      saturn: 'UNAVAILABLE',
      saturnStrength: 'UNAVAILABLE',
      venus: 'UNAVAILABLE',
      majorRegime: 'UNAVAILABLE',
      fineTiming: freeze([]),
      caution: freeze([]),
    });
  }

  const structured =
    transitEvidence.structured &&
    typeof transitEvidence.structured === 'object'
      ? transitEvidence.structured
      : null;

  if (structured) {
    const jupiterData = structured.jupiter || {};
    const saturnData = structured.saturn || {};
    const venusData = structured.venus || {};

    const primaryTriggers = Array.isArray(jupiterData.primaryTriggers)
      ? jupiterData.primaryTriggers.filter(Boolean)
      : [];

    const majorTriggers = Array.isArray(jupiterData.majorTriggers)
      ? jupiterData.majorTriggers.filter(Boolean)
      : [];

    const secondaryTriggers = Array.isArray(jupiterData.secondaryTriggers)
      ? jupiterData.secondaryTriggers.filter(Boolean)
      : [];

    const saturnTriggers = Array.isArray(saturnData.consolidationTriggers)
      ? saturnData.consolidationTriggers.filter(Boolean)
      : [];

    const venusTriggers = Array.isArray(venusData.supportTriggers)
      ? venusData.supportTriggers.filter(Boolean)
      : [];

    const fineTiming = Array.isArray(structured.fineTiming)
      ? structured.fineTiming.filter(Boolean).map((item) => freeze({ ...item }))
      : [];

    let jupiter;
    let jupiterStrength;

    if (primaryTriggers.length) {
      jupiter = 'CONFIRMS';
      jupiterStrength = 'PRIMARY';
    } else if (majorTriggers.length) {
      jupiter = 'CONFIRMS';
      jupiterStrength = 'MAJOR';
    } else if (secondaryTriggers.length) {
      jupiter = 'SUPPORT';
      jupiterStrength = 'SECONDARY';
    } else {
      jupiter = 'NOT_CONFIRMED';
      jupiterStrength = 'NONE';
    }

    const saturn = saturnTriggers.length
      ? 'CONFIRMS'
      : 'NOT_CONFIRMED';

    const saturnStrength = saturnTriggers.length
      ? 'CONSOLIDATION'
      : 'NONE';

    const venus = venusTriggers.length
      ? 'SUPPORT'
      : 'NEUTRAL';

    const jupiterMajor = jupiter === 'CONFIRMS';
    const saturnMajor = saturn === 'CONFIRMS';

    const caution = (transitEvidence.rows || [])
      .filter(
        (row) =>
          row &&
          ['Mars', 'Rahu', 'Ketu'].includes(row.planet) &&
          (row.caution === true || row.kind === 'CONTEXT')
      )
      .map((row) =>
        freeze({
          planet: row.planet,
          kind: row.kind || 'CONTEXT',
        })
      );

    if (!caution.length && Number(transitEvidence.caution) > 0) {
      caution.push(
        freeze({
          planet: null,
          kind: 'CONTEXT',
        })
      );
    }

    return freeze({
      jupiter,
      jupiterStrength,
      jupiterTriggers: freeze({
        primary: freeze(primaryTriggers),
        major: freeze(majorTriggers),
        secondary: freeze(secondaryTriggers),
      }),
      saturn,
      saturnStrength,
      saturnTriggers: freeze(saturnTriggers),
      venus,
      venusTriggers: freeze(venusTriggers),
      fineTiming: freeze(fineTiming),
      majorRegime:
        jupiterMajor && saturnMajor
          ? 'DUAL_MAJOR'
          : jupiterMajor
            ? 'JUPITER_ONLY'
            : saturnMajor
              ? 'SATURN_ONLY'
              : 'NONE',
      caution: freeze(caution),
    });
  }

  // Legacy fallback for existing V1-style transit evidence.
  const jupiter = transitEvidence.jupiter === true;
  const saturn = transitEvidence.saturn === true;
  const venus = transitEvidence.venus === true;

  const caution = (transitEvidence.rows || [])
    .filter(
      (row) =>
        row &&
        ['Mars', 'Rahu', 'Ketu'].includes(row.planet) &&
        (row.caution === true || row.kind === 'CONTEXT')
    )
    .map((row) =>
      freeze({
        planet: row.planet,
        kind: row.kind || 'CONTEXT',
      })
    );

  if (!caution.length && Number(transitEvidence.caution) > 0) {
    caution.push(
      freeze({
        planet: null,
        kind: 'CONTEXT',
      })
    );
  }

  return freeze({
    jupiter: jupiter ? 'CONFIRMS' : 'NOT_CONFIRMED',
    jupiterStrength: jupiter ? 'LEGACY_MAJOR' : 'NONE',
    saturn: saturn ? 'CONFIRMS' : 'NOT_CONFIRMED',
    saturnStrength: saturn ? 'LEGACY_CONSOLIDATION' : 'NONE',
    venus: venus ? 'SUPPORT' : 'NEUTRAL',
    majorRegime:
      jupiter && saturn
        ? 'DUAL_MAJOR'
        : jupiter
          ? 'JUPITER_ONLY'
          : saturn
            ? 'SATURN_ONLY'
            : 'NONE',
    fineTiming: freeze([]),
    caution: freeze(caution),
  });
}


function agreementState(value, aligned, conditional = []) {
  if (value == null || value === UNAVAILABLE || value === 'UNAVAILABLE') return 'UNAVAILABLE';
  if (aligned.includes(value)) return 'ALIGNED';
  if (conditional.includes(value)) return 'CONDITIONAL';
  return 'NOT_ALIGNED';
}

function buildMarriageAgreement({ promise, md, ad, pd, d9, transit } = {}) {
  const units = freeze([
    freeze({ unit: 'D1', state: agreementState(promise && promise.state, ['STRONG', 'MODERATE'], ['LIMITED']) }),
    freeze({ unit: 'MD', state: agreementState(md && md.relationship, [DIRECT], [CONNECTED]) }),
    freeze({ unit: 'AD', state: agreementState(ad && ad.relationship, [DIRECT], [CONNECTED]) }),
    freeze({ unit: 'PD', state: agreementState(pd && pd.state, ['PRIMARY_REFINEMENT'], ['CONFIRMING_REFINEMENT', 'CAUTION']) }),
    freeze({ unit: 'D9', state: agreementState(d9 && d9.state, ['CONFIRMS'], ['NEUTRAL', 'MIXED']) }),
    freeze({ unit: 'JUPITER', state: agreementState(transit && transit.jupiter, ['CONFIRMS']) }),
    freeze({ unit: 'SATURN', state: agreementState(transit && transit.saturn, ['CONFIRMS']) }),
  ]);
  return freeze({ units, alignedCount: units.filter((unit) => unit.state === 'ALIGNED').length, availableCount: units.filter((unit) => unit.state !== 'UNAVAILABLE').length });
}

function buildMarriageTimingV2({
  d1Evidence,
  md,
  ad,
  pd,
  d9Evidence,
  transitEvidence,
} = {}) {
  const promise = buildMarriagePromise(d1Evidence);

  const dashaEvidence = freeze({
    ...(d1Evidence || {}),
    d9MarriageActivators:
      d9Evidence &&
      d9Evidence.d9MarriageActivators
        ? d9Evidence.d9MarriageActivators
        : {},
  });

  const mdLevel = classifyMarriageDashaLevel({
    level: 'MD',
    lord: md && (md.lord || md),
    d1Evidence: dashaEvidence,
  });

  const adLevel = classifyMarriageDashaLevel({
    level: 'AD',
    lord: ad && (ad.lord || ad),
    d1Evidence: dashaEvidence,
  });

  const convergence = classifyMarriageDashaConvergence(
    mdLevel,
    adLevel
  );

  const pdResult = classifyMarriagePdRefinement({
    lord: pd && (pd.lord || pd),
    d1Evidence,
  });

  const d9 = classifyMarriageD9Confirmation(
    d9Evidence
  );

  const transit =
    classifyMarriageTransitConfirmation(
      transitEvidence
    );

  const major = [
    'DUAL_MAJOR',
    'JUPITER_ONLY',
  ].includes(transit.majorRegime);

const pdConfirms = [
  'PRIMARY_REFINEMENT',
  'CONFIRMING_REFINEMENT',
].includes(pdResult.state);

const noMajorConditional =
  transit.majorRegime === 'NONE' &&
  transit.venus !== 'SUPPORT' &&
  ['STRONG', 'MODERATE'].includes(
    promise.state
  ) &&
  convergence.eligible === true &&
  pdConfirms &&
  d9.state !== 'CONFLICTS';

const weakConvergenceRescue =
  convergence.state === 'WEAK_CONVERGENCE' &&
  ['STRONG', 'MODERATE'].includes(
    promise.state
  ) &&
  pdConfirms &&
  d9.state !== 'CONFLICTS' &&
  (
    ['DUAL_MAJOR', 'JUPITER_ONLY'].includes(
      transit.majorRegime
    ) ||
    d9.state === 'CONFIRMS'
  );







  const caution =
    pdResult.state === 'CAUTION' ||
    transit.caution.length > 0;

  let classification;
if (
  ['INSUFFICIENT', 'INSUFFICIENT_EVIDENCE'].includes(
    promise.state
  ) ||
  ['NONE', 'UNAVAILABLE'].includes(
    convergence.state
  )
) {
  classification = 'INSUFFICIENT';
} else if (
  ['LIMITED', 'OBSTRUCTED'].includes(promise.state) ||
  (
    convergence.state === 'WEAK_CONVERGENCE' &&
    !weakConvergenceRescue
  ) ||
  (!major && !noMajorConditional && !weakConvergenceRescue) ||
  d9.state === 'CONFLICTS'
) {





    classification =
      'BACKGROUND_ACTIVATION';
  } else if (
    caution ||
 noMajorConditional ||
weakConvergenceRescue ||
['MIXED', 'NEUTRAL', 'UNAVAILABLE'].includes(d9.state)
  ) {
    classification =
      'SUPPORTIVE_WITH_CONDITIONS';
  } else {
    classification = 'SUPPORTIVE';
  }

  const agreement = buildMarriageAgreement({
    promise,
    md: mdLevel,
    ad: adLevel,
    pd: pdResult,
    d9,
    transit,
  });

  return freeze({
    authority: AUTHORITY,
    rulesetId: RULESET_ID,
    promise,
    dasha: freeze({
      md: mdLevel,
      ad: adLevel,
      convergence,
      eligible: convergence.eligible,
    }),
    pd: pdResult,
    d9,
    transit,
    classification,
    customerFacing: [
      'SUPPORTIVE',
      'SUPPORTIVE_WITH_CONDITIONS',
    ].includes(classification),
    agreement,
  });
}






module.exports = {
  MARRIAGE_TIMING_V2_AUTHORITY: AUTHORITY,
  MARRIAGE_TIMING_V2_RULESET_ID: RULESET_ID,
  buildMarriagePromise,
  classifyMarriageDashaLevel,
  classifyMarriageDashaConvergence,
  classifyMarriagePdRefinement,
  classifyMarriageD9Confirmation,
  classifyMarriageTransitConfirmation,
  buildMarriageAgreement,
  buildMarriageTimingV2,
};
