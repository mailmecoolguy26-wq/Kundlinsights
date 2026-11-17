#!/usr/bin/env node
'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { MarriageV2CertificationHarness, createLocalMarriageEvidenceProvider } = require('../src/development/marriage-v2-certification-harness');
const { createDevelopmentAstrology } = require('../src/runtime/create-development-astrology');

function argument(name) { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : null; }

async function main() {
  const inputPath = argument('--input'); const outputPath = argument('--output');
  if (!inputPath || !outputPath) throw new Error('Usage: node scripts/run-marriage-v2-certification.js --input <local-cohort.json> --output <report.json>');
  const resolvedInput = path.resolve(inputPath); const resolvedOutput = path.resolve(outputPath); const allowedDirectory = path.resolve('tmp/marriage-v2-certification');
  if (!resolvedInput.startsWith(`${allowedDirectory}${path.sep}`)) throw new Error('Marriage certification input must remain under tmp/marriage-v2-certification/.');
  if (resolvedOutput !== allowedDirectory && !resolvedOutput.startsWith(`${allowedDirectory}${path.sep}`)) throw new Error('Marriage certification output must remain under tmp/marriage-v2-certification/.');
  const input = JSON.parse(await fs.readFile(resolvedInput, 'utf8'));
  const astrology = createDevelopmentAstrology();
  const evidenceProvider = createLocalMarriageEvidenceProvider(astrology);
  const report = await new MarriageV2CertificationHarness({ evidenceProvider }).run(input);
  await fs.mkdir(path.dirname(resolvedOutput), { recursive: true, mode: 0o700 });
  await fs.writeFile(resolvedOutput, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
  const { summary, v1, v2, comparison } = report;
  process.stdout.write(`Marriage V2 certification: profiles=${summary.profiles} events=${summary.events} v1Covered=${v1.coveredEvents} v2Covered=${v2.coveredEvents} retained=${comparison.retainedEvents} lost=${comparison.lostEvents} gained=${comparison.gainedEvents} candidateReductionPct=${comparison.candidateReductionPct}\n`);
}

main().catch((error) => { process.stderr.write(`Marriage V2 certification failed: ${error.message}\n`); process.exitCode = 1; });
