# Traditional Astrology December integration package

## Release recommendation

Include the isolated presentation package behind existing authenticated, profile-scoped birth-chart access. Publicly expose only D1 factual placements and the already validated D9/D10 charts. Keep D2/D4/D7/D16 and all other Vargas out of public navigation until the evidence below is supplied. Nakshatrafal V1 may be exposed as a Moon-only reflection with its limitation copy; do not expose planet-specific Nakshatrafal or Varg Faladesh interpretation.

## Customer section order

1. D1 calculated placements and customer limitation.
2. Birth Nakshatra reflection (Moon only), then unavailable state when placement is absent.
3. Eligible D9/D10 calculated charts.
4. Planetary dignity, retrograde, combustion, and friendship as separate facts—not Shadbala.
5. Parashari Graha Drishti, then existing nine Yoga detections.
6. Ashtakavarga BAV/SAV/Shodhana/Pinda values with provenance and no thresholds.
7. Varg Faladesh status: unavailable pending approved chart-specific methodology.

Use the isolated entry points in `mobile/lib/features/traditional_astrology`: `TraditionalChartHeader`, `NakshatrafalPanel`, `PlanetaryFactsPanel`, `YogaDetectionPanel`, `AshtakavargaValuesPanel`, and `VargFaladeshPanel`. Loading uses the host screen's existing progress state; empty/error uses the existing `states.dart` components; each contract's limitation field must remain visible.

## Required API/application wiring

Add versioned, profile-scoped endpoints owned by the release workspace. Resolve the active authenticated principal and birth profile before calculating; never accept an arbitrary profile identifier without the existing authorization gate. Build results from these isolated adapters only:

- `chartContract` for eligibility-gated chart placements.
- `birthNakshatrafal` from canonical Moon longitude; never delegate placement calculation to an LLM.
- `planetaryFactsContract`, `grahaDrishtiContract`, `yogaContract`, `ashtakavargaContract`.
- `vargFaladesh` only as its current unavailable/facts container.

Shared changes required from the release owner: protected API composition/routes, a feature-owned controller/repository, and screen insertion points in Kundli/Detailed Astrology. Do **not** change the divisional adapter, Tara orchestrator, frozen Career/Marriage methods, entitlement configuration, global router, or bootstrap in this worktree. Entitlements must be evaluated before returning a paid/premium presentation section, while calculation provenance and limitation text stay identical for all consumers.

## Regression checklist

- Profile authorization and wrong-profile rejection.
- All 27 Nakshatra × 4 Pada mapping; missing/contradictory canonical coordinates.
- D1/D9/D10 response schema and eligibility enforcement.
- Existing Varga, dignity/combustion, Drishti, Yoga, and Ashtakavarga suites.
- Flutter loading, unavailable, error, expansion, and accessibility states.
- `flutter analyze`, `git diff --check`, and a production-profile privacy scan.

## Exact owner-supplied fixtures required

For D2, D4, D7, and D16, supply at least two diverse charts each from independent tools with declared birth date/time/place, sidereal zodiac, ayanamsha, node type, and exact Ascendant plus all planetary sign/degree placements. Include cases at each subdivision boundary (exact/below/above) and record tool/version/settings screenshots or exports. Reconcile differences only by declared convention; never alter mathematics to match undocumented output.
