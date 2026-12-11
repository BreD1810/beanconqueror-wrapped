# TODO

## Decisions

- **Brew timestamps:** use the local timezone when grouping brews by hour, weekday, month, and year.
- **Default year:** preselect the most recent year in the export instead of showing all data. Sort years oldest to newest with "All" last, and keep an explicit "All" option.
- **Rating scale:** Beanconqueror allows ratings from `-1` to `10`. Treat `-1` as unrated and use a `0`–`10` scale for normalization and display. Legacy values above `10` should be treated as a 0–100 scale and divided by `10`.
- **Roasters:** show a roaster list in the UI, ranked by brew count.
- **UI structure:** split `App.tsx` into focused components as described in `PLAN.md`.
- **Entry point:** importing opens the story first; "Skip to stats" is always available and a bean-only year goes straight to stats.
- **Cost:** shown as a bare 2-decimal number labelled "logged cost" / "per cup" — Beanconqueror has no currency setting, so no symbol is guessed.
- **Share card:** one fixed 1080×1350 (4:5) export size; no size picker.

## Follow-ups

- Add dark mode?
- Let users pick a share-card size or square crop?
- Surface additional brew fields (TDS, temperature, brew time, grind size)?
- Support importing a raw JSON export in addition to the ZIP?
