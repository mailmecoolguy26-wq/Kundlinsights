# Traditional Astrology Sprint 2 validation

| Chart | Ruleset / boundary evidence | Independent sign fixture | Customer eligibility |
| --- | --- | --- | --- |
| D2 Hora | `parashari-hora-v1`; all 12 signs and half-open boundaries in `remaining-vargas.test.js` | Missing | Not public |
| D4 Chaturthamsha | `parashari-chaturthamsha-v1`; all signs/boundaries | Two independently supplied sign-placement records in the development golden fixture | Not public: no public DTO and methodology is not certified |
| D7 Saptamsha | `parashari-saptamsha-v1`; all signs/boundaries; adapter coverage | Missing | Not public |
| D16 Shodashamsha | `parashari-shodashamsha-v1`; all signs/boundaries | Two independently supplied sign-placement records in the development golden fixture | Not public: no public DTO and methodology is not certified |

Every listed engine test verifies derived placements for Ascendant and all supported bodies when given canonical longitude. The D4/D16 fixture is sign-level only and is not a claim of a universally configured external reference.

Required product-owner evidence before promotion: two independent, settings-declared (sidereal/Lahiri, node convention, birth time/place) exports per D2 and D7; degree and sign exports for D4/D16; and agreement policy for discrepancies. The remaining Vargas retain Sprint 1 `notPublic` eligibility pending the same evidence.

## D4 and D16 public exposure assessment

D4 and D16 use consistent declared engine rulesets, half-open boundary tests, and current-fixture Ascendant/all-planet sign comparisons. Their fixture sources agree at sign level, but they represent one underlying birth context, do not include degree-level Varga outputs, and do not prove boundary behavior in independent software. Node-setting ambiguity is also recorded in the fixture provenance. That is insufficient for public promotion. Required additional fixtures are listed in the December integration package.

## Nakshatrafal methodology

`taraverse-birth-nakshatrafal-v1` uses only the existing canonical sidereal Moon Nakshatra/Pada classifier. It follows the traditional Nakshatra framework named in *Brihat Parashara Hora Shastra* and *Phaladeepika*; the concise English reflection prompts are original TaraVerse editorial wording, not translations or copied competitor content. Planet-specific interpretation is intentionally not implemented pending approved source-to-rule mappings.

## Varg Faladesh status

The V1 framework preserves D1/D2/D4/D7/D9/D10/D16 calculated facts and supporting evidence but returns `METHODOLOGY_APPROVAL_REQUIRED`; it intentionally creates no prediction, timing, threshold, or domain-engine replacement.
