'use strict';

// Relationship & Marriage V1 is evidence-first.  It deliberately describes
// timing support rather than predicting a spouse, marriage, separation, or
// relationship outcome.
const {
  buildMarriageTimingV2,
} = require('./marriage-timing-v2');





const { calculateRashiHouses } = require('../../bhava');
const { calculateGocharSnapshot } = require('../../gochar');
const { calculateVimshottariDasha, SOLAR_RETURN_VIMSHOTTARI_RULESET } = require('../../dasha');
const { calculateChartCoordinates } = require('../divisional-charts/divisional-chart-service');
const { calculateAshtakavargaForLayer2 } = require('../ashtakavarga');
const { classifyLayer1Bodies, canonicalPlanetId } = require('../../jyotish');
const { calculateNatalSameRashiAssociations } = require('../../association');
const { calculateGrahaDrishti } = require('../../drishti');
const { evaluatePlanetaryState } = require('../../dignity');
const { publicHistoricalContext } = require('../life-event-calibration');

const RelationshipIntent = Object.freeze({ RELATIONSHIP_OUTLOOK: 'RELATIONSHIP_OUTLOOK', RELATIONSHIP_STRONGER_WINDOW: 'RELATIONSHIP_STRONGER_WINDOW', MARRIAGE_OUTLOOK: 'MARRIAGE_OUTLOOK' });
const PRIMARY = Object.freeze([7]), SUPPORT = Object.freeze([2, 5, 11]), CONTEXT = Object.freeze([8, 12]);
const WINDOW_STATES = Object.freeze(['Supportive', 'Improving', 'Consolidation']);
const STATE_RANK = Object.freeze({ Supportive: 0, Improving: 1, Consolidation: 2 });
const DAY = 86_400_000, HORIZON = 3 * 365 * DAY;
const RELATIONSHIP_RULESET_VERSION = 'relationship-marriage-rules-v1';
function freeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { Object.freeze(value); Object.values(value).forEach(freeze); } return value; }
function fail(code) { const error = new Error(code); error.code = code; throw error; }
function id(value) { return canonicalPlanetId(value) || String(value || '').toLowerCase(); }
function time(value) { return Date.parse(value); }
function iso(value) { return new Date(value).toISOString(); }
function birthRequest(birth) { return { date: birth.localDate, time: birth.localTime, timezone: birth.timezone, latitude: birth.latitude, longitude: birth.longitude }; }
function transitRequest(instant, birth) { const d = new Date(instant); return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 23), timezone: 'UTC', latitude: birth.latitude, longitude: birth.longitude }; }
function end(period) { return Number(period.endInstant.epochMilliseconds); }
function start(period) { return Number(period.startInstant.epochMilliseconds); }
function lordships(houses) { const map = new Map(); for (const house of houses.houses) { const planet = id(house.rashiHouseLord); map.set(planet, [...(map.get(planet) || []), house.houseNumber]); } return map; }
function placements(houses) { return new Map(houses.planetaryAssignments.map((entry) => [id(entry.body), entry.rashiHouseNumber])); }
function relationshipFactor(houses, planet) {
  const lords = lordships(houses).get(id(planet)) || [], placement = placements(houses).get(id(planet));
  const housesTouched = [...new Set([...lords, ...(placement ? [placement] : [])])].sort((a, b) => a - b);
  return freeze({ planet: id(planet), houses: freeze(housesTouched), primary: housesTouched.includes(7), supporting: housesTouched.some((house) => SUPPORT.includes(house)), context: housesTouched.some((house) => CONTEXT.includes(house)), placementHouse: placement || null, lordships: freeze(lords) });
}
function relatedToSeventh(houses, planet) { const seventhLord = id(houses.houses.find((house) => house.houseNumber === 7).rashiHouseLord), placement = placements(houses); return id(planet) === seventhLord || placement.get(id(planet)) === 7 || placement.get(id(planet)) === placement.get(seventhLord); }

