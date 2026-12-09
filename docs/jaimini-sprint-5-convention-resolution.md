# Jaimini Sprint 5 convention resolution

## Confirmed without changing existing identifiers

BPHS Chapter 32 verses 1–5 supports seven Sun–Saturn karakas or eight including Rahu; degree comparison is within rashi, with minutes then seconds resolving equal degrees, and Rahu uses `30° - degree`. The retained mappings are: seven `AK, AmK, BK, MK, PiK, GK, DK` (the fourth role is the documented combined mother/child position in the seven-karaka convention); eight `AK, AmK, BK, MK, PiK, PuK, GK, DK`. Existing explicit ruleset IDs and unresolved-tie behavior remain unchanged. No public default is selected.

Karakamsha remains the selected AK's existing D9 placement. Rashi Drishti remains the symmetric three-target matrix: movable-to-nonadjacent-fixed, fixed-to-nonadjacent-movable, and dual-to-other-dual. Existing tests cover all twelve source signs.

## Chara Dasha findings

`jaimini-chara-dasha-lagna-ninth-savya-v1` is unchanged: Lagna start, ninth-from-Lagna sequence direction, per-sign duration direction, inclusive count minus one, own-sign 12 years, no duration adjustment, 365.25-day year, parent-first ADs.

BPHS Chapter 46 / the cited modern source supports Scorpio Mars/Ketu and Aquarius Saturn/Rahu co-lords, home-sign cases, occupancy and rashi-strength comparisons. Exaltation is a **co-lord selection** question, distinct from duration adjustment. Its exact cascade position differs by recension/commentary; no exaltation selection is inserted into V1. Node exaltation is not assumed.

`jaimini-chara-dasha-lagna-ninth-savya-rao-ad-candidate-v1` is a provisional, non-customer profile: its equal ADs start from the next sign, use the ninth from the parent MD sign for direction, and put the parent sign last. Asterwise attributes this full AD convention to K.N. Rao, but the engine does not claim whole-profile K.N. Rao compatibility. It deliberately retains V1's 365.25-day year and co-lord policy.

Alternative 365.2425-day and 360-day time conventions are explicit architecture constants only; no profile changes its existing year. Queries after the first 12-sign cycle return `unavailable-first-cycle-expired`, without creating repeated cycles.

## Remaining owner/reference decisions

External fixtures must settle source edition/lineage, co-lord exaltation cascade placement, alternative time-year convention, node model parity, and any repeated-cycle policy before additional profiles are treated as validated.
