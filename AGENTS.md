# AGENTS.md

Coffee Wrapped — a client-side, single-page app that turns a Beanconqueror JSON export into a "Spotify Wrapped"-style year-in-review for coffee. React 19 + Vite 8 + TypeScript (~7.0), styled with plain CSS. No backend, no state library; runtime deps limited to React + jszip.

## Commands

- `npm run dev` — dev server
- `npm run build` — `tsc -b && vite build` (type errors fail the build)
- `npm run test:run` — vitest run; tests live next to sources (`*.test.ts`/`*.test.tsx`) with jsdom
- `npm run lint` — oxlint

## Architecture

- `src/domain/` — pure TypeScript, no React and no JSZip; safe to unit-test without rendering.
  - `types.ts` — raw Beanconqueror shapes (`BCBrew`, `BCBean`, ...) and the normalized model (`Brew`, `Bean`, `BrewStats`).
  - `parse.ts` — `parseExport(raw)` plus `mergeExportFiles(files)`: the only place that reads raw shapes or applies leniency (key variants, seconds-vs-ms, dose/beverage fallbacks, ratings, UUID resolution).
  - `stats.ts` — `collectYears`, `computeStats`, `indexOfMax` over normalized data; groups by local time.
  - `format.ts` — pure number and clock formatting helpers.
  - `constants.ts` — month and weekday labels.
- `src/lib/` — the I/O boundary; only these modules touch the browser or JSZip.
  - `readZip.ts` — `readZip(file)`: dynamically imports JSZip and parses each `.json` archive entry once into a path-keyed map.
  - `loadExport.ts` — `loadExport(file)`: reads, merges, and parses a ZIP into a normalized `ParsedExport`.
- `src/hooks/` — React state that is not tied to markup.
  - `useImportExport.ts` — `idle`/`loading`/`error`/`ready` import state machine.
- `src/components/` — one component per file, named exports, no routing.
  - `LandingPage.tsx` — hidden file input plus visible import control.
  - `WrappedPage.tsx` — owns the selected year (defaults to the newest, `null` = all time) and derives years/stats with `useMemo`.
  - `YearPicker.tsx`, `StatGrid.tsx`, `BarChart.tsx`, `HoursChart.tsx`, `RankedList.tsx` — focused presentational pieces; `RankedList` is reused for beans, roasters, and methods.
- `src/App.tsx` — chooses `LandingPage` or `WrappedPage`. Keep it thin; page layout belongs in `components/`.
- `src/main.tsx` — mounts React and imports the stylesheet.
- `src/styles.css` — the single stylesheet, plain CSS with tokens in `:root`, organized by page/component. No CSS framework.

## Domain: Beanconqueror data

The source data is a JSON export from https://github.com/graphefruit/Beanconqueror (Settings → export). Shape was verified against their source on the `develop` branch (checked 2025-12):

- Top-level export is an object keyed by storage name: `BEANS`, `BREWS`, `PREPARATION`, `MILL`, `WATER` (values are arrays).
- Every entity has `config: { uuid, unix_timestamp }`. `unix_timestamp` is in **seconds**.
- `Brew.bean` / `Brew.method_of_preparation` are UUIDs referencing `BEANS` / `PREPARATION`; the literal string `'standard'` means house/unknown.
- Key brew fields: `bean_weight_in` (dose, grams), `brew_quantity`, `brew_beverage_quantity`, `rating` (user-configurable scale), `brew_time`, `brew_temperature`.
- Real exports (verified 2025-12 against a v8.x export): `brew_weight_in` is **null on every brew** — the dose actually lives in `grind_weight`; `brew_quantity` is often 0 with the measured output in `brew_beverage_quantity`. `rating` uses a **user-configurable scale** (5, 9 or 100 max) and one user may switch scales between years, so ratings are normalized per-brew to 0–10 (`-1` means unrated; values above 10 are divided by 10).
- Beanconqueror versions drift, so `parseExport` is intentionally lenient (multiple key spellings, fallback scan). Prefer fixing parsing in `src/domain/parse.ts`, not in components.

## Conventions

- Pure computation in `src/domain/`, I/O in `src/lib/`, state in `src/hooks/`, and presentation in `src/components/`. Add new stats to `src/domain/stats.ts` and unit-test them.
- One public function or component per file; named exports; no barrel files.
- Keep the client-side-only invariant: never add network calls or persistence.
- Update tests when behavior changes; the canonical fixtures (`makeBean`, `makeBrew`, `makeExport`, `makeZip`) live in `src/test/fixtures.ts`.
- TypeScript is strict; don't add `any` without a comment.
- Comments explain invariants and Beanconqueror quirks, not line-by-line mechanics.
