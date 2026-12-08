# Chara Dasha convention decision matrix

Status: an opt-in, source-supported computational profile for internal validation. It is not a public default and has no customer integration.

| Decision | Initial profile: `jaimini-chara-dasha-lagna-ninth-savya-v1` | Conflicting tradition / owner decision |
| --- | --- | --- |
| Source/lineage | Jaimini sign-dasha reading cross-checked against BPHS sign-lord count; implementation notes retain exact source references | Owner must nominate a source edition/external validator before production authority |
| Start | D1 Lagna rashi, at birth instant | Some similarly named dashas start from another arambha sign; not supported here |
| MD sequence direction | Ninth rashi from Lagna: savya `{1,2,3,7,8,9}` forward, otherwise reverse | A Lagna odd/even direction reading exists; separate profile required |
| Duration count direction | Per dasha sign: savya forward; apasavya reverse | Must not reuse MD sequence direction for this calculation |
| Count/duration | inclusive sign-to-lord rashi count minus one; therefore 1–11 years | Other presentations obscure inclusive/exclusive wording; trace records both steps and years |
| Lord in same sign | 12 years | Do not reduce to 0 or 1 |
| Exaltation/debilitation | no +/- one-year adjustment | Rao-oriented implementations add/subtract one; needs an independent profile and validator output |
| Scorpio/Aquarius | Mars/Ketu and Saturn/Rahu co-lord policy. Both home => 12; one home => choose the other; else select more co-occupants, then rashi modality dual > fixed > movable, then larger resulting duration | Co-lord assignment, strength criteria, and node exaltation vary; this profile does not use node exaltation |
| Rahu/Ketu | used only as Scorpio/Aquarius co-lords; no general node lordships | Alternative node-lord systems are excluded |
| AD | 12 equal parts, beginning at MD sign and progressing in the MD sequence direction | Sources differ about AD direction/start; profile ID records this choice |
| Dasha year | exact 365.25 civil days | Savana, sidereal, tropical, and date-preserving conventions require separate profiles |
| Boundaries | contiguous `[start, end)` periods; duration uses integer milliseconds | Exact timestamp output depends on the selected year convention |
| Precision | D1 rashi only; no rounded planetary degree comparison; `BigInt` milliseconds at materialization | Astronomy/provider setting must match external fixture |

The source register is in `jaimini-engine-methodology-sprint.md`. Additional online cross-checks used during Sprint 3: Jaimini Sutras/BPHS summaries for lagna, ninth-sign direction, lord count and equal twelfths; these are not a replacement for owner-supplied independent reference charts.

## Unsupported states

The calculator rejects a missing/invalid birth instant, ascendant, required lord, required co-lord, unknown profile, and unsupported duration adjustment. It returns only the first twelve-sign cycle: repeated-cycle treatment and any alternative arambha are intentionally unavailable.
