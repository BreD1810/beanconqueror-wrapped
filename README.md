# Coffee Wrapped

Coffee Wrapped turns a [Beanconqueror](https://github.com/graphefruit/Beanconqueror) export into a "Spotify Wrapped"-style year in review: total brews, coffee used, distinct beans and methods, ratings, monthly rhythm, weekday and hourly patterns, streaks, bean lifecycles, and year-over-year trends.

Import the ZIP file from Beanconqueror (Settings → Export) and everything is computed in the browser.

## Flow

1. **Import** — pick the Beanconqueror ZIP. Nothing is uploaded.
2. **Story** — a short, keyboard-friendly slide deck opens on the newest year: intro, totals, streaks, monthly rhythm, favourites, methods, bean lifecycle, last year's comparison, and a shareable card. Use `←`/`→`, `Space`, `Home`, `End`, or `Escape`, or the always-visible Back / Next / Skip to stats buttons.
3. **Stats** — "See full stats" (or Skip) lands on the full report with the year picker, delta badges, streak and lifecycle panels, a brews-per-year sparkline, and the same share card download. "Replay story" replays the current year without changing it.

A year with beans but no brews skips the story and goes straight to the stats page.

## Share card

The card slide and the stats footer both offer a 1080×1350 PNG (4:5 feed). Rendering happens locally: the card is drawn as a self-contained SVG, rasterised through an `<img>` and a canvas, and downloaded without any network request or external asset. If rasterisation fails, the SVG is downloaded instead.

## Privacy

The app is client-side only. Your export is read locally with the File API and never uploaded, stored, or sent over the network. There is no persistence: stage, slide index, and card rendering all live in memory.

## Accessibility

- Every control has a visible label and an accessible name; decorative emoji are hidden from assistive tech.
- Story slides announce "Slide N of M" in a polite live region.
- Focus rings are always visible, and the hidden file input stays in the keyboard tab order.
- Entry animations and transitions are disabled under `prefers-reduced-motion`.

## Commands

- `npm run dev` — start the Vite dev server
- `npm run build` — type-check and build for production into `dist/`
- `npm run typecheck` — run `tsc -b` without building
- `npm run test:run` — run the Vitest suite once
- `npm run lint` — run oxlint
- `npm run preview` — serve the production build locally

## Architecture

Built with React 19, Vite, and TypeScript, styled with plain CSS. Runtime dependencies are limited to React and JSZip; there is no backend, router, or state library.

- `src/domain/` — pure parsing, stats, and formatting. No React or JSZip imports.
  - `parse.ts` / `types.ts` — lenient Beanconqueror parsing and the normalized model.
  - `stats.ts` — year collection, totals, distributions, and per-year counts.
  - `period.ts`, `streaks.ts`, `lifecycle.ts`, `compare.ts` — the shared period definition and the deeper stats.
  - `persona.ts`, `shareCard.ts`, `story.ts` — deterministic story and card models.
- `src/lib/` — the I/O boundary: `readZip.ts` reads an archive, `loadExport.ts` merges and parses it, and `renderCard.ts` is the only canvas/browser rendering code.
- `src/hooks/useImportExport.ts` — import lifecycle state.
- `src/components/` — one component per file. `WrappedPage.tsx` owns the story/stats stage and selected year; `StoryDeck.tsx` and `StorySlide.tsx` render the story; focused panels and charts cover the stats page. `App.tsx` only chooses between the landing and wrapped pages.

See [`AGENTS.md`](./AGENTS.md) for the Beanconqueror data model, conventions, and contributor guidance.