function d1Facts(houses, bodies) {
  if (!bodies) {
    return freeze({
      associations: freeze([]),
      aspects: freeze([]),
      planetaryState: freeze({}),
      marriageEventLordRelationships: freeze({}),
    });
  }

  try {
    const seventhLord = id(
      houses.houses.find((house) => house.houseNumber === 7).rashiHouseLord
    );

    const relevant = new Set([seventhLord, 'venus', 'jupiter']);

    const allAssociations =
      calculateNatalSameRashiAssociations({ bodies }).associations;

    const allAspects =
      calculateGrahaDrishti({ bodies, houses }).rashiAspects;

    const associations = allAssociations.filter((item) =>
      item.pair.some((planet) => relevant.has(id(planet)))
    );

const aspects = allAspects.filter(
  (item) =>
    [2, 7].includes(item.targetHouseNumber) ||
    relevant.has(id(item.fromBody)) ||
    item.targetBodies.some((body) =>
      relevant.has(id(body.body))
    )
);

const allStates = evaluatePlanetaryState({ bodies }).bodies;

/*
 * Keep planetary state for all natal planets.
 * Retrograde influence on H2/H7 can come from
 * a planet outside the H7/Venus/Jupiter subset.
 */
const planetaryState = Object.fromEntries(
  Object.entries(allStates)
);

    const marriageEventLordRelationships = {};

    const addRelationship = (
      planet,
      type,
      withHouse,
      withLord
    ) => {
      const planetKey = id(planet);
      const lordKey = id(withLord);

      if (
        !planetKey ||
        !lordKey ||
        planetKey === lordKey
      ) {
        return;
      }

      if (!marriageEventLordRelationships[planetKey]) {
        marriageEventLordRelationships[planetKey] = [];
      }

      const exists =
        marriageEventLordRelationships[planetKey].some(
          (item) =>
            item.type === type &&
            item.withHouse === withHouse &&
            item.withLord === lordKey
        );

      if (!exists) {
        marriageEventLordRelationships[planetKey].push(
          freeze({
            type,
            withHouse,
            withLord: lordKey,
          })
        );
      }
    };

    for (const houseNumber of [2, 4, 7, 9]) {
      const house = houses.houses.find(
        (item) => item.houseNumber === houseNumber
      );

      if (!house) continue;

      const marriageLord = id(house.rashiHouseLord);

      for (const association of allAssociations) {
        const pair = (association.pair || []).map(id);

        if (!pair.includes(marriageLord)) continue;

        for (const planet of pair) {
          if (planet !== marriageLord) {
            addRelationship(
              planet,
              'CONJUNCTION',
              houseNumber,
              marriageLord
            );
          }
        }
      }

      for (const aspect of allAspects) {
        const targetsMarriageLord = (
          aspect.targetBodies || []
        ).some(
          (target) => id(target.body) === marriageLord
        );

        if (targetsMarriageLord) {
          addRelationship(
            aspect.fromBody,
            'ASPECT',
            houseNumber,
            marriageLord
          );
        }
      }
    }

    return freeze({
      associations: freeze(associations),
      aspects: freeze(aspects),
      planetaryState: freeze(planetaryState),
      marriageEventLordRelationships: freeze(
        marriageEventLordRelationships
      ),
    });
  } catch (_) {
    return freeze({
      associations: freeze([]),
      aspects: freeze([]),
      planetaryState: freeze({}),
      marriageEventLordRelationships: freeze({}),
    });
  }
}
function d1Evidence(houses, bodies = null) {
  const candidates = [
    ...new Set([
      ...houses.planetaryAssignments.map(
        (entry) => id(entry.body)
      ),
      ...houses.houses.map(
        (house) => id(house.rashiHouseLord)
      ),
      'venus',
      'jupiter',
    ]),
  ];

  const factors = candidates.map(
    (planet) => relationshipFactor(houses, planet)
  );

  const seventh = factors.filter(
    (factor) =>
      factor.primary ||
      relatedToSeventh(houses, factor.planet)
  );

  const venus = factors.find(
    (factor) => factor.planet === 'venus'
  );

  const jupiter = factors.find(
    (factor) => factor.planet === 'jupiter'
  );

  const constructiveSignals = factors
    .filter(
      (factor) =>
        factor.primary ||
        (
          factor.supporting &&
          relatedToSeventh(
            houses,
            factor.planet
          )
        )
    )
    .map((factor) => factor.planet);

  const cautionSignals = factors
    .filter(
      (factor) =>
        factor.context &&
        !factor.primary &&
        !factor.supporting
    )
    .map((factor) => factor.planet);

  const marriageEventHouses =
    Object.fromEntries(
      [2, 4, 7, 9].map((houseNumber) => {
        const house = houses.houses.find(
          (item) =>
            item.houseNumber === houseNumber
        );

        const occupants =
          houses.planetaryAssignments
            .filter(
              (entry) =>
                entry.rashiHouseNumber ===
                houseNumber
            )
            .map((entry) => entry.body);

        return [
          houseNumber,
          freeze({
            house: houseNumber,
            lord: house
              ? house.rashiHouseLord
              : null,
            occupants: freeze(occupants),
          }),
        ];
      })
    );

  const marriageKarakas =
    freeze(['venus', 'jupiter']);

  /*
   * Raw chart facts are calculated once and then
   * translated into marriage-specific promise
   * evidence below.
   */
  const facts = d1Facts(houses, bodies);

  const promiseSupportSignals = [];
  const promiseProtectionSignals = [];
  const promiseObstructionSignals = [];

  const addUnique = (list, signal) => {
    if (
      signal &&
      !list.includes(signal)
    ) {
      list.push(signal);
    }
  };

  const seventhLord = id(
    marriageEventHouses[7].lord
  );

  const secondLord = id(
    marriageEventHouses[2].lord
  );

  const relationships =
    facts.marriageEventLordRelationships ||
    {};

  const hasRelationshipToHouseLord = (
    planet,
    houseNumber,
    lord
  ) =>
    (relationships[id(planet)] || []).some(
      (item) =>
        item.withHouse === houseNumber &&
        id(item.withLord) === id(lord) &&
        [
          'CONJUNCTION',
          'ASPECT',
          'DISPOSITOR',
        ].includes(item.type)
    );

  /*
   * H2 lord connected with H7 lord supports
   * family formation through the marriage axis.
   */
  if (
    secondLord &&
    seventhLord &&
    (
      hasRelationshipToHouseLord(
        secondLord,
        7,
        seventhLord
      ) ||
      hasRelationshipToHouseLord(
        seventhLord,
        2,
        secondLord
      )
    )
  ) {
    addUnique(
      promiseSupportSignals,
      'H2_H7_CONNECTION'
    );
  }

  /*
   * Venus is the natural marriage karaka.
   * It becomes explicit promise support when
   * connected with the seventh-house lord.
   */
  if (
    seventhLord &&
    hasRelationshipToHouseLord(
      'venus',
      7,
      seventhLord
    )
  ) {
    addUnique(
      promiseSupportSignals,
      'VENUS_MARRIAGE_SUPPORT'
    );
  }

  /*
   * Jupiter connected with the seventh-house
   * lord is treated as protective/supportive
   * evidence, not as a replacement for H7 promise.
   */
  if (
    seventhLord &&
    hasRelationshipToHouseLord(
      'jupiter',
      7,
      seventhLord
    )
  ) {
    addUnique(
      promiseSupportSignals,
      'JUPITER_MARRIAGE_SUPPORT'
    );

    addUnique(
      promiseProtectionSignals,
      'JUPITER_PROTECTION'
    );
  }

  /*
   * Saturn influencing H7 is a delay/caution
   * modifier. A single Saturn signal must not
   * automatically deny or obstruct marriage.
   */
  const saturnInfluencesH7 =
    (facts.aspects || []).some(
      (aspect) =>
        id(aspect.fromBody) === 'saturn' &&
        (
          aspect.targetHouseNumber === 7 ||
          (aspect.targetBodies || []).some(
            (target) =>
              id(target.body) === seventhLord
          )
        )
    );

  if (saturnInfluencesH7) {
    addUnique(
      promiseObstructionSignals,
      'SATURN_INFLUENCE_H7'
    );
  }

  /*
   * Retrograde influence on the H2/H7 lords
   * is treated as delay/obstruction evidence.
   * Repeated evidence across both axes is what
   * may escalate to structural obstruction.
   */

const stateFor = (planet) =>
  Object.values(
    facts.planetaryState || {}
  ).find(
    (state) =>
      id(state && state.body) === id(planet)
  );

const isRetrograde = (planet) => {
  const state = stateFor(planet);

  return Boolean(
    state &&
    state.motion &&
    state.motion.isRetrograde
  );
};

const retrogradeInfluencesAxis = (
  houseNumber,
  houseLord
) =>
  (facts.aspects || []).some(
    (aspect) => {
      const from = id(aspect.fromBody);

      if (!from || !isRetrograde(from)) {
        return false;
      }

      const targetsHouse =
        aspect.targetHouseNumber ===
        houseNumber;

      const targetsLord =
        (aspect.targetBodies || []).some(
          (target) =>
            id(target.body) ===
            id(houseLord)
        );

      return targetsHouse || targetsLord;
    }
  );

const secondLordState =
  stateFor(secondLord);

const seventhLordState =
  stateFor(seventhLord);

const retrogradeInfluencesH2 =
  Boolean(
    secondLordState &&
    secondLordState.motion &&
    secondLordState.motion.isRetrograde
  ) ||
  retrogradeInfluencesAxis(
    2,
    secondLord
  );

const retrogradeInfluencesH7 =
  Boolean(
    seventhLordState &&
    seventhLordState.motion &&
    seventhLordState.motion.isRetrograde
  ) ||
  retrogradeInfluencesAxis(
    7,
    seventhLord
  );

if (retrogradeInfluencesH2) {
  addUnique(
    promiseObstructionSignals,
    'RETROGRADE_INFLUENCE_H2'
  );
}

if (retrogradeInfluencesH7) {
  addUnique(
    promiseObstructionSignals,
    'RETROGRADE_INFLUENCE_H7'
  );
}









  const state =
    seventh.length >= 2 &&
    constructiveSignals.length >= 2
      ? 'CONSTRUCTIVE'
      : seventh.length
        ? 'LIMITED'
        : 'WEAK';

  return freeze({
    state,

    marriageEventHouses:
      freeze(marriageEventHouses),

    marriageKarakas,

    seventhHouse: freeze({
      house: 7,
      lord:
        houses.houses.find(
          (house) =>
            house.houseNumber === 7
        ).rashiHouseLord,

      occupants: freeze(
        houses.planetaryAssignments
          .filter(
            (entry) =>
              entry.rashiHouseNumber === 7
          )
          .map((entry) => entry.body)
      ),
    }),

    venus: venus || null,
    jupiter: jupiter || null,

    factors: freeze(factors),

    ...facts,

    promiseSupportSignals:
      freeze(promiseSupportSignals),

    promiseProtectionSignals:
      freeze(promiseProtectionSignals),

    promiseObstructionSignals:
      freeze(promiseObstructionSignals),

    constructiveSignals:
      freeze(constructiveSignals),

    cautionSignals:
      freeze(cautionSignals),

    primaryHouses: PRIMARY,
    supportingHouses: SUPPORT,
    contextHouses: CONTEXT,
  });
}









