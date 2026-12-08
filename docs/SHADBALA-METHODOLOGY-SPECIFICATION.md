# TaraVerse Shadbala Methodology Specification

**Status:** proposal; no production calculator is authorized by this document.  
**Scope:** natal Shadbala for the seven visible grahas (Sun through Saturn), in virupas. Rahu and Ketu are out of scope.  
**Proposed ruleset id:** `bphs-shadbala-core-v1` (only after the decisions in §8).  
**Coordinate authority:** the existing canonical sidereal longitude, intended to be native Swiss Ephemeris Lahiri in production.

## 1. Evidence, terminology, and non-claims

The controlling textual source is *Brihat Parashara Hora Shastra* (BPHS), chapter 27, “Evaluation of Strengths”. This specification uses the English rendering published by R. Santhanam, *Brihat Parashara Hora Shastra*, vol. 1, Ranjan Publications, ch. 27, pp. 263–285 (online scan: [pp. 266–85](https://storage.yandexcloud.net/j108/library/hr6fkynz/Maharishi_Parashara_-_Brihat_Parasara_Hora_Sastra_%28Vol._1%29.pdf#page=266)). A verse-by-verse Sanskrit/transliteration check is available at [Enjoy Learning Sanskrit, BPHS ch. 27](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-27/). These web copies are aids to verification, not a claim about a critical edition.

Supporting comparison source: Mantreswara, *Phaladeepika*, tr. V. Subrahmanya Sastri, 2nd ed. (1950), chapter 4 (OCR scan [here](https://www.wisdomlib.org/uploads/ocr/essays/phaladeepika/phaladeepika-2nd-ed-1950-by-v-subrahmanya-sastri-text.pdf)). It is corroboration, not permission to silently replace BPHS rules.

`virupa` (also shasti-amsha in software output) is the working unit. `1 rupa = 60 virupas`; conversion is exact division/multiplication by 60. Keep all internal quantities as IEEE-754 number or decimal at full provider precision; display only at the presentation boundary. A computed component is never rounded before it is summed. Proposed display: 2 decimal virupas and 2 decimal rupas, with unrounded `rawVirupas` retained. This is a product convention, not a classical instruction.

All angular ranges are normalized to `[0°, 360°)`. An exact sign/subdivision boundary belongs to the next half-open interval. Angular distances used by Uccha, Dig and Drik are the lesser circular separation in `[0°, 180°]`, unless a component explicitly says otherwise. Every result must retain source, edition/translation, ruleset id, coordinate provenance, and convention decisions.

## 2. Required input contract

```ts
type ShadbalaInput = {
  subject: {
    localDate: string; localTime: string; timezone: string;
    latitude: number; longitude: number; // WGS84
  };
  instantUtc: string;
  sidereal: { system: 'Lahiri / Chitrapaksha'; provider: string; version: string;
    ayanamshaDegrees?: number; calculationStatus: 'PRODUCTION_AUTHORITATIVE' };
  bodies: Record<'Sun'|'Moon'|'Mars'|'Mercury'|'Jupiter'|'Venus'|'Saturn'|'Ascendant', {
    canonicalSiderealLongitudeDegrees: number;
    longitudeSpeedDegreesPerDay?: number;
    motion?: 'direct'|'retrograde'|'stationary';
  }>;
  temporal?: { localApparentTime?: string; sunriseUtc?: string; sunsetUtc?: string;
    solarDeclinationDegrees?: number; obliquityDegrees?: number; weekday?: string };
  ephemerisExtras?: { meanLongitudes?: Record<string,number>; trueLongitudes?: Record<string,number>;
    mandaApogeeLongitudes?: Record<string,number>; sighraApogeeLongitudes?: Record<string,number> };
};
```

The present Layer 1 provides subject time/place, UTC, canonical sidereal longitudes, longitude speed/motion, and Ascendant. It does **not** provide authoritative sunrise/sunset, local apparent time, solar declination/obliquity, mean longitudes, mandocca/sighrocca, or a production-qualified astronomy result in normal development mode. A full result must reject an absent required input; it must not derive it with browser time, a civil-clock shortcut, or a provisional provider.

## 3. Formula register

The values below state what can be reproduced from BPHS/Santhanam. Where the surviving translation is underspecified or competing software has adopted a different convention, the item is explicitly blocked.

### 3.1 Sthana Bala — positional strength

`Sthana = Uccha + Saptavargaja + Ojayugma + Kendradi + Drekkana` (BPHS 27.1–7; stated aggregate at 27.7). Unit: virupa.

| Subcomponent | BPHS rule/formula | Inputs / edge cases | Current status |
|---|---|---|---|
| Uccha Bala | `minCircularDistance(planetLongitude, exactDebilitationPoint) / 3`; 180° therefore yields 60. BPHS 27.1–2 describes the equivalent subtract-from-debilitation procedure. | Seven exact debilitation points. At debilitation = 0; at exaltation/opposition = 60. No intermediate rounding. | Safe. Existing dignity state has exact deep points and longitude classifiers; add a small pure angular calculator. |
| Saptavargaja Bala | Sum the source-approved dignity score in D1, D2, D3, D7, D9, D12 and D30. BPHS 27.3 is the source locator, but its score sequence/table is rendered inconsistently across translations and software; this specification intentionally does **not** state a numeric table. | All seven varga Rashi placements, each varga lord, natural/compound friendship classification. D30 is irregular; exact boundary semantics matter. | Partially reusable: Varga engine outputs all seven; dignity engine offers D1 relationships only. Missing: a source-approved Saptavargaja dignity matrix and definition of “great friend/enemy” (usually Panchadha Maitri). **Blocked.** |
| Ojayugma Rasyamsa Bala | BPHS 27.4 awards 15 each for male planets in odd Rashi/Navamsha and female planets in even Rashi/Navamsha; Mercury receives 15 in every Rashi and Navamsha (maximum 30). | D1 parity and D9 parity. Exact sign boundaries use canonical half-open intervals. Planet sex classification must be a ruleset table. | Safe after transcribing the source table; D1/D9 available. |
| Kendradi Bala | BPHS 27.5: Kendra 60, Panaphara 30, Apoklima 15. | Planet house from Ascendant. Classical `bhava` interpretation/house system must be chosen. Existing houses are whole-sign only. | Formula safe **only for an explicit whole-sign convention**; compatibility with software using Sripati/house cusps is not established. Decision required. |
| Drekkana Bala | BPHS 27.6: male planets receive 15 in 1st Drekkana, neutral planets in 2nd, female planets in 3rd; otherwise 0. | Degrees in sign / D3 ordinal; classify 0–<10, 10–<20, 20–<30. Sex/neutral table. | Safe after source-table approval; D3 available. |

**Saptavargaja stop condition.** The apparent English phrase around BPHS 27.3 is reproduced differently in software and online translations. Do not implement its dignity weight table until the owner supplies its preferred edition/page/verse reading or an approved reference output that exposes every varga score.

### 3.2 Dig Bala — directional strength

BPHS 27.8–9 gives maximum direction: Sun/Mars at meridian (10th), Moon/Venus at nadir (4th), Jupiter/Mercury at Ascendant (1st), Saturn at Descendant (7th). `DigBala = distanceFromWeakPoint / 3`, so 180° from the weak point is 60. Equivalently the weak point is opposite that maximum: Sun/Mars IC; Moon/Venus MC; Jupiter/Mercury Descendant; Saturn Ascendant.

Inputs: a **defined angular house point** for each planet (Ascendant/Descendant and MC/IC). Units: degrees then virupas. Boundaries: 0 at weak point, 60 at strong point, continuous across 0/360, no rounding. Existing Layer 1 provides a provisional Ascendant but no MC/IC, and Layer 5A explicitly does not expose a bhava madhya/cusp. Therefore Dig Bala is **blocked** pending a production-grade angle provider and decision: use ecliptic Asc/MC axes (the usual software convention) or a specified house system. It must not be approximated from whole-sign house number.

### 3.3 Kala Bala — temporal strength

BPHS groups the following into Kala Bala (27.10–20); total is their sum. Exact formulas and definitions must be pinned per an approved edition before release.

| Subcomponent | Classical instruction / usual software rendering | Inputs | Implementation state |
|---|---|---|---|
| Natonnata | Diurnal/nocturnal strength: Sun/Jupiter/Venus gain by day, Moon/Mars/Saturn by night; Mercury gets the mean/always 30 in common implementations. Scaling uses distance of birth time from local noon/midnight. | Local apparent solar time or sunrise/sunset; graha class. | **Blocked:** BPHS translation needs an approved operational definition of day/night and scaling. |
| Paksha | Moon’s phase strength; benefics get lunar bright-half contribution, malefics complementary contribution; Mercury convention varies by association/benefic status. Common implementation computes lunar elongation and scales by 60. | Canonical Sun/Moon longitudes, planet benefic/malefic classification, decision for Mercury. | Core elongation exists (Panchanga). **Blocked** on the source-approved benefic/malefic/Mercury convention and whether polarity is 0–60 or half-strength. |
| Tribhaga | Day/night divided into three; day birth: Sun, Jupiter, Venus receive 60 in successive thirds; night birth: Moon, Mars, Saturn; Mercury receives 60 in all thirds in common practice. | Authoritative sunrise/sunset and instant. | **Blocked:** sunrise/sunset service missing; edition convention needs approval. |
| Varsha/Masa/Dina/Hora lord | Strength to year, month, weekday and planetary hour lords. Common tables allot 15/30/45/60. | Chosen calendar system, weekday at location, sunrise, planetary-hour calculation. | **Blocked:** BPHS wording/calendar epoch/hour convention conflicts with software. |
| Ayana | Equinoctial/declination-based strength, usually mapped from solar declination and latitude with planet-specific polarity. | Obliquity, solar declination or equivalent and latitude; exact formula/table. | **Blocked:** required astronomy and approved formula absent. |
| Yuddha | Planetary-war adjustment, normally applied only Mars–Saturn under close conjunction, with disputed definition and transfer amount. | Geocentric longitudes, apparent diameter/latitude/brightness or a chosen simplified rule. | **Excluded until decision.** No data or single BPHS-compatible convention. |

Because Kala Bala can dominate a total, none of its unresolved pieces may be defaulted to zero in a “complete” response. A partial engine must return `status: INCOMPLETE_METHODOLOGY` and enumerated missing inputs/decisions.

### 3.4 Cheshta Bala — motional strength

BPHS 27.21–25 presents two routes: a state table (vakra, anuvakra, vikala, manda, mandatara, sama, chara, atichara) and, for Mars through Saturn, calculation through mean longitude, true longitude and sighrocca/“Cheshta Kendra”, divided by 3. The Santhanam note renders: average mean and true longitude; subtract from sighrocca; fold over 180°; divide degrees by 3. It assigns the result in virupas.

Required inputs: authoritative mean and true geocentric longitudes and relevant apogee/sighrocca for Mars–Saturn; a separately approved Sun/Moon/Mercury approach. Existing speed/motion labels are insufficient and must not be converted to a state-table score. Retrograde alone is not a replacement for the classical angular formula. **Blocked** pending ephemeris extras and a choice between the state table and computed kendra where software disagrees.

### 3.5 Naisargika Bala — natural strength

BPHS 27.26 gives a fixed ascending sequence; standard published software table is Saturn 9, Mars 17, Mercury 26, Jupiter 34, Venus 43, Moon 51, Sun 60 virupas. Inputs: planet identifier only. Unit: virupa. No rounding or edge condition. This is a bounded, safe pure constant table once its verse/table transcription is signed off. Nodes remain excluded.

### 3.6 Drik Bala — aspectual strength

BPHS 27.27 onward measures degree-sensitive aspect strength, separately specifies Mars/Jupiter/Saturn special aspects, then combines benefic positive and malefic negative influence. It is not Layer 6’s full sign-offset Graha Drishti.

Required inputs: all seven longitudes; classical benefic/malefic condition, fractional/`sphuta` aspect functions for each aspect ordinal, special-aspect formulae, and an approved aggregation/clamp policy. Units: virupa. Existing Layer 6 is useful only as a structural comparison/oracle for full positional targets; it explicitly excludes fractional Drishti and Drik Bala. **Blocked**: no approved fractional-aspect methodology is present. Do not use “each full aspect = 60” as Drik Bala.

### 3.7 Aggregation, thresholds, and output

`ShadbalaVirupas = Sthana + Dig + Kala + Cheshta + Naisargika + Drik` for each of the seven grahas. `ShadbalaRupas = rawVirupas / 60`. Preserve negative Drik Bala if the adopted source permits a net negative result; do not clamp without a decision.

BPHS 27.32–33 minimum total strengths, corroborated by *Phaladeepika* chapter 4, are:

| Graha | Rupa | Virupa |
|---|---:|---:|
| Sun | 6.5 | 390 |
| Moon | 6.0 | 360 |
| Mars | 5.0 | 300 |
| Mercury | 7.0 | 420 |
| Jupiter | 6.5 | 390 |
| Venus | 5.5 | 330 |
| Saturn | 5.0 | 300 |

`strengthRatio = rawVirupas / minimumVirupas`; `meetsMinimum = rawVirupas >= minimumVirupas` with no display rounding. A ratio is a useful product metric, not a separately attested classical measure.

## 4. Classical-versus-software convention register

No library is an authority merely because it produces a familiar number. Each fixture must declare these choices:

1. **Ayanamsha and nodes:** BPHS predates modern ephemeris conventions; TaraVerse must use the existing Lahiri authority and exclude nodes.
2. **House points:** software may use whole signs, equal houses, Sripati, or actual Asc/MC axes for Kendradi/Dig. These are not numerically interchangeable.
3. **Kala day/hour:** civil time, local mean time, local apparent time, unequal sunrise-to-sunrise horas, and fixed 60-minute horas all occur in software practice.
4. **Paksha/Mercury:** Mercury is variously always benefic, conditional on conjunction, or granted a fixed treatment.
5. **Cheshta:** speed/state shortcuts differ from BPHS mean/true/apogee construction.
6. **Drik:** modern tools use divergent orb, fractional-aspect, sign-aspect and benefic/malefic rules. Existing TaraVerse full rashi Drishti cannot validate any of them.
7. **Planetary war:** orb, latitude/diameter eligibility, and adjustment are materially divergent.

These are release-blocking methodology decisions, not implementation details.

## 5. Reusable TaraVerse infrastructure and missing dependencies

| Need | Existing reusable component | Gap |
|---|---|---|
| Sidereal coordinates, UTC/place provenance | `src/astronomy/*`, Layer 1 | Development provider/Ascendant are explicitly provisional; require Swiss production authority. |
| Sign, degree and boundary classification | `src/jyotish/classify-sidereal-longitude.js` | None. |
| D1/D2/D3/D7/D9/D12/D30 | `src/varga/*` | Need a Shadbala-only adapter and approved varga dignity table. |
| D1 dignity/relationships | `src/dignity/planetary-state-engine.js` | Not a Saptavargaja scoring matrix across vargas. |
| Whole-sign houses | `src/bhava/calculate-rashi-houses.js` | No MC/IC/cusps; unsuitable for Dig until convention chosen. |
| Solar/lunar elongation | `src/panchanga/*` | No sunrise/sunset/apparent time/declination. |
| Full rashi Drishti | `src/drishti/*` | Explicitly not fractional Drik Bala. |
| Test patterns/astronomy goldens | `tests/astronomy/fixtures/*`, `tests/*` | No Shadbala reference corpus. |

## 6. Proposed isolated architecture (no integration)

Create only after methodology approval:

```
src/shadbala/
  reference-data.js             // versioned constants; source locator per datum
  validate-input.js             // rejects provisional/ambiguous inputs
  angular.js                    // pure normalization/distance; no ephemeris
  sthana.js                     // separately addressable subcomponents
  dig.js  kala.js  cheshta.js  naisargika.js  drik.js
  shadbala-engine.js            // orchestrator; no API/router imports
  result-contract.js
tests/shadbala/fixtures/*.json
tests/shadbala/*.test.js
```

The engine accepts a fully materialized `ShadbalaInput`; it never calls a provider, reads a clock, or reaches persistence. Each component returns `{status, rawVirupas|null, inputsUsed, rulesetId, sourceRefs, conventionIds, missingDependencies, trace}`. The aggregator accepts only seven complete, same-version component bundles and creates a total; otherwise it returns a non-totalled result with explicit missing dependencies. It must not modify `src/astrology`, Marriage/Career paths, shared APIs, router, or runtime configuration.

### Fixture format and independent validation

```json
{
  "fixtureId": "owner-bphs-001",
  "authority": "owner-supplied-independent-reference",
  "reference": {"product":"<name/version>","exportedAt":"<UTC>","sourceEdition":"<edition/page/verse>"},
  "input": {"instantUtc":"...","latitude":0,"longitude":0,"siderealMode":"Lahiri", "bodies":{}},
  "conventions": {"housePoint":"...","hora":"...","pakshaMercury":"...","cheshta":"...","drik":"..."},
  "expected": {"byPlanet":{"Sun":{"sthana":{"uccha":0,"saptavargaja":0,"ojayugma":0,"kendradi":0,"drekkana":0},"dig":0,"kala":{},"cheshta":0,"naisargika":60,"drik":0,"totalVirupas":0}}},
  "toleranceVirupas": 0.000001
}
```

Fixtures must include raw component/subcomponent outputs—not screenshots or totals alone—and at least one independent implementation/reference in addition to the owner’s expected output. Test exact boundaries: 0/30° sign, 10° Drekkana, 15° Hora, all D7/D9/D30 boundaries; 0/180° angular extrema; midnight/noon/sunrise/sunset; tithi new/full; direction/motion station; negative net Drik; leap day/DST/historical zone; latitude near polar circle. Compare raw values at `1e-6` virupa unless the supplier discloses lower precision. Never tune formulas to an undisclosed rounded report.

## 7. Bounded implementation proposal and estimates

| Slice | Scope | Estimate | Gate |
|---|---|---:|---|
| A | Contract, source registry, constants, unit conversion, Naisargika, Uccha and structural test harness | 2–3 engineer-days | Approved source transcription/deep-point table. |
| B | Ojayugma, Drekkana, Saptavargaja adapter plus independently decomposed fixture tests | 3–5 days | Approved Saptavargaja dignity weights/relationship convention. |
| C | Dig Bala and angle-provider adapter | 2–4 days | Swiss authoritative Asc/MC/IC and house-point decision. |
| D | Kala Bala | 6–10 days | Sunrise/apparent-time/declination service and all temporal decisions. |
| E | Cheshta Bala | 4–7 days | Mean/true/apogee ephemeris contract and formula choice. |
| F | Drik Bala | 5–9 days | Fractional-aspect source decision and reference corpus. |
| G | Aggregation, certification, documentation | 3–5 days | ≥10 decomposed owner fixtures and an independent reference. |

Estimates exclude licensing/procurement and source-expert review. Recommended first implementation slice is **A**, as an isolated pure library with no API exposure. It produces useful independently checkable subcomponent results while making no claim of a complete Shadbala score.

## 8. Owner decisions and exact requested reference outputs

Before coding beyond Slice A, provide:

1. The controlling BPHS edition/translator and page/verse citations for every 27.x rule, especially the Saptavargaja score table, Kala terms, Cheshta, and Drik.
2. For at least 10 charts: birth local date/time/timezone/latitude/longitude, Lahiri ayanamsha/provider version, all seven longitudes plus Ascendant/MC/IC, and **unrounded** output for every table cell in §6.
3. For Kala: sunrise, sunset, local apparent time, declination/obliquity, calendar/year/month/day/hora lords, chosen planetary-hour algorithm, Paksha/Mercury treatment, and Yuddha policy.
4. For Cheshta: mean and true longitudes plus all required apogee/occa values; explicitly state whether the state table or computed kendra controls.
5. For Drik: per-source-to-target aspect contributions, benefic/malefic classification, special-aspect values, aggregation/sign/clamp rule, and orb/degree convention.
6. A written decision for whole-sign versus angular/cusp treatment in Kendradi and Dig, and whether Rahu/Ketu are excluded (recommended: exclude).

Until those decisions exist, Slice A should expose only `PARTIAL` component results. It must not present a total, a `meetsMinimum` decision, or predictive interpretation.
