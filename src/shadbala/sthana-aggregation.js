'use strict';
const { SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID } = require('./reference-data');
const { calculatedComponent, unavailableComponent, freeze } = require('./contracts');
const { scoreSaptavargajaDignity } = require('./sthana-bala');
const REQUIRED_VARGAS = Object.freeze(['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30']);
const REQUIRED_STHANA = Object.freeze(['ucchaBala', 'saptavargajaBala', 'ojayugmaBala', 'kendradiBala', 'drekkanaBala']);

function calculateSaptavargajaBala(evidence) {
  if (!Array.isArray(evidence) || evidence.length !== REQUIRED_VARGAS.length) throw new RangeError('Saptavargaja requires exactly seven explicitly classified Varga evidence records.');
  const seen = new Set(); let total = 0; const trace = [];
  for (const item of evidence) {
    if (!item || typeof item !== 'object' || !REQUIRED_VARGAS.includes(item.vargaId) || seen.has(item.vargaId)) throw new RangeError('Saptavargaja evidence must have unique supported Varga ids.');
    if (!item.provenance || typeof item.provenance !== 'object') throw new TypeError(`Saptavargaja ${item.vargaId} requires provenance.`);
    if (item.rulesetId !== SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID) throw new RangeError(`Saptavargaja ${item.vargaId} has incompatible ruleset.`);
    const rawVirupas = scoreSaptavargajaDignity(item.dignityStatus); seen.add(item.vargaId); total += rawVirupas; trace.push(Object.freeze({ vargaId: item.vargaId, dignityStatus: item.dignityStatus, rawVirupas, provenance: Object.freeze({ ...item.provenance }) }));
  }
  if (seen.size !== REQUIRED_VARGAS.length) throw new RangeError('Saptavargaja evidence omits a required Varga.');
  return calculatedComponent('saptavargajaBala', total, { unit: 'virupa', vargas: freeze(trace), classificationPolicy: 'caller-supplied-explicit-provenance; no-dignity-inference' }, SHADBALA_SANTHANAM_ENGINEERING_RULESET_ID);
}
function calculateSthanaBala(components) {
  if (!components || typeof components !== 'object') throw new TypeError('Sthana components are required.');
  const missing = REQUIRED_STHANA.filter((id) => !components[id] || components[id].availability !== 'calculated');
  if (missing.length) return unavailableComponent('sthanaBala', missing, 'Sthana Bala requires all five calculated source-compatible subcomponents.');
  const rulesets = new Set(REQUIRED_STHANA.map((id) => components[id].rulesetId));
  if (rulesets.size !== 1) return unavailableComponent('sthanaBala', REQUIRED_STHANA, 'Sthana Bala subcomponents must use one compatible ruleset.');
  return calculatedComponent('sthanaBala', REQUIRED_STHANA.reduce((sum, id) => sum + components[id].rawVirupas, 0), { unit: 'virupa', subcomponents: freeze(Object.fromEntries(REQUIRED_STHANA.map((id) => [id, components[id]]))) }, [...rulesets][0]);
}
module.exports = { REQUIRED_VARGAS, REQUIRED_STHANA, calculateSaptavargajaBala, calculateSthanaBala };