function d9Evidence(natal) {
  try {
    const chart = calculateChartCoordinates(natal, 'd9');

    const d9Bodies = Object.fromEntries(
      Object.entries(chart.coordinates).map(([body, value]) => [
        body,
        {
          siderealLongitudeDegrees:
            value.siderealLongitudeDegrees,
        },
      ])
    );

    const evidence = d1Evidence(
      chart.houses,
      d9Bodies
    );

    const positiveSignals = [];
    const protectiveSignals = [];
    const obstructionSignals = [];

    const d9MarriageActivators = {};

    const addD9Activator = (
      planet,
      type,
      details = {}
    ) => {
      const planetKey = id(planet);

      if (!planetKey) return;

      if (!d9MarriageActivators[planetKey]) {
        d9MarriageActivators[planetKey] = [];
      }

      const item = {
        type,
        ...details,
      };

      const signature = JSON.stringify(item);

      const exists =
        d9MarriageActivators[planetKey].some(
          (existing) =>
            JSON.stringify(existing) === signature
        );

      if (!exists) {
        d9MarriageActivators[planetKey].push(
          freeze(item)
        );
      }
    };

    const seventhLord = id(
      chart.houses.houses.find(
        (house) => house.houseNumber === 7
      ).rashiHouseLord
    );

    const seventhOccupants =
      chart.houses.planetaryAssignments
        .filter(
          (entry) =>
            entry.rashiHouseNumber === 7
        )
        .map((entry) => id(entry.body));

    if (
      seventhOccupants.includes('venus') ||
      seventhLord === 'venus'
    ) {
      positiveSignals.push(
        'D9_VENUS_CONNECTED_TO_H7'
      );
    }

    if (
      seventhOccupants.includes('jupiter') ||
      seventhLord === 'jupiter'
    ) {
      protectiveSignals.push(
        'D9_JUPITER_PROTECTION'
      );
    }

    for (const association of evidence.associations || []) {
      const pair = (association.pair || []).map(id);

      if (
        pair.includes(seventhLord) &&
        pair.includes('venus')
      ) {
        positiveSignals.push(
          'D9_VENUS_WITH_H7_LORD'
        );
      }

      if (
        pair.includes(seventhLord) &&
        pair.includes('jupiter')
      ) {
        protectiveSignals.push(
          'D9_JUPITER_WITH_H7_LORD'
        );
      }

      const otherPlanets = pair.filter(
        (planet) => planet !== seventhLord
      );

      const maleficAssociation =
        otherPlanets.find((planet) =>
          ['saturn', 'rahu', 'ketu'].includes(
            planet
          )
        );

      if (
        pair.includes(seventhLord) &&
        maleficAssociation
      ) {
        obstructionSignals.push(
          `D9_${maleficAssociation.toUpperCase()}_WITH_H7_LORD`
        );
      }
    }

    for (const aspect of evidence.aspects || []) {
      const from = id(aspect.fromBody);

      const targetsSeventh =
        aspect.targetHouseNumber === 7 ||
        (aspect.targetBodies || []).some(
          (body) =>
            id(body.body) === seventhLord
        );

      if (!targetsSeventh) continue;

      if (from === 'jupiter') {
        protectiveSignals.push(
          'D9_JUPITER_ASPECT_H7'
        );
      }

      if (from === 'venus') {
        positiveSignals.push(
          'D9_VENUS_ASPECT_H7'
        );
      }

      if (
        ['saturn', 'rahu', 'ketu'].includes(
          from
        )
      ) {
        obstructionSignals.push(
          'D9_MALEFIC_ASPECT_H7'
        );
      }
    }

    /*
     * D9-derived Dasha activators.
     *
     * Use the D1 seventh lord as the relevant
     * marriage lord, then inspect where that
     * planet lands in Navamsa.
     */
    const d1Houses = calculateRashiHouses({
      ascendantCanonicalSiderealLongitude:
        natal.bodies.Ascendant
          .siderealLongitudeDegrees,
      bodies: natal.bodies,
    });

    const d1SeventhLord = id(
      d1Houses.houses.find(
        (house) => house.houseNumber === 7
      ).rashiHouseLord
    );

    const relevantD9Placement =
      chart.houses.planetaryAssignments.find(
        (entry) =>
          id(entry.body) === d1SeventhLord
      );

    if (relevantD9Placement) {
      const placementHouse =
        chart.houses.houses.find(
          (house) =>
            house.houseNumber ===
            relevantD9Placement.rashiHouseNumber
        );

      const dispositor = placementHouse
        ? id(placementHouse.rashiHouseLord)
        : null;

      if (
        dispositor &&
        dispositor !== d1SeventhLord
      ) {
        addD9Activator(
          dispositor,
          'D9_DISPOSITOR_ACTIVATOR',
          {
            marriageLord: d1SeventhLord,
            d9House:
              relevantD9Placement.rashiHouseNumber,
          }
        );
      }

      for (
        const association
        of evidence.associations || []
      ) {
        const pair =
          (association.pair || []).map(id);

        if (
          !pair.includes(d1SeventhLord)
        ) {
          continue;
        }

        for (const benefic of [
          'venus',
          'jupiter',
        ]) {
          if (
            benefic !== d1SeventhLord &&
            pair.includes(benefic)
          ) {
            addD9Activator(
              benefic,
              'D9_BENEFIC_INFLUENCE_ACTIVATOR',
              {
                mode: 'CONJUNCTION',
                marriageLord: d1SeventhLord,
              }
            );
          }
        }
      }

      for (
        const aspect
        of evidence.aspects || []
      ) {
        const from = id(aspect.fromBody);

        if (
          !['venus', 'jupiter'].includes(from)
        ) {
          continue;
        }

        const targetsMarriageLord =
          (aspect.targetBodies || []).some(
            (target) =>
              id(target.body) ===
              d1SeventhLord
          );

        if (!targetsMarriageLord) continue;

        if (from === d1SeventhLord) {
          continue;
        }

        addD9Activator(
          from,
          'D9_BENEFIC_INFLUENCE_ACTIVATOR',
          {
            mode: 'ASPECT',
            marriageLord: d1SeventhLord,
          }
        );
      }
    }

    return freeze({
      available: true,
      rulesetId: 'bphs-chapter-6-v1',
      ascendant:
        chart.houses.ascendant.rashi.rashiIndex,

      confirmation:
        evidence.state === 'CONSTRUCTIVE'
          ? 'Reinforcing'
          : evidence.state === 'WEAK'
            ? 'Conflicting'
            : 'Neutral',

      foundation: evidence,

      positiveSignals: freeze([
        ...new Set(positiveSignals),
      ]),

      protectiveSignals: freeze([
        ...new Set(protectiveSignals),
      ]),

      obstructionSignals: freeze([
        ...new Set(obstructionSignals),
      ]),

      d9MarriageActivators: freeze(
        d9MarriageActivators
      ),
    });
  } catch (_) {
    return freeze({
      available: false,
      rulesetId: 'bphs-chapter-6-v1',
      confirmation: 'Neutral',
      foundation: null,
      positiveSignals: freeze([]),
      protectiveSignals: freeze([]),
      obstructionSignals: freeze([]),
      d9MarriageActivators: freeze({}),
    });
  }
}








