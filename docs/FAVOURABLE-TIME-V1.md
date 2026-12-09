# Favourable Time V1 contract

Favourable Time is a customer-facing projection of existing authoritative domain answers. It does not calculate, extend, merge, rank, or reinterpret astrology windows.

| Domain | Authoritative source | Classification retained | Window policy | Entitlement |
| --- | --- | --- | --- | --- |
| Career | Career V2 reading-backed `CAREER_ACTIVITY_TIMING` | Career window classification | Current/next reading window only | Profile Career/Premium |
| Marriage | Marriage V2 relationship answer | `SUPPORTIVE`, `SUPPORTIVE_WITH_CONDITIONS`, `BACKGROUND_ACTIVATION`, `INSUFFICIENT` | Only customer-facing eligible V2 windows; background is contextual without a window | Profile Premium |
| Wealth | Wealth V1 stronger-window answer | Wealth state | Existing active/upcoming window | Profile Premium |
| Property | Property V1 stronger-window answer | Property classification/state | Existing coalesced active/upcoming window | Profile Premium |
| Vehicle | Vehicle V1 stronger-window answer | Vehicle candidate strength | Existing coalesced support window | Profile Premium |
| Family Expansion | Family Expansion V1 stronger-window answer | Family Expansion state | Existing family-oriented window, with all non-medical limitations | Profile Premium |

The generic display categories (`SUPPORTIVE`, `CONDITIONAL`, `CONTEXTUAL`, `UNAVAILABLE`, `PREMIUM_REQUIRED`) are presentation groupings only. They are not comparable scores. The API always retains `originalClassification` and the original start/end timestamps.

Domain failures are isolated as `TEMPORARILY_UNAVAILABLE`. Authentication and profile ownership are checked before domain execution. Missing evidence never becomes a favourable window, and Marriage `BACKGROUND_ACTIVATION` is never exposed as stronger marriage timing.
