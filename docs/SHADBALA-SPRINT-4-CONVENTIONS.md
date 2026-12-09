# Shadbala Sprint 4 — Santhanam Engineering Conventions

Ruleset `bphs-santhanam-engineering-v2` is internal-only and not independently validated. It is separate from `bphs-shadbala-core-v1` so the Naisargika correction is not silent.

## Source checkpoint

Controlling source: BPHS, R. Santhanam, vol. 1, chapter 27, printed pp. 264–270 and 276; the available Sanskrit/translation cross-check is [BPHS chapter 27](https://enjoylearningsanskrit.com/scriptures/parashara/chapter-27/). The latter numbers Sthana/Dig material as vv. 1–8, Naisargika as v. 14, and Kala passages as vv. 9–17. Edition page/verse labels must be preserved in independent fixtures rather than treated as interchangeable.

## Implemented internal conventions

- Naisargika: `60 * multiplier / 7`, ordered Saturn 1 through Sun 7. V1's rounded `{9,17,26,34,43,51,60}` constants remain addressable under its original id.
- Ojayugma: BPHS 27.5's Moon/Venus-even and all-other-planets-odd wording; D1 and D9 each contribute 15, maximum 30. Mercury is not unconditional.
- Drekkana: the Sanskrit order in 27.6 is masculine/neutral/feminine at `[0,10)`, `[10,20)`, `[20,30)`: Sun/Mars/Jupiter, Mercury/Saturn, Moon/Venus. The Santhanam English variant that interchanges feminine and neutral is recorded as a conflict; this implementation declares the Sanskrit-order convention and has no reference-parity claim.
- Kendradi: BPHS 27.5's 60/30/15 values under `parashari-rashi-house-v1` only. This does not represent cusp-house compatibility.
- Saptavargaja scoring adapter: `45,30,20,15,10,4,2` for Moolatrikona through great enemy. Aggregate remains unavailable: assignment of scores across D1/D2/D3/D7/D9/D12/D30 and D1 compound-friendship reuse still require independent evidence.
- Dig: BPHS 27.7–8 weak points, lesser circular distance divided by 3. The pure calculator accepts materialized sidereal ecliptic axes only, validates opposite axes and provenance, and does not call the astronomy provider.

## Kala correction and remaining blocks

The chapter-27 cross-check says Mercury's Natonnata is always a full rupa (60), not 30. It gives day allocations Mercury/Sun/Saturn and night allocations Moon/Venus/Mars, while Jupiter is independently full. Paksha places Moon, Mercury, Venus and Jupiter on the benefic side, with malefics complementary. These statements do **not** resolve required local apparent time, sunrise/sunset, declination, Hora, or Mercury-condition conventions. No Kala code is authorized.

## Release integration contract

The release astronomy adapter must provide normalized sidereal ecliptic Ascendant, Descendant, MC and IC at the exact UTC instant with provider/version/flags and coordinate-system provenance. It must reject inconsistent opposite axes. The current provider's provisional Ascendant and existing whole-sign houses are not production Dig inputs.

## Independent reference requirement

Owner fixtures must state edition/page/verse, product/version, ayanamsha, exact longitudes, raw unrounded component values, convention id, and tolerance. For Saptavargaja they must expose each of seven varga dignity classifications and score; for Dig all four axes, weak point, angular distance and raw result. No external golden fixture is bundled.