function currentPeriod(tree, instant) { const at = time(instant); for (const md of tree.periods || []) if (at >= start(md) && at < end(md)) for (const ad of md.children || []) if (at >= start(ad) && at < end(ad)) for (const pd of ad.children || []) if (at >= start(pd) && at < end(pd)) return freeze({ md: id(md.lord.id), ad: id(ad.lord.id), pd: id(pd.lord.id), mdStart: md.startInstant.utc, mdEnd: md.endInstant.utc, adStart: ad.startInstant.utc, adEnd: ad.endInstant.utc, pdStart: pd.startInstant.utc, pdEnd: pd.endInstant.utc }); return null; }
function parentEvidence(houses, parent) {
  if (!parent) return freeze({ state: 'IRRELEVANT', eligible: false, strength: 0, factors: freeze([]) });
  const factors = freeze([freeze({ level: 'MD', ...relationshipFactor(houses, parent.md) }), freeze({ level: 'AD', ...relationshipFactor(houses, parent.ad) })]);
  const relevant = factors.filter((factor) => factor.primary || factor.supporting || relatedToSeventh(houses, factor.planet));
  const structural = relevant.filter((factor) => factor.primary || relatedToSeventh(houses, factor.planet));
  const caution = factors.filter((factor) => factor.context && !factor.primary && !factor.supporting);
  return freeze({ state: structural.length ? (caution.length ? 'MIXED_RELEVANCE' : 'RELATIONSHIP_RELEVANT') : 'IRRELEVANT', eligible: structural.length > 0, strength: structural.length * 2 + relevant.filter((factor) => factor.supporting).length, factors, cautionCount: caution.length });
}
function refinement(houses, lord) { const factor = relationshipFactor(houses, lord), linked = factor.primary || factor.supporting || relatedToSeventh(houses, factor.planet); return freeze({ state: linked ? 'Strengthening' : factor.context ? 'Weakening' : 'Neutral', factor }); }
function transitEvidence(snapshot, houses = null) {
  const seventhHouse = houses
    ? houses.houses.find((house) => house.houseNumber === 7)
    : null;

  const ninthHouse = houses
    ? houses.houses.find((house) => house.houseNumber === 9)
    : null;

  const eleventhHouse = houses
    ? houses.houses.find((house) => house.houseNumber === 11)
    : null;

  const seventhLord = seventhHouse ? id(seventhHouse.rashiHouseLord) : null;
  const ninthLord = ninthHouse ? id(ninthHouse.rashiHouseLord) : null;
  const eleventhLord = eleventhHouse ? id(eleventhHouse.rashiHouseLord) : null;

  const rows = [];

  const structured = {
    jupiter: {
      primaryTriggers: [],
      majorTriggers: [],
      secondaryTriggers: [],
    },
    saturn: {
      consolidationTriggers: [],
    },
    venus: {
      supportTriggers: [],
    },
    fineTiming: [],
  };

  const touchesHouse = (body, houseNumber) => {
    if (!body || !Number.isInteger(houseNumber)) return false;

    return (
      body.transitNatalHouseNumber === houseNumber ||
      (body.aspectsNatalHouses || []).some(
        (item) => item && item.houseNumber === houseNumber
      )
    );
  };

  const touchesNatalBody = (body, planet) => {
    if (!body || !planet) return false;

    const target = id(planet);

    return (
      (body.aspectsNatalBodies || []).some(
        (item) => id(item && item.natalBody) === target
      ) ||
      (body.sameRashiNatalBodies || []).some(
        (item) => id(item && item.natalBody) === target
      )
    );
  };

  for (const [planet, body] of Object.entries(snapshot.transitBodies || {})) {
    const normalizedPlanet = id(planet);

    const touched = [
      body.transitNatalHouseNumber,
      ...(body.aspectsNatalHouses || []).map((item) => item.houseNumber),
    ].filter(Number.isInteger);

    const targetsSeventhLord =
      seventhLord && touchesNatalBody(body, seventhLord);

    const lordInteraction =
      seventhLord &&
      (
        normalizedPlanet === seventhLord ||
        targetsSeventhLord
      );

    const supports =
      touched.some(
        (house) =>
          PRIMARY.includes(house) ||
          SUPPORT.includes(house)
      ) ||
      lordInteraction;

    const caution = touched.some(
      (house) => CONTEXT.includes(house)
    );

    let kind = 'NEUTRAL';

    if (normalizedPlanet === 'jupiter') {
      if (touchesHouse(body, 7)) {
        structured.jupiter.primaryTriggers.push('H7');
      }

      if (seventhLord && touchesNatalBody(body, seventhLord)) {
        structured.jupiter.primaryTriggers.push('H7_LORD');
      }

      if (touchesHouse(body, 9)) {
        structured.jupiter.majorTriggers.push('H9');
      }

      if (ninthLord && touchesNatalBody(body, ninthLord)) {
        structured.jupiter.majorTriggers.push('H9_LORD');
      }

      if (touchesNatalBody(body, 'venus')) {
        structured.jupiter.majorTriggers.push('VENUS');
      }

      if (touchesHouse(body, 11)) {
        structured.jupiter.secondaryTriggers.push('H11');
      }

      if (eleventhLord && touchesNatalBody(body, eleventhLord)) {
        structured.jupiter.secondaryTriggers.push('H11_LORD');
      }

      if (
        structured.jupiter.primaryTriggers.length ||
        structured.jupiter.majorTriggers.length
      ) {
        kind = 'JUPITER_CONFIRMATION';
      } else if (structured.jupiter.secondaryTriggers.length) {
        kind = 'JUPITER_SUPPORT';
      }
    } else if (normalizedPlanet === 'saturn') {
      if (touchesHouse(body, 7)) {
        structured.saturn.consolidationTriggers.push('H7');
      }

      if (seventhLord && touchesNatalBody(body, seventhLord)) {
        structured.saturn.consolidationTriggers.push('H7_LORD');
      }

      if (structured.saturn.consolidationTriggers.length) {
        kind = 'SATURN_CONSOLIDATION';
      }
    } else if (normalizedPlanet === 'venus') {
      if (touchesHouse(body, 7)) {
        structured.venus.supportTriggers.push('H7');
      }

      if (seventhLord && touchesNatalBody(body, seventhLord)) {
        structured.venus.supportTriggers.push('H7_LORD');
      }

      if (structured.venus.supportTriggers.length) {
        kind = 'VENUS_SUPPORT';
      }
    } else if (['rahu', 'moon'].includes(normalizedPlanet)) {
      if (touchesHouse(body, 7)) {
        structured.fineTiming.push(
          freeze({
            planet: normalizedPlanet === 'rahu' ? 'Rahu' : 'Moon',
            trigger: 'H7',
          })
        );
      }

      if (seventhLord && touchesNatalBody(body, seventhLord)) {
        structured.fineTiming.push(
          freeze({
            planet: normalizedPlanet === 'rahu' ? 'Rahu' : 'Moon',
            trigger: 'H7_LORD',
          })
        );
      }
    } else if (
      ['mars', 'rahu', 'ketu'].includes(normalizedPlanet) &&
      (supports || caution)
    ) {
      kind = 'CONTEXT';
    }

    rows.push(
      freeze({
        planet,
        houses: freeze(touched),
        seventhLordInteraction: Boolean(lordInteraction),
        supports,
        caution,
        kind,
      })
    );
  }

  structured.jupiter.primaryTriggers = [
    ...new Set(structured.jupiter.primaryTriggers),
  ];

  structured.jupiter.majorTriggers = [
    ...new Set(structured.jupiter.majorTriggers),
  ];

  structured.jupiter.secondaryTriggers = [
    ...new Set(structured.jupiter.secondaryTriggers),
  ];

  structured.saturn.consolidationTriggers = [
    ...new Set(structured.saturn.consolidationTriggers),
  ];

  structured.venus.supportTriggers = [
    ...new Set(structured.venus.supportTriggers),
  ];

  const jupiterMajor =
    structured.jupiter.primaryTriggers.length > 0 ||
    structured.jupiter.majorTriggers.length > 0;

  const saturnMajor =
    structured.saturn.consolidationTriggers.length > 0;

  const venusSupport =
    structured.venus.supportTriggers.length > 0;

  return freeze({
    rows: freeze(rows),

    // Legacy compatibility
    jupiter: jupiterMajor,
    saturn: saturnMajor,
    venus: venusSupport,

    caution: rows.filter(
      (row) =>
        row.kind === 'CONTEXT' &&
        row.caution
    ).length,

    structured: freeze({
      jupiter: freeze({
        primaryTriggers: freeze(
          structured.jupiter.primaryTriggers
        ),
        majorTriggers: freeze(
          structured.jupiter.majorTriggers
        ),
        secondaryTriggers: freeze(
          structured.jupiter.secondaryTriggers
        ),
      }),

      saturn: freeze({
        consolidationTriggers: freeze(
          structured.saturn.consolidationTriggers
        ),
      }),

      venus: freeze({
        supportTriggers: freeze(
          structured.venus.supportTriggers
        ),
      }),

      fineTiming: freeze(structured.fineTiming),
    }),
  });
}

















