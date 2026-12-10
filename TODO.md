# TODO

## Decisions

- **Brew timestamps:** use the local timezone when grouping brews by hour, weekday, month, and year.
- **Default year:** preselect the most recent year in the export instead of showing all data. Sort years newest-first and keep an explicit "All" option.
- **Rating scale:** Beanconqueror allows ratings from `-1` to `10`. Treat `-1` as unrated and use a `0`–`10` scale for normalization and display. Legacy values above `10` should be treated as a 0–100 scale and divided by `10`.
- **Roasters:** show a roaster list in the UI, ranked by brew count.
- **UI structure:** split `App.tsx` into focused components as described in `PLAN.md`.

## Follow-ups

- Add trends between years?
- Add trends within years?
- Add dark mode?
