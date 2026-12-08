# Shadbala Sprint 3 — Component Decisions

This is a focused implementation decision record. It supplements, and does not supersede, `SHADBALA-METHODOLOGY-SPECIFICATION.md` at commit `ab15373`.

## Sthana Bala and Dig Bala

| Component | BPHS source | Determination | Reusable TaraVerse input | Decision / external evidence required |
|---|---|---|---|---|
| Uccha | BPHS 27.1–2, Santhanam vol. 1 | lesser circular distance from exact debilitation ÷ 3; `[0,60]` virupas | canonical sidereal longitude; seven exact debilitation points in `dignity` | Implemented and internally tested. Independent fixture needs longitude, raw distance, raw Uccha virupas. |
| Saptavargaja | BPHS 27.3 | Sum score across D1, D2, D3, D7, D9, D12, D30 | existing Varga mappings; D1 dignity/maitri | **Blocked.** Owner must approve an edition/page transcription of every dignity score and the great-friend/great-enemy relationship convention, then give all seven individual Varga scores for ≥10 independent charts. |
| Ojayugma Rasyamsa | BPHS 27.4 | sign and Navamsha parity contributions | D1/D9 are available | **Blocked.** The controlled edition must explicitly identify the sex/neutral treatment for every one of the seven grahas (in particular Saturn) and Mercury’s exceptional treatment. Supply per-Rashi and per-D9 raw values. |
| Kendradi | BPHS 27.5 | Kendra 60; Panaphara 30; Apoklima 15 | whole-sign house engine | **Blocked.** BPHS wording does not choose TaraVerse’s house-point convention. Whole-sign grouping is possible but not approved as software-compatible. Owner must choose whole-sign or a named cusp/house system and give boundary fixtures. |
| Drekkana | BPHS 27.6 | 15 based on source-specified graha class and 1st/2nd/3rd Drekkana; otherwise 0 | D3 / exact degree-in-sign | **Blocked.** Approve the seven-graha sex/neutral table in the controlling edition and provide all class/ordinal fixture results. |
| Dig | BPHS 27.8–9 | strength is angular distance from the planet’s weak point ÷ 3; `[0,60]` | canonical longitudes, provisional Ascendant only | **Blocked.** Need authoritative ecliptic Ascendant, Descendant, MC and IC at the birth instant, plus owner selection of ecliptic-angle (recommended) versus another defined house-point convention. Existing whole-sign houses are not valid substitutes. |

Sthana total is unavailable unless all five source-approved subcomponents are calculated under the same ruleset. No component receives a zero merely because it is not implemented.

## Smallest isolated angular extension

Extend the production ephemeris adapter output, without changing the shared API, with an internal immutable `angles` payload:

```js
{ ascendantDegrees, descendantDegrees, midheavenDegrees, imumCoeliDegrees,
  coordinateSystem: 'sidereal-ecliptic-of-date', provider, providerVersion, flags }
```

Validate normalized `[0,360)` values and `descendant = normalize(ascendant + 180)`, `imumCoeli = normalize(midheaven + 180)`. The current development provider's Ascendant is explicitly provisional, so it may support mathematical tests only—not independently validated Dig Bala fixtures. No new route, API, or production configuration is authorized by this decision record.

## Remaining decision matrix

| Area | Source evidence / competing convention | Recommendation | Exact external evidence | Can proceed independently? |
|---|---|---|---|---|
| Kala Bala | BPHS 27.10–20; software differs on apparent/civil time, unequal hora, Paksha Mercury, and Ayana | Use local apparent time and sunrise/sunset only after edition and ephemeris conventions are approved | sunrise/sunset, apparent time, declination/obliquity, calendar lords, every Kala subscore | No |
| Cheshta Bala | BPHS 27.21–25 has motion states and a mean/true/sighrocca construction; software shortcuts differ | Prefer the source computation after ephemeris can expose all inputs; do not convert motion labels to scores | mean/true longitudes, sighrocca, state, raw Cheshta result for every graha | No |
| Drik Bala | BPHS 27.27+ degree-sensitive aspects; current engine provides only full rashi aspects | Approve a fractional/sphuta aspect formula and benefic/malefic aggregation before coding | source-to-target aspect contributions, special aspects, net Drik per graha | No |
| Planetary war | eligibility and transfer conventions vary | Keep excluded until the owner chooses a controlled method | participants, eligibility facts, transfer arithmetic, result | No |
| Minimums | BPHS 27.32–33; same values recorded in methodology | Retain seven-planet thresholds, but apply only to a complete independently validated total | complete raw total and threshold comparison for each graha | Data only; no calculation change |

## Reference-output checklist

For each owner-supplied fixture, supply unrounded values and the producing product/version, ayanamsha, coordinate system, source edition, time/place, and tolerance. In addition to all existing core fields, require:

1. Sthana: Uccha, each of seven Saptavargaja placements/scores, Rashi and Navamsha Ojayugma contributions, Kendradi category/value, Drekkana ordinal/value, and raw Sthana total.
2. Dig: Ascendant, Descendant, MC, IC; named strong/weak point; angular distance; raw virupas.
3. Kala/Cheshta/Drik/war: every primitive input and intermediate contribution, not just component totals.

No external fixture is currently present; validation remains `internalMathematicalOnly` for Uccha/Naisargika and `notIndependentlyValidated` for the partial engine.

## Sprint 4 recommendation

First obtain the controlling-edition transcription and three decomposed fixtures for Ojayugma and Drekkana. If their seven-graha classification table is approved, implement those two pure Varga/longitude adapters plus boundary tests. Leave Saptavargaja, Kendradi and Dig unavailable until their separate decisions and independent fixtures arrive.
