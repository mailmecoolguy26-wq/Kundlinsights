# TaraVerse Jaimini engine — methodology decision record

Status: research/specification only.  No Jaimini output is connected to Career, Marriage V2, shared APIs, routing, or production configuration.

## Scope and separation

This is a separately versioned, deterministic calculation engine for:

- Chara Karakas from D1 longitudes;
- Karakamsha and Jaimini Rashi Drishti;
- Chara Dasha and its sign subperiods.

It is not a Vimshottari extension.  It consumes natal facts and returns Jaimini facts. Interpretation, compatibility with another dasha, event claims, and Marriage V2 wiring are out of scope until independent validation and a separate approval.

## Phase 1 — Chara Karakas

### Candidate rulesets (do not merge)

| Decision | Seven-karaka ruleset | Eight-karaka ruleset |
| --- | --- | --- |
| Eligible bodies | Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn | the seven above plus Rahu |
| Ordered roles | AK, AmK, BK, MK/PK, PiK, GK, DK (the middle-role naming/merger must be explicitly selected) | AK, AmK, BK, MK, PiK, PuK, GK, DK |
| Rahu | excluded; a documented variant only adds it on a qualifying tie | always included, with reverse within-sign progress |
| Default recommendation | none | proposed default after owner approval: `jaimini-chara-karaka-8-rahu-reversed-v1` |

`AK` is the highest ranked body, `AmK` second, `BK` third, `MK` fourth, `PiK` fifth, `PuK` sixth (eight-karaka only), `GK` penultimate, and `DK` last.  DK must remain isolated from relationship products.

### Ranking contract

1. Use canonical sidereal longitude and derive `degreesWithinRashi` in `[0, 30)`; never rank absolute zodiacal longitude.
2. For Sun through Saturn, `rankProgress = degreesWithinRashi`.
3. For Rahu under an eight-karaka reverse-node policy, `rankProgress = 30 - degreesWithinRashi`.  Preserve both raw and effective values in output.
4. Sort descending by effective progress.  AK is first and DK is last.
5. Compare unrounded values. A display rounded to degrees/minutes must never alter rank.
6. Exact equality means equality under an explicit comparison precision. Recommended engine policy: retain provider precision, compare in decimal arcseconds to 1e-9 arcseconds, and mark values within that threshold as a `precisionTie` rather than inventing a winner.
7. For an exact tie, first compare minutes and seconds if supplied separately; with canonical decimal degrees this is naturally the same comparison. If still tied, return an unresolved tie result, with no assigned roles for the affected ranks. Do not use planet name, body order, or provider order as a silent tie-breaker.
8. Normalize `360` to `0`; boundaries use `[0, 30)`. At `0°` Rahu's effective progress is `30°`; this is a deliberate endpoint convention that must be golden-tested. Input must contain finite longitudes and one model-consistent node position.

An alternate policy which reverses every retrograde planet is attested in commentary but is incompatible with the Rahu-only practice; it must be a new ruleset, not an option hidden in the default.

### Source evidence

Jaimini Sutras 1.1.10–19 recognize seven and eight body schemes. BPHS chapter 32 describes ranking within a sign, the Rahu reverse treatment, and the roles. Rao's commentary says to resolve equal degrees with minutes then seconds. See source register below.

## Phase 2 — structural calculations

### Karakamsha

`karakamshaRashi` is the D9/Navamsha resulting rashi occupied by the selected AK. Input: an already-resolved AK and the D9 result derived from that same AK canonical sidereal longitude. It is not a new house calculation and it is not the D1 AK sign. Return the D9 subdivision/rashi and a reference to the Chara Karaka ruleset that selected AK.

No Karakamsha interpretive rules or D9 house/cusp claims are proposed in this slice.

### Rashi Drishti

This is sign aspect, independent of Parashari graha drishti and degree orb.

- Movable: Aries, Cancer, Libra, Capricorn. Each aspects the three fixed signs other than the adjacent following fixed sign.
- Fixed: Taurus, Leo, Scorpio, Aquarius. Each aspects the three movable signs other than the adjacent preceding movable sign.
- Dual: Gemini, Virgo, Sagittarius, Pisces. Each aspects the other three dual signs.

Return sign-to-sign edges and the bodies occupying each target sign; no fractional aspect strength or longitude orb is used. The graph is symmetric under this conventional matrix. Boundary status of a planet is determined by the existing normalized-longitude classifier before the graph is evaluated.

### Required inputs and reusable components

