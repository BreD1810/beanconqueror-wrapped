# Coffee Wrapped

Coffee Wrapped turns a [Beanconqueror](https://github.com/graphefruit/Beanconqueror) export into a "Spotify Wrapped"-style year in review: total brews, coffee used, distinct beans and methods, ratings, monthly rhythm, weekday and hourly patterns, and your most-brewed beans.

Import the ZIP file from Beanconqueror (Settings → Export) and everything is computed in the browser.

## Privacy

The app is client-side only. Your export is read locally with the File API and never uploaded, stored, or sent over the network.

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
- `src/lib/` — the I/O boundary: `readZip.ts` reads an archive and `loadExport.ts` merges and parses it.
- `src/hooks/useImportExport.ts` — import lifecycle state.
- `src/components/` — one component per file; `App.tsx` only chooses between the landing and wrapped pages.

See [`AGENTS.md`](./AGENTS.md) for the Beanconqueror data model, conventions, and contributor guidance.