function ashtakavarga(natal, houses) { try { const raw = calculateAshtakavargaForLayer2(classifyLayer1Bodies(natal)), signs = new Map(raw.rawSarvashtakavarga.rashis.map((row) => [row.rashiIndex, row.favorableMarkCount])), values = [7, ...SUPPORT].map((house) => signs.get(houses.houses.find((item) => item.houseNumber === house).rashi.rashiIndex)).filter(Number.isFinite); const confirmation = values.length && Math.max(...values) > Math.min(...values) ? 'AVAILABLE_CONTEXT' : 'NEUTRAL'; return freeze({ available: true, confirmation, policy: 'CONTEXT_ONLY', values: freeze(values), bav: raw.planetaryBavs || {} }); } catch (_) { return freeze({ available: false, confirmation: 'NEUTRAL', policy: 'CONTEXT_ONLY', values: freeze([]), bav: freeze({}) }); } }
function state({ d1, parent, pd, d9, transit, sav }) {
  if (d1.state === 'WEAK' || !parent.eligible) return 'Insufficient Evidence';
  const caution = parent.state === 'MIXED_RELEVANCE' || pd.state === 'Weakening' || transit.caution >= 2 || d9.confirmation === 'Conflicting';
  // SAV/BAV remains context-only in V1: it can support ranking and explanation,
  // but cannot be the sole factor that upgrades a D1 + Dasha result to Supportive.
  const confirmation = d9.confirmation === 'Reinforcing' || transit.jupiter || transit.saturn;
  if (caution && d1.constructiveSignals.length >= 2) return 'Mixed';
  if (caution) return 'Cautious';
  if (transit.saturn && !transit.jupiter && d9.confirmation !== 'Reinforcing') return 'Consolidation';
  if (d1.state === 'CONSTRUCTIVE' && confirmation && pd.state !== 'Weakening') return 'Supportive';
  if (transit.saturn && d1.state !== 'WEAK') return 'Consolidation';
  return pd.state === 'Weakening' ? 'Mixed' : 'Improving';
}
function samples(segment, now) { const from = Math.max(time(segment.start), time(now)), to = time(segment.end), last = Math.max(from, to - DAY); return [...new Set([from, from + Math.floor((last - from) / 2), last])].map(iso); }
function persistent(items) { const count = (key) => items.filter((item) => item[key]).length; return freeze({ jupiter: count('jupiter') >= 2, saturn: count('saturn') >= 2, venus: count('venus') >= 2, caution: items.filter((item) => item.caution > 0).length >= 2 }); }
function candidates(tree, now, houses, d1) { const output = []; const until = time(now) + HORIZON; for (const md of tree.periods || []) for (const ad of md.children || []) { if (end(ad) <= time(now) || start(ad) >= until) continue; const parent = freeze({ md: id(md.lord.id), ad: id(ad.lord.id), mdStart: md.startInstant.utc, mdEnd: md.endInstant.utc, adStart: ad.startInstant.utc, adEnd: ad.endInstant.utc }), evidence = parentEvidence(houses, parent); if (!evidence.eligible || d1.state === 'WEAK') continue; for (const pd of ad.children || []) if (end(pd) > time(now)) output.push(freeze({ start: pd.startInstant.utc, end: pd.endInstant.utc, parent, parentEvidence: evidence, pd: freeze({ lord: id(pd.lord.id), start: pd.startInstant.utc, end: pd.endInstant.utc }), refinement: refinement(houses, pd.lord.id) })); } return freeze(output); }
function coalesce(items) { const result = []; for (const item of [...items].sort((a, b) => time(a.start) - time(b.start))) { const prior = result.at(-1), regime = (value) => value.transit.majorRegime || String(value.transit.major),
 merge = prior && time(prior.end) === time(item.start) &&
 prior.parent.adStart === item.parent.adStart &&
prior.state === item.state &&
 prior.direction === item.direction &&
 !prior.cautionBreak &&
 !item.cautionBreak &&
 regime(prior) === regime(item)
 && (prior.marriageV2 && prior.marriageV2.classification) === (item.marriageV2 && item.marriageV2.classification);
 if (!merge) result.push(freeze({ ...item, phases: freeze([item]) }));
else result[result.length - 1] = freeze({ ...prior, end: item.end, phases: freeze([...prior.phases, item]) }); } return freeze(result); }
function cautionCount(candidate) { return (candidate.d1.cautionSignals || []).length + Number(candidate.parentEvidence.cautionCount || 0) + Number(candidate.transit.caution || 0) + Number(candidate.refinement.state === 'Weakening'); }

function rank(left, right) {
  let value =
    (STATE_RANK[left.state] ?? 99) -
    (STATE_RANK[right.state] ?? 99);

  if (value) return value;

  const v2Rank = {
    SUPPORTIVE: 0,
    SUPPORTIVE_WITH_CONDITIONS: 1,
    BACKGROUND_ACTIVATION: 2,
    INSUFFICIENT: 3,
  };

  value =
    (v2Rank[
      left.marriageV2 &&
      left.marriageV2.classification
    ] ?? 99) -
    (v2Rank[
      right.marriageV2 &&
      right.marriageV2.classification
    ] ?? 99);

  if (value) return value;

  value =
    right.d1.constructiveSignals.length -
    left.d1.constructiveSignals.length;

  if (value) return value;

  value =
    right.parentEvidence.strength -
    left.parentEvidence.strength;

  if (value) return value;

  value =
    Number(
      right.refinement.state === 'Strengthening'
    ) -
    Number(
      left.refinement.state === 'Strengthening'
    );

  if (value) return value;

  value =
    Number(
      left.d9.confirmation !== 'Conflicting'
    ) -
    Number(
      right.d9.confirmation !== 'Conflicting'
    );

  if (value) return value;

  value =
    Number(right.transit.major) -
    Number(left.transit.major);

  if (value) return value;

  value =
    Number(
      right.sav &&
      right.sav.confirmation ===
        'AVAILABLE_CONTEXT'
    ) -
    Number(
      left.sav &&
      left.sav.confirmation ===
        'AVAILABLE_CONTEXT'
    );

  if (value) return value;

  value =
    cautionCount(left) -
    cautionCount(right);

  if (value) return value;

  return time(left.start) - time(right.start);
}

