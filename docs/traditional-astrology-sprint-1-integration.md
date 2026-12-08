# Traditional Astrology Sprint 1 integration

The isolated adapters in `src/application/traditional-astrology` expose deterministic engine output without changing APIs. Compose them only in the release workspace after entitlement and endpoint review.

Public eligibility is exact: D9 and D10 are `validatedPublic`; D1 is `publicFacts`; D2, D3, D4, D7, D12, D16, D20, D24, D27, D30, D40, D45, and D60 are `notPublic`. Do not represent any `notPublic` chart as certified.

Integration owner requirements: add protected API routes and response versioning outside this branch; map engine outputs through these adapters; connect `mobile/lib/features/traditional_astrology` via a feature-owned controller and route after product approval; and leave D9/D10 repositories, routes, and screens untouched.

Methodology gaps intentionally retained: no Nakshatrafal, Varg Faladesh, Jaimini aspects, Shadbala claim, new Yoga/Dosha detection, interpretation thresholds, or guaranteed-outcome language.
