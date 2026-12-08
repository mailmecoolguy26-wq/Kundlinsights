# Independent Jaimini reference validation

Use the progressive JSON form at `tests/jaimini/fixtures/owner-reference-input.template.json`. Keep completed owner data outside source control when it contains private birth data.

Run an exact export comparison:

```sh
node scripts/jaimini-compare-reference.js /absolute/path/to/reference.json /absolute/path/to/report.md
```

The command writes the full machine-readable JSON report to stdout and, when the second path is given, a human-readable Markdown report. It exits non-zero for malformed, incomplete, or incompatible evidence.

Mandatory exact exports: calculator/version and lineage; birth time/location/timezone; sidereal ayanamsha and mean-node setting; Ascendant and every required canonical longitude; D9 body signs; both Karaka rankings/assignments; full Chara Dasha settings and MD/AD timestamps. Screenshots can establish the visible calculator/version, settings, role labels, D9 signs, and sign sequence, but cannot certify longitude precision, Rahu raw/effective evidence, co-lord traces, or timestamp tolerances. Those require a numerical export or manually transcribed exact values.

Synthetic harness fixtures are test-only. They are never independent validation and must not be used as expected owner reference output.
