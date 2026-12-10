# Shadbala Sprint 6A — Authoritative Angle and Kala Dependencies

## Dig Bala adapter status

The current `SwissNativeAdapter.calculateAscendant()` calls `houses_ex2(jdUt, SEFLG_SIDEREAL, latitude, longitude, 'W')` and returns only `data.points[0]`, the native Lahiri Ascendant. `SwissEphemerisProvider` deliberately exposes this one point as `bodies.Ascendant` and declares `houseCuspsExposed: false`.

Therefore a Shadbala production angle adapter cannot be implemented from current shared output: Descendant, MC and IC are absent. The pure `src/shadbala/dig-bala.js` calculator remains the isolated mathematical endpoint only.

Required shared-provider release integration (not performed in this sprint): return native `houses_ex2` angle fields for Ascendant, MC, Descendant and IC from the same `jdUt`, WGS84 observer, `SEFLG_SIDEREAL`, `SE_SIDM_LAHIRI`, ephemeris manifest, and returned flags. The adapter must provide normalized `[0,360)` sidereal ecliptic values, provenance, and verify opposing axes before Shadbala consumes them. It must not derive angles from whole-sign houses or artificial midpoints.

## Kala Bala availability

BPHS ch. 27 Sanskrit/translation cross-check: vv. 9–12 cover Natonnata, Paksha and Tribhaga; v. 13 gives year/month/day/hora strengths; vv. 15–17 concern Ayana. Sprint 4 records the material differences: Natonnata Mercury is 60; Tribhaga day allocation Mercury/Sun/Saturn, night allocation Moon/Venus/Mars, Jupiter independently 60; Paksha groups Moon/Mercury/Venus/Jupiter against the complementary malefic side.

No Kala code is added because each proposed calculation needs an approved, materialized contract not currently present:

| Component | Missing decision/input |
|---|---|
| Natonnata | Apparent local solar time and source-approved conversion/scaling at noon/midnight boundaries. Civil clock time is prohibited. |
| Tribhaga | Authoritative sunrise/sunset for the WGS84 place and instant; polar/no-sun boundary policy. |
| Paksha | Owner-approved Mercury condition and exact Moon special treatment, despite available Sun/Moon longitude elongation. |
| Varsha/Masa/Dina/Hora | Calendar basis and planetary-hour convention. |
| Ayana | Declination/obliquity input and approved formula. |
| Planetary war | Eligibility/victor rule and required astronomy values. |

The partial engine continues to mark Kala unavailable and cannot issue a complete Shadbala total, ratio, percentage, or strength classification.
