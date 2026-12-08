# Jaimini Sprint 3 — Chara Dasha implementation gate

No Chara Dasha formula is implemented in Sprint 2. Before code begins, the product owner must provide one approved lineage/profile and independent outputs generated with matching settings.

## Decisions required

1. Confirm the intended system: Chara Dasha, not Narayana, Sudarshana, or another sign dasha.
2. Name the source edition/page or configure a named external application profile for initial sign and global sequence direction.
3. Select the per-sign duration count direction policy and own-sign duration treatment.
4. Select Scorpio/Aquarius node co-lord policy and the complete co-lord strength cascade.
5. Select whether exaltation/debilitation changes duration, including a defined result when it gives 0 or 13 years.
6. Define antardasha ordering and duration allocation.
7. Define the dasha year/time materialization convention and birth-period offset/balance, if any.
8. Confirm ayanamsha, node model, and ephemeris settings against the external validator.

## Required dependencies and outputs

The existing core modules provide D1 sign placement, versioned karakas, D9 Karakamsha, and Rashi Drishti. Chara Dasha will additionally require a separate immutable `profileId`, sign-lord/co-lord resolver, sign-strength evaluator, rational period arithmetic, selected calendar materializer, and external fixture harness.

The owner must supply at least three completed fixtures based on `tests/jaimini/fixtures/external-reference.fixture.template.json`, including Scorpio and Aquarius co-lord cases and one duration-adjustment case. Expected values must come from the independent source, never TaraVerse.

## Sprint 3 acceptance criteria

- Every result names its methodology profile and decision trace.
- Periods are contiguous half-open intervals with rational pre-materialization durations.
- Fixture results match the external source under recorded settings.
- No cross-call into Vimshottari, Career, Marriage, APIs, or customer output paths.
