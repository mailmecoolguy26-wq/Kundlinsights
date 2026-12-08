# Traditional Astrology customer eligibility manifest

This manifest is an integration gate, not a claim that every listed computation is a completed customer feature.

| Capability | Status | Release handling |
| --- | --- | --- |
| Moon-based Nakshatrafal V1 | READY_FOR_INTEGRATION | Expose only from canonical Moon longitude, with reflection/limitation copy. |
| Planetary dignity: own sign, Moolatrikona, exaltation, debilitation, friendship, retrograde | READY_FOR_INTEGRATION | Render separate facts; never call this Shadbala or score it. |
| Combustion | READY_FOR_INTEGRATION | Render only determined engine status and threshold provenance. |
| Parashari Graha Drishti | READY_FOR_INTEGRATION | Full positional Graha Drishti only; exclude Jaimini and fractional aspects. |
| Existing nine Yogas | READY_FOR_INTEGRATION | Show rule detection and the non-guarantee notice. |
| BAV / SAV | READY_FOR_INTEGRATION | Preserve raw marks, provenance, and no interpretation thresholds. |
| Trikona / Ekadhipatya Shodhana | READY_FOR_INTEGRATION | Preserve stepwise calculation outputs; no inferred meanings. |
| Pinda | READY_FOR_INTEGRATION | Preserve source ruleset and units; no threshold. |
| D1 calculated chart | READY_FOR_INTEGRATION | Factual placements only. |
| D9 and D10 calculated charts | READY_FOR_INTEGRATION | Existing approved chart behavior; do not replace their existing presentation or timing engines. |
| D2, D4, D7, D16, other Vargas | REQUIRES_REFERENCE_VALIDATION | Keep hidden; no certification or public endpoint until required fixtures are accepted. |
| Planet-specific Nakshatrafal | REQUIRES_METHODOLOGY_APPROVAL | Contract must return unavailable; calculated placement can remain internal context. |
| Varg Faladesh | REQUIRES_METHODOLOGY_APPROVAL | Fact container only; hide interpretation section or show its unavailable state. |
| Calculation internals and experimental rule variants | INTERNAL_ONLY | Never expose raw/internal-only provenance as a customer conclusion. |

## Commit dependency order

1. `e500e6c` — presentation contracts/components.
2. `91739bc` — Moon Nakshatrafal and conservative Varg framework.
3. The integration-package commit created after this manifest — owner guidance and conservative planet-specific boundary.

## Required integration inventory

- Backend: `src/application/traditional-astrology/index.js` plus its presentation, Nakshatrafal, and Varg modules. Add a feature-owned application service and protected API routes in the release workspace only.
- Flutter: `mobile/lib/features/traditional_astrology/domain/traditional_astrology.dart` and `presentation/traditional_astrology_components.dart`. Connect through a feature-owned repository/controller, not global bootstrap changes in this branch.
- Kundli insertion: after existing chart facts, render Nakshatrafal; after eligible D9/D10, render facts/Drishti/Yogas/Ashtakavarga; retain unavailable Varg Faladesh state rather than suggesting a reading exists.
- Access: derive every result from the authenticated active profile; reject profile-scope mismatch before calculation. Evaluate existing entitlement policy before premium sections while keeping safety copy universal.
- States: host-screen loading/error states, `NakshatrafalPanel` unavailable state, and `VargFaladeshPanel` unavailable state; do not silently omit a calculation error as if it were a negative astrological fact.
- Regression: run the contracts, Varga/dignity/Drishti/Yoga/Ashtakavarga suites, focused Flutter test, `flutter analyze`, authorization tests in the integration workspace, and `git diff --check`.
