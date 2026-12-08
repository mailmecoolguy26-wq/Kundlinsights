# Jaimini external reference fixtures

This directory is intentionally empty of computed expected values until the product owner supplies independently generated charts. Each fixture must record the settings and expected facts listed in `docs/jaimini-engine-methodology-sprint.md`, including source software/version, ayanamsha, node model, D1 longitudes, D9 results, selected karaka ruleset, karaka ranking, and Rashi Drishti matrix.

Internal tests prove mathematical and contract consistency only. They are not external validation.

## Owner export checklist

- birth local date/time including seconds, IANA timezone, coordinates, and UTC instant;
- software name/version, ephemeris release, sidereal ayanamsha/value, mean/true node, and geocentric/topocentric setting;
- Ascendant and Sun–Saturn/Rahu/Ketu canonical sidereal longitudes at displayed precision;
- both seven- and eight-karaka rankings, including Rahu raw/effective degree treatment;
- Karakamsha D9 rashi and complete Jaimini Rashi Drishti targets;
- exact Chara Dasha profile/settings, start sign, sequence direction, all sign lords/co-lord decisions, durations, and period timestamps;
- each available antardasha sign, duration, start, and end; and
- source export/report version or screenshots that make every setting auditable.
