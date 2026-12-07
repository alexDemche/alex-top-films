# alex top films

Personal movie diary. React 19 + TypeScript + Vite, deployed to GitHub Pages.
Data lives in `src/data/movies.json` (watched, with my rating) and `src/data/watchlist.json` (watch later, no rating), validated by `src/entities/movie/schema.ts`.

## Adding / editing movies on request

When the user asks to add, rate, annotate, remove, or save a film for later (`npm run film -- "потім Дюна"`, `/seen 3 9`, `/unlater 3`) (in any language, e.g. "додай Інтерстеллар 9.5 — космос"):

1. Translate the request into the bot syntax and run it, e.g.
   `npm run film -- "Інтерстеллар 9.5 — космос"`, `npm run film -- /rate 12 8.5`, `npm run film -- /find nolan`.
   Use `/find` first if you need an id. Use `--dry-run` when the match is uncertain.
2. Check the reply: the TMDB match (title/year/director) must be the film the user meant.
   If wrong, `/remove <id> так` (without `так` it only asks for confirmation) and retry with a year, the English title, or an IMDb/TMDB link.
3. Run `npm run validate`, then commit only `src/data/*.json` with a message like
   `movies: add #44 Interstellar (2014)` and push to `main` (deploy is automatic).
4. Report the reply to the user, including the `?film=<id>` link.

Requires `TMDB_API_KEY` in `.env.local` (see `.env.example`). If missing, ask the user for it. Never hand-write TMDB data.

## Commands

- `npm run check`: validate data, typecheck, lint, test. Run it before committing code changes.
- `npm run enrich [-- --write]`: backfill tmdbId/imdbId/backdrop/overview for entries missing them.
- `npm run dev` / `npm run build`

## Conventions

- Feature-sliced layout: `entities` → `features` → `widgets` → `app`; `shared` has no domain deps.
- Filters live in the URL (`useCatalogFilters`), not in global state.
- Scripts run with Node's native TS stripping: relative imports need `.ts` extensions, and only erasable syntax is allowed (no enums).
- Code shared with scripts (`src/entities/movie/{types,genres,schema}.ts`) must not use the `@/` alias.
- `movies.json` / `watchlist.json` are machine-formatted by `scripts/lib/movies-store.ts`; don't run Prettier on them.
- The Telegram bot runs as a Cloudflare Worker (`worker/`, webhook) and reuses `scripts/lib/*`. After changing bot logic run `npm run worker:deploy`; after changing texts/commands in `scripts/lib/telegram.ts` also run `npm run telegram:setup`.
- `scripts/lib/{library,execute,parse-message,tmdb,telegram,deps}.ts` must stay free of Node APIs (they run in the Worker); file I/O lives in `movies-store.ts`.