| Need | Existing reusable component | Constraint |
| --- | --- | --- |
| Canonical longitude and sign | `src/jyotish/classify-sidereal-longitude.js` | require canonical sidereal input; retain original provider provenance |
| D1 whole-sign mapping | `src/bhava/calculate-rashi-houses.js` | useful only where a Jaimini result explicitly needs houses; drishti itself needs signs |
| Sign classes | `src/varga/reference-data.js` (`SIGN_CLASSIFICATIONS`) | modality lists are exactly the required input |
| D9 | `src/varga/derive-varga-from-sidereal-longitude.js` | consume its versioned D9 mapping; do not recalculate independently |
| Classical seven-lord sign lords | `src/dignity/reference-data.js` / `src/bhava/reference-data.js` | Chara Dasha needs a separately versioned node co-lord policy |
| Immutable, provenance-rich result pattern | `src/dasha/*`, golden fixture harness | reuse conventions, not Vimshottari code or rulesets |

## Phase 3 — Chara Dasha

"Chara Dasha" is not implementation-unique. The following items are independently selectable and must form one named, immutable profile.

### Candidate methodology profile: `chara-dasha-bphs-jaimini-count-v1` (approval required)

1. **Starting sign and sequence direction:** determine the initial sign from the ascendant under the chosen recension/lineage, and determine global sequence direction from the ninth sign from lagna under its stated `odd/even-pada` policy. Do not infer this from duration-counting direction.
2. **Period sequence:** traverse every sign once in that global direction. A cycle is chart-dependent in duration but contains twelve sign mahadashas.
3. **Duration:** for each dasha sign, count to the natal rashi occupied by its selected lord in the sign's own forward/reverse `pada` direction; number of steps is years. A lord in its own sign produces 12 years, rather than zero.
4. **Per-sign count direction:** keep explicit: Aries–Gemini and Libra–Sagittarius forward; Cancer–Virgo and Capricorn–Pisces reverse. This is distinct from the global sequence direction.
5. **Scorpio/Aquarius lordship:** use a separate profile switch. One documented BPHS/Jaimini reading assigns Scorpio Mars/Ketu and Aquarius Saturn/Rahu, then selects the co-lord by a strength cascade: occupancy/number of accompanying bodies, rashi strength (dual > fixed > movable), exaltation rank, then larger period count. Node sign lordship and node exaltation are themselves contested and must be displayed in provenance.
6. **Exaltation/debilitation duration adjustment:** a documented tradition adds one year for an exalted lord and subtracts one for a debilitated lord. Other lineages omit it because it can create 0 or 13 years. This is an explicit compatibility choice, not a bug fix.
7. **Subperiods:** one attested approach divides each sign mahadasha into 12 equal sign antardashas, sequenced using that parent sign's direction. Proposed initial contract supports an exact rational duration `mahadashaYears / 12`; civil-time materialization requires a selected dasha-year convention.
8. **Timeline:** periods are half-open `[start, end)`, contiguous, and constructed from rational durations before a single deterministic materialization boundary. Birth instant starts the first selected sign unless the approved lineage specifies a balance/offset; do not borrow a Vimshottari balance rule.

### Competing conventions that must not be silently combined

- initial sign: multiple Chara/Narayana/Sudarshana variants are often described as “Chara Dasha”; owner must name the intended lineage/text.
- global progression direction versus per-sign duration count direction;
- node co-lords (none / Scorpio–Ketu and Aquarius–Rahu / other conventions);
- co-lord strength cascade, especially where exaltation ranks;
- add/subtract-one-year adjustment;
- duration on own sign (12 years is recommended from cited commentary; test externally);
- subperiod order and civil year convention (savana, sidereal, tropical, or date-preserving).

Until approved, implement no Chara Dasha calculator. The engine may expose typed profile definitions only after source text and external target are fixed.

## Phase 4 — independent validation

### Fixture package required

For every fixture, store both original birth data and calculation snapshot:

- birth date, local clock time (including seconds), IANA timezone, latitude/longitude, place label and historical timezone source;
- ephemeris/software name and version, ephemeris files/version, tropical or sidereal mode, ayanamsha name/value, mean/true node, topocentric/geocentric, house model (if shown), and calculation instant in UTC;
- canonical sidereal longitudes for Ascendant, Sun–Saturn, Rahu and Ketu at >= 1 arcsecond precision (prefer 0.01 arcsecond); D1 rashis; D9 results for every body;
- selected 7/8-karaka convention, raw/effective Rahu degree, ordered rankings and all role assignments;
- full Rashi Drishti edge matrix and bodies in each target rashi;
- Chara Dasha profile identifier, initial sign, global direction, each sign's duration direction, chosen lord/co-lord decision trace, duration, sign sequence, AD order/duration, start/end timestamps, and time convention.

Use at least: ordinary control; Rahu near 0° and near 30°; every rashi boundary; a true karaka tie/near-tie; AK D9 boundary; Scorpio co-lord contest; Aquarius co-lord contest; own-sign duration; exalted/debilitated duration adjustment; every global direction class; and epoch/timezone-edge births.

### Comparison rules