function customerFacingCandidatePool(rankedWindows) {
  const marriageV2Candidates = rankedWindows.filter(
    (candidate) => candidate.marriageV2
  );

  if (!marriageV2Candidates.length) {
    return freeze([...rankedWindows]);
  }

  const eligible = marriageV2Candidates.filter(
    (candidate) => [
      'SUPPORTIVE',
      'SUPPORTIVE_WITH_CONDITIONS',
    ].includes(candidate.marriageV2.classification)
  );

  return freeze([
    ...(eligible.length
      ? eligible
      : marriageV2Candidates),
  ]);
}





function marriageOutlook({
  d1,
  parent,
  d9,
  transit,
  selected,
  marriageV2Classification = null,
  allowConditionalWithoutMajorTransit = false,
}) {
  const conditional =
    marriageV2Classification ===
    'SUPPORTIVE_WITH_CONDITIONS';

  if (
    !selected ||
    d1.state !== 'CONSTRUCTIVE' ||
    !parent.eligible ||
    d9.confirmation === 'Conflicting' ||
    (!transit.major &&
      !allowConditionalWithoutMajorTransit)
  ) {
    return null;
  }

  return freeze({
    state: 'COMMITMENT_SUPPORTIVE',
    ...(marriageV2Classification
      ? { marriageV2Classification }
      : {}),
    window: freeze({
      start: selected.start,
      end: selected.end,
    }),
    message: conditional
      ? 'This period may offer conditional support for relationship or commitment-related developments. Practical compatibility and circumstances remain important.'
      : 'This period is relatively supportive for commitment or marriage-related developments.',
    limitations: freeze([
      'NO_GUARANTEED_MARRIAGE',
      'NO_EXACT_MARRIAGE_DATE',
      ...(conditional
        ? ['CONDITIONAL_SUPPORT_ONLY']
        : []),
    ]),
  });
}
function selectedMarriageOutlook({
  d1,
  parent,
  d9,
  selected,
}) {
  if (
    selected &&
    selected.marriageV2 &&
    ![
      'SUPPORTIVE',
      'SUPPORTIVE_WITH_CONDITIONS',
    ].includes(
      selected.marriageV2.classification
    )
  ) {
    return null;
  }

  const marriageV2Classification =
    selected && selected.marriageV2
      ? selected.marriageV2.classification
      : null;

  return marriageOutlook({
    d1,
    parent: selected
      ? selected.parentEvidence
      : parent,
    d9,
    transit: selected
      ? selected.transit
      : { major: false },
    selected,
    marriageV2Classification,
    allowConditionalWithoutMajorTransit:
      marriageV2Classification ===
      'SUPPORTIVE_WITH_CONDITIONS',
  });
}



function copy(current) { const values = { Supportive: ['Relationship-related timing is currently supportive.', 'Communicate clearly and do not rush commitment solely because timing appears supportive.'], Improving: ['Relationship timing is becoming more constructive.', 'Focus on emotional consistency and practical expectations.'], Mixed: ['Relationship support and pressure context are both active.', 'Resolve expectations patiently and avoid forcing conclusions.'], Consolidation: ['Relationship timing emphasizes stability, responsibility and commitment.', 'Focus on steady communication and shared practical alignment.'], Cautious: ['Current relationship timing is less clearly supportive.', 'Allow space for reflection and avoid treating timing as a fixed outcome.'], 'Insufficient Evidence': ['Available evidence is not strong enough to identify a clear relationship timing state.', 'Use practical judgment and let relationships develop naturally.'] }; return freeze({ summary: values[current][0], practicalFocus: freeze([values[current][1]]) }); }

