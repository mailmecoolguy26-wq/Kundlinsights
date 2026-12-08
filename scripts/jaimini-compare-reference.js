'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { runJaiminiReferenceValidation, formatJaiminiValidationReport } = require('../src/jaimini');
const fixturePath = process.argv[2];
if (!fixturePath) { process.stderr.write('Usage: node scripts/jaimini-compare-reference.js <fixture.json> [report.md]\n'); process.exitCode = 2; } else {
  try { const fixture = JSON.parse(fs.readFileSync(path.resolve(fixturePath), 'utf8')); const report = runJaiminiReferenceValidation({ fixture }); const markdown = formatJaiminiValidationReport(report); if (process.argv[3]) fs.writeFileSync(path.resolve(process.argv[3]), markdown); process.stdout.write(`${JSON.stringify(report, null, 2)}\n`); }
  catch (error) { process.stderr.write(`${error.code || 'VALIDATION_ERROR'}: ${error.message}\n`); process.exitCode = 1; }
}
