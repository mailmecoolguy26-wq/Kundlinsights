'use strict';

const { deriveVargaFromSiderealLongitude } = require('../varga/derive-varga-from-sidereal-longitude');
const { ENGINE_ID, ENGINE_VERSION } = require('./reference-data');

function calculateKarakamsha({ charaKarakas, d9ByBody } = {}) {
  if (!charaKarakas || charaKarakas.calculationStatus !== 'complete' || !charaKarakas.charaKarakas || !charaKarakas.charaKarakas.AK) throw new RangeError('Karakamsha requires a complete Chara Karaka result with an unambiguous Atmakaraka.');
  const atmakaraka = charaKarakas.charaKarakas.AK;
  const evidence = charaKarakas.rankedBodies && charaKarakas.rankedBodies.find((item) => item.body === atmakaraka);
  if (!evidence) throw new RangeError('Chara Karaka result is missing Atmakaraka longitude evidence.');
  const derived = deriveVargaFromSiderealLongitude('D9', evidence.canonicalSiderealLongitudeDegrees);
  const supplied = d9ByBody && d9ByBody[atmakaraka];
  if (supplied && (!supplied.varga || supplied.varga.id !== 'D9' || !supplied.resultingRashi || supplied.resultingRashi.rashiIndex !== derived.resultingRashi.rashiIndex)) throw new RangeError('Supplied D9 result contradicts the validated Navamsha calculation for Atmakaraka.');
  return Object.freeze({ engineId: ENGINE_ID, engineVersion: ENGINE_VERSION, calculationStatus: 'complete', rulesetId: 'jaimini-karakamsha-d9-v1', charaKarakaRulesetId: charaKarakas.rulesetId, atmakaraka, karakamshaRashi: derived.resultingRashi, navamsha: derived, terminology: Object.freeze({ karakamsha: 'D9/Navamsha rashi occupied by the selected Atmakaraka.', excluded: Object.freeze(['D1 Atmakaraka rashi is not Karakamsha.', 'No Karakamsha house or interpretive convention is calculated.']) }), limitations: Object.freeze(['Uses the existing D9 engine; no Varga mathematics is duplicated.']), provenance: Object.freeze({ vargaRulesetId: derived.varga.rulesetVersion, source: 'Jaimini methodology record: Karakamsha definition.' }) });
}
module.exports = { calculateKarakamsha };
