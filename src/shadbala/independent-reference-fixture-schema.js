'use strict';

// Declarative contract only. No external golden fixture is included or implied.
const INDEPENDENT_REFERENCE_FIXTURE_SCHEMA_VERSION = 'shadbala-independent-reference-fixture-v1';
const REQUIRED_FIXTURE_FIELDS = Object.freeze(['fixtureId', 'authority', 'reference', 'input', 'conventions', 'expected', 'toleranceVirupas']);
const EXPECTED_COMPONENTS = Object.freeze(['sthana', 'dig', 'kala', 'cheshta', 'naisargika', 'drik', 'totalVirupas']);
function validateIndependentReferenceFixture(fixture) {
  if (!fixture || typeof fixture !== 'object' || Array.isArray(fixture)) throw new TypeError('fixture must be an object.');
  for (const field of REQUIRED_FIXTURE_FIELDS) if (!(field in fixture)) throw new RangeError(`fixture.${field} is required.`);
  if (fixture.authority !== 'owner-supplied-independent-reference') throw new RangeError('fixture.authority must identify an owner-supplied independent reference.');
  if (typeof fixture.toleranceVirupas !== 'number' || !Number.isFinite(fixture.toleranceVirupas) || fixture.toleranceVirupas < 0) throw new RangeError('fixture.toleranceVirupas must be a non-negative finite number.');
  return Object.freeze({ ...fixture, schemaVersion: INDEPENDENT_REFERENCE_FIXTURE_SCHEMA_VERSION });
}
module.exports = { INDEPENDENT_REFERENCE_FIXTURE_SCHEMA_VERSION, REQUIRED_FIXTURE_FIELDS, EXPECTED_COMPONENTS, validateIndependentReferenceFixture };