// MONTH/YEAR Life Events are uncertainty intervals. These samples summarize
// the whole interval using existing Relationship evidence; they never invent
// an exact relationship milestone date.
function retrospectiveSampleInstants(interval, precision) {
  if (!interval || !Number.isFinite(time(interval.from)) || !Number.isFinite(time(interval.to))) fail('INVALID_RELATIONSHIP_CALIBRATION_INTERVAL');
  if (precision === 'DAY') return freeze([interval.from]);
  const from = time(interval.from), to = time(interval.to);
  if (to <= from) fail('INVALID_RELATIONSHIP_CALIBRATION_INTERVAL');
  return freeze([interval.from, iso(from + Math.floor((to - from) / 2)), iso(to - 1)]);
}
async function reconstructRelationshipRetrospectiveEvidence({ principal, birthProfileId, interval, datePrecision, birthProfileService, astronomicalEngine, canonicalSiderealSunSampler } = {}) {
  if (!birthProfileService || typeof birthProfileService.get !== 'function' || !astronomicalEngine || typeof astronomicalEngine.calculate !== 'function' || !canonicalSiderealSunSampler) fail('INVALID_RELATIONSHIP_RETROSPECTIVE_DEPENDENCIES');
  const profile = await birthProfileService.get({ principal, birthProfileId });
  if (!profile || profile.status !== 'active') fail('NOT_FOUND_OR_FORBIDDEN');
  const natal = astronomicalEngine.calculate(birthRequest(profile.birthData));
  const houses = calculateRashiHouses({ ascendantCanonicalSiderealLongitude: natal.bodies.Ascendant.siderealLongitudeDegrees, bodies: natal.bodies });
  const d1 = d1Evidence(houses, natal.bodies); const d9 = d9Evidence(natal);
  const tree = calculateVimshottariDasha({ birthInstant: natal.instant.utc, moonCanonicalSiderealLongitude: natal.bodies.Moon.siderealLongitudeDegrees, natalSunCanonicalSiderealLongitude: natal.bodies.Sun.siderealLongitudeDegrees, canonicalSiderealSunSampler, rulesetId: SOLAR_RETURN_VIMSHOTTARI_RULESET.id });
  const sav = ashtakavarga(natal, houses);
  const samples = retrospectiveSampleInstants(interval, datePrecision).map((instant) => {
    const period = currentPeriod(tree, instant); const parent = parentEvidence(houses, period); const pd = refinement(houses, period && period.pd);
    const transitBodies = astronomicalEngine.calculate(transitRequest(instant, profile.birthData));
    const transit = transitEvidence(calculateGocharSnapshot({ snapshotInstant: instant, natalBodies: natal.bodies, natalHouses: houses, transitBodies: transitBodies.bodies }), houses);
    return freeze({ instant, dasha: freeze({ state: parent.state, eligible: parent.eligible, md: period && period.md || null, ad: period && period.ad || null, pd: period && period.pd || null, pdRefinement: pd.state }), transit: freeze({ jupiter: transit.jupiter, saturn: transit.saturn, venus: transit.venus, caution: transit.caution, major: transit.jupiter || transit.saturn }) });
  });
  return freeze({ foundation: freeze({ state: d1.state, constructiveSignals: d1.constructiveSignals, cautionSignals: d1.cautionSignals, seventhLord: d1.seventhHouse.lord }), d9: freeze({ available: d9.available, confirmation: d9.confirmation, rulesetId: d9.rulesetId }), dasha: freeze(samples.map((item) => item.dasha)), transit: freeze(samples.map((item) => item.transit)), ashtakavarga: sav, intervalSummary: freeze({ policy: datePrecision === 'DAY' ? 'EXACT_DAY' : datePrecision === 'MONTH' ? 'INTERVAL_START_MIDPOINT_END_MINUS_ONE' : 'BROAD_INTERVAL_START_MIDPOINT_END_MINUS_ONE', sampleInstants: freeze(samples.map((item) => item.instant)) }), provenance: freeze({ relationshipRulesVersion: RELATIONSHIP_RULESET_VERSION, dashaRulesetId: SOLAR_RETURN_VIMSHOTTARI_RULESET.id, d9RulesetId: d9.rulesetId, ashtakavargaPolicy: sav.policy }) });
}
function relationshipCandidateId(item) { return `relationship-candidate-v1:${item.start}:${item.end}:${item.parent && item.parent.ad || 'none'}:${item.pd && item.pd.lord || 'none'}`; }
function relationshipCandidateCohort(intent) { return intent === RelationshipIntent.MARRIAGE_OUTLOOK ? 'MARRIAGE' : null; }
function relationshipTemporalTier(item, now) { return time(item.start) <= time(now) && time(now) < time(item.end) ? 'CURRENT' : time(item.start) > time(now) ? 'UPCOMING' : 'HISTORICAL'; }
function relationshipRankingGroup(item, { now, intent } = {}) {
  const cohort = relationshipCandidateCohort(intent);
  if (!cohort || !now) return null;
return `relationship:${cohort}:${relationshipTemporalTier(item, now)}:${item.state}:${item.marriageV2 && item.marriageV2.classification || 'NONE'}:${item.d1 && item.d1.state || 'NONE'}:${item.d1 && item.d1.constructiveSignals && item.d1.constructiveSignals.length || 0}:${item.parentEvidence && item.parentEvidence.state || 'NONE'}:${item.parentEvidence && item.parentEvidence.strength || 0}:${item.refinement && item.refinement.state || 'NONE'}:${item.d9 && item.d9.confirmation || 'NONE'}:${item.transit && item.transit.majorRegime || 'NONE'}:${item.sav && item.sav.confirmation || 'NONE'}:${cautionCount(item)}:${time(item.end) - time(item.start)}`;
}
function relationshipCalibrationCandidates(windows, options = {}) {
  const ranked = windows && windows._rankingCandidates || windows || [];
  return freeze(ranked.map((item, index) => freeze({ candidateId: relationshipCandidateId(item), primaryRank: index, primaryState: item.state, primaryStrength: item.state, start: item.start, end: item.end, primaryEvidenceFingerprint: freeze({ md: item.parent && item.parent.md || null, ad: item.parent && item.parent.ad || null, pd: item.pd && item.pd.lord || null, d9Confirmation: item.d9 && item.d9.confirmation || null, majorRegime: item.transit && item.transit.majorRegime || 'NONE' }), personalizationGroup: relationshipRankingGroup(item, options) })));
}
function publicRelationshipWindow(candidate, now, personalizedTiming = false) {
  if (!candidate) return null;

const output = {
  start: candidate.start,
  end: candidate.end,
  state: candidate.state,
  temporalStatus: relationshipTemporalTier(
    candidate,
    now
  ),
  marriageV2Classification:
    candidate.marriageV2 &&
    candidate.marriageV2.classification
      ? candidate.marriageV2.classification
      : null,
};

  if (personalizedTiming) output.personalizedTiming = freeze({ applied: true, summary: 'Among the astrologically supportive relationship periods, this window more closely aligns with timing patterns in your recorded relationship history.' });
  return freeze(output);
}
function relationshipWindowSelection(ranked, now) {
  if (!ranked || !ranked.length) return null;
  const output = { ...publicRelationshipWindow(ranked[0], now) };
  Object.defineProperty(output, '_rankingCandidates', { value: freeze([...ranked]), enumerable: false });
  Object.defineProperty(output, '_rankingInstant', { value: now, enumerable: false });
  return freeze(output);
}
function applyPersonalisedRelationshipWindow(window, calibration) {
  if (!window || !calibration || !calibration.personalisedTiming || calibration.personalisedTiming.applied !== true) return window;
  const byId = new Map((window._rankingCandidates || []).map((item) => [relationshipCandidateId(item), item]));
  const ranked = calibration.personalisedTiming.orderedCandidateIds.map((candidateId) => byId.get(candidateId)).filter(Boolean);
  if (!ranked.length || ranked.length !== byId.size) return window;
  const output = { ...publicRelationshipWindow(ranked[0], window._rankingInstant, true) };
  Object.defineProperty(output, '_rankingCandidates', { value: freeze(ranked), enumerable: false });
  Object.defineProperty(output, '_rankingInstant', { value: window._rankingInstant, enumerable: false });
  return freeze(output);
}
class RelationshipAnswerService {
  constructor({ birthProfileService, lifeEventService, astronomicalEngine, canonicalSiderealSunSampler, entitlementService = null, clock = () => new Date().toISOString(), lifeEventCalibrationCoordinator = null, relationshipCalibrationAdapter = null } = {}) { if (!birthProfileService || typeof birthProfileService.get !== 'function' || !lifeEventService || typeof lifeEventService.getRelevantLifeEvents !== 'function' || !astronomicalEngine || typeof astronomicalEngine.calculate !== 'function' || !canonicalSiderealSunSampler) throw new TypeError('INVALID_RELATIONSHIP_ANSWER_DEPENDENCIES'); if (entitlementService && typeof entitlementService.getReadingEntitlementStatus !== 'function') throw new TypeError('INVALID_PROFILE_PREMIUM_ENTITLEMENT_SERVICE'); if ((lifeEventCalibrationCoordinator && !relationshipCalibrationAdapter) || (!lifeEventCalibrationCoordinator && relationshipCalibrationAdapter)) throw new TypeError('INVALID_RELATIONSHIP_CALIBRATION_DEPENDENCIES'); Object.assign(this, { profiles: birthProfileService, lifeEvents: lifeEventService, engine: astronomicalEngine, sampler: canonicalSiderealSunSampler, entitlements: entitlementService, clock, calibrationCoordinator: lifeEventCalibrationCoordinator, calibrationAdapter: relationshipCalibrationAdapter }); Object.freeze(this); }
  async answer({ principal, birthProfileId, intent = RelationshipIntent.RELATIONSHIP_OUTLOOK, includeInternalCalibration = false } = {}) {
    if (!Object.values(RelationshipIntent).includes(intent)) fail('UNSUPPORTED_RELATIONSHIP_INTENT');
    if (this.entitlements) { const access = await this.entitlements.getReadingEntitlementStatus({ principal, birthProfileId }), premium = access && (access.profilePremium || access.career); if (!premium || premium.eligible !== true) return freeze({ intent, answerability: 'PREMIUM_REQUIRED', state: 'Insufficient Evidence', action: freeze({ type: 'OPEN_PROFILE_PREMIUM', label: 'Unlock TaraVerse Premium' }), ruleVersion: 'relationship-marriage-rules-v1', strongerWindow: null, evidence: null }); }
    const profile = await this.profiles.get({ principal, birthProfileId }); if (!profile || profile.status !== 'active') fail('NOT_FOUND_OR_FORBIDDEN'); const now = new Date(this.clock()).toISOString();
    const natal = this.engine.calculate(birthRequest(profile.birthData)), houses = calculateRashiHouses({ ascendantCanonicalSiderealLongitude: natal.bodies.Ascendant.siderealLongitudeDegrees, bodies: natal.bodies }), d1 = d1Evidence(houses, natal.bodies), d9 = d9Evidence(natal), tree = calculateVimshottariDasha({ birthInstant: natal.instant.utc, moonCanonicalSiderealLongitude: natal.bodies.Moon.siderealLongitudeDegrees, natalSunCanonicalSiderealLongitude: natal.bodies.Sun.siderealLongitudeDegrees, canonicalSiderealSunSampler: this.sampler, rulesetId: SOLAR_RETURN_VIMSHOTTARI_RULESET.id }), period = currentPeriod(tree, now), parent = parentEvidence(houses, period), pd = refinement(houses, period && period.pd), transitBodies = this.engine.calculate(transitRequest(now, profile.birthData)), transit = transitEvidence(calculateGocharSnapshot({ snapshotInstant: now, natalBodies: natal.bodies, natalHouses: houses, transitBodies: transitBodies.bodies }), houses), sav = ashtakavarga(natal, houses), currentState = state({ d1, parent, pd, d9, transit, sav });

const records = candidates(
  tree,
  now,
  houses,
  d1
);

const evaluated = records.map((segment) => {
  const sampled = samples(
    segment,
    now
  ).map((instant) =>
    transitEvidence(
      calculateGocharSnapshot({
        snapshotInstant: instant,
        natalBodies: natal.bodies,
        natalHouses: houses,
        transitBodies: this.engine.calculate(
          transitRequest(
            instant,
            profile.birthData
          )
        ).bodies,
      }),
      houses
    )
  );

  const summary = persistent(sampled);

  const majorRegime =
    summary.jupiter && summary.saturn
      ? 'JUPITER_SATURN'
      : summary.jupiter
        ? 'JUPITER'
        : summary.saturn
          ? 'SATURN'
          : 'NONE';

  const candidateTransit = freeze({
    ...summary,
    major:
      summary.jupiter ||
      summary.saturn,
    majorRegime,
  });

  const marriageV2 =
    buildMarriageTimingV2({
      d1Evidence: {
        ...d1,
        d9MarriageActivators:
          d9 &&
          d9.d9MarriageActivators
            ? d9.d9MarriageActivators
            : {},
      },
      md: segment.parent.md,
      ad: segment.parent.ad,
      pd:
        segment.pd &&
        segment.pd.lord,
      d9Evidence: d9,
      transitEvidence: candidateTransit,
    });

  const candidateState = state({
    d1,
    parent:
      segment.parentEvidence,
    pd:
      segment.refinement,
    d9,
    transit:
      candidateTransit,
    sav,
  });

  return freeze({
    ...segment,
    d1,
    d9,
    sav,
    transit:
      candidateTransit,

    marriageV2,

    state:
      candidateState,

    direction:
      candidateState ===
      'Consolidation'
        ? 'CONSOLIDATION'
        : candidateState ===
            'Supportive'
          ? 'PROGRESSION'
          : 'IMPROVING',

    cautionBreak:
      candidateState === 'Mixed' ||
      candidateState === 'Cautious' ||
      candidateState ===
        'Insufficient Evidence',
  });
});








    const windows = coalesce(evaluated), rankedWindows = [...windows].filter((item) => WINDOW_STATES.includes(item.state)).sort(rank), selectableWindows = customerFacingCandidatePool(rankedWindows), selected = selectableWindows[0] || null, selection = relationshipWindowSelection(selectableWindows, now), primaryMarriageOutlook = selectedMarriageOutlook({ d1, parent, d9, selected }), events = await this.lifeEvents.getRelevantLifeEvents({ principal, birthProfileId, categories: ['RELATIONSHIPS_FAMILY'] }); const calibration = freeze({ policy: 'CONTEXT_ONLY', events: freeze(events.filter((event) => ['ENGAGEMENT', 'MARRIAGE'].includes(event.eventType) && time(event.eventDate && `${event.eventDate.year}-${String(event.eventDate.month || 1).padStart(2, '0')}-${String(event.eventDate.day || 1).padStart(2, '0')}T00:00:00.000Z`) < time(now)).map((event) => freeze({ lifeEventId: event.lifeEventId, eventType: event.eventType, eventDate: event.eventDate }))) }); const wording = copy(currentState);
    const internalCalibration = this.calibrationCoordinator && await this.calibrationCoordinator.calibrate({ principal, birthProfileId, adapter: this.calibrationAdapter, primaryCandidates: relationshipCalibrationCandidates(selection, { now, intent }), primaryDomainRulesVersion: RELATIONSHIP_RULESET_VERSION, adapterContext: { intent, primaryRelationshipEvidence: { d1, d9, parent, pd, transit, ashtakavarga: sav }, strongerWindow: selected, marriageOutlook: primaryMarriageOutlook } });
    const personalisedSelection = applyPersonalisedRelationshipWindow(selection, internalCalibration);
    const result = freeze({ intent, answerability: 'SUPPORTED', state: currentState, summary: wording.summary, currentPhase: currentState, strongerWindow: personalisedSelection, marriageOutlook: primaryMarriageOutlook, whatThisCanMean: freeze([wording.summary]), supportiveFactors: freeze(d1.constructiveSignals), cautionFactors: freeze(d1.cautionSignals), practicalFocus: wording.practicalFocus, detailedAstrology: freeze({ timingEvidence: parent, dashaAndTransit: freeze({ currentPeriod: period, transit }), d1RelationshipFoundation: d1, d9Navamsa: d9, ashtakavarga: sav, calibration }), evidence: freeze({ d1, dasha: freeze({ parent, pd, currentPeriod: period }), d9, transit, ashtakavarga: sav, lifeEvents: calibration }), ruleVersion: RELATIONSHIP_RULESET_VERSION, limitations: freeze(['NO_GUARANTEED_MARRIAGE', 'NO_EXACT_MARRIAGE_DATE', 'NO_DIVORCE_OR_BREAKUP_PREDICTION', 'NO_SPOUSE_IDENTITY', 'LIFE_EVENTS_CONTEXT_ONLY']) });
    const historicalContext = publicHistoricalContext({ domain: 'RELATIONSHIP', calibration: internalCalibration });
    const publicResult = historicalContext ? freeze({ ...result, historicalContext }) : result;
    return includeInternalCalibration && internalCalibration ? freeze({ ...publicResult, internalCalibration }) : publicResult;
  }
}
module.exports = { RelationshipAnswerService, RelationshipIntent, RELATIONSHIP_RULESET_VERSION, relationshipFactor, d1Evidence, d9Evidence, parentEvidence, refinement, transitEvidence, state, candidates, coalesce, rank, customerFacingCandidatePool, marriageOutlook, selectedMarriageOutlook, retrospectiveSampleInstants, reconstructRelationshipRetrospectiveEvidence, relationshipCandidateId, relationshipCandidateCohort, relationshipRankingGroup, relationshipCalibrationCandidates, relationshipWindowSelection, applyPersonalisedRelationshipWindow };