Compare independent software only after its settings are recorded. Accept 0 rashi/ranking/aspect/role mismatches. Longitude tolerance: <= 1 arcsecond only when providers/settings cannot be made identical; preferred <= 0.01 arcsecond. D9 and all discrete decisions must match exactly after tolerance-safe boundary handling. Exact dasha boundaries must match to 1 second if the same civil-year convention is configured; otherwise retain a separate expected timeline per convention and never average dates. Near boundaries must show the decision trace and be reviewed manually.

Expected values are owner/external-reference values; the test harness must never backfill an expected value from TaraVerse output.

## Phase 5 — proposed architecture and contracts

```
src/jaimini/
  reference-data.js              // signs, role orders, profile registry (immutable)
  chara-karaka-engine.js         // D1 longitudes -> ranked roles / unresolved tie
  karakamsha.js                  // resolved AK + versioned D9 -> Karakamsha
  rashi-drishti.js               // sign placements -> sign/occupant graph
  chara-dasha-profile.js         // explicitly approved policy only
  chara-dasha-engine.js          // not created until profile approval
  chara-dasha-timeline.js        // rational periods -> selected time convention
  index.js
tests/jaimini/
  fixtures/                      // external expected facts, source metadata
  chara-karaka.test.js
  rashi-drishti.test.js
  karakamsha.test.js
  chara-dasha.test.js
```

`calculateCharaKarakas({ bodies, rulesetId, coordinateProvenance })` returns the normalized D1 facts, raw/effective progress, rank, role or `unresolvedTie`, `rulesetId`, and provenance.

`calculateKarakamsha({ charaKarakas, vargaByBody, requiredVargaRulesetId })` rejects an unresolved AK or mismatched D9 ruleset.

`calculateJaiminiRashiDrishti({ bodies, coordinateProvenance })` returns a declared sign-aspect matrix with occupancy targets; it must never call `src/drishti`'s Parashari engine.

`calculateCharaDasha({ birthInstant, natalBodies, ascendant, profileId, timeConventionId })` is future-only and must validate the entire named profile. Its output must record every branch in its lordship/direction decision trace and never reference Vimshottari modules.

All outputs are immutable, provider-independent after validated input ingestion, and include: `engineId: 'jaimini'`, engine version, ruleset/profile IDs, coordinate/varga/house provenance, boundary policy, and excluded calculations.

## Approval gates, estimate, and first slice

Required owner decisions/material:

1. Authoritative source/lineage for Chara Dasha (book edition/page or named software configured profile) and whether the request is Chara, Narayana, or another similarly named sign dasha.
2. Approve eight-karaka Rahu-reversed as default or nominate seven-karaka; specify the seven-role merger/naming.
3. Node model and ayanamsha must match the external validator (TaraVerse currently advertises Lahiri/Chitrapaksha and has mean-node plumbing).
4. Chara Dasha choices: initial sign, global direction rule, node co-lords, co-lord-strength cascade, exaltation/debilitation adjustment, AD direction/order, and time-year convention.
5. At least three independently generated reference charts with the full fixture package above, including two special-case charts.

Estimated after those decisions: structural slice (Karakas, Karakamsha, Rashi Drishti, tests and fixtures) 3–5 engineering days; Chara Dasha profile/engine/timeline and external comparison harness 5–8 days; additional time for owner-supplied external fixture reconciliation. No estimate includes interpretation or product integration.

Recommended first implementation slice: **only `chara-karaka-8-rahu-reversed-v1`, Karakamsha, and Rashi Drishti**, with fixture-driven tests and provenance. It is deterministic, requires no unresolved Chara Dasha lineage choice, and remains completely disconnected from Marriage V2/Career.

## Source register

- Jaimini Upadesha Sutras, B. Suryanarayana Rao translation: 1.1.2–4 (Rashi Drishti) and 1.1.10–19 (Chara Karakas). Online scan: https://www.vedische-astrologie-schule.de/index_htm_files/Jaimini%20Sutras%20gegliedert.pdf
- Jaimini Maharishi's Upadesa Sutras commentary/translation, lines discussing seven/eight Chara Karakas, Rahu, precision, and equal ADs: https://storage.yandexcloud.net/j108/library/znt9qlo0/Maharishi_Jaimini_-_Jaimini_Maharishi%27s_Upadesa_Sutras.pdf
- Brihat Parashara Hora Shastra, chapter 32 (Chara Karakas), chapter 46 (Dasha and sign-lord rules), chapter 8 (Rashi Drishti). Cross-reference index: https://jatakaveda.com/library/parashara-jaimini/
- `vedaksha-vedic` Chara Dasha implementation notes, used as a clearly labelled modern implementation reference—not sole authority—for its cited source passages and competing-policy inventory: https://docs.rs/vedaksha-vedic/latest/vedaksha_vedic/dasha/chara/index.html

