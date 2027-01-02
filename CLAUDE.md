# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Status

An Angular 22 weather app, rebuilt in 2026 from the 2017 AngularJS app with the same look and behaviour. The `rewrite-parity` skill describes that behaviour, and its `parity-check.mjs` checks it. The rebuild plan was deleted at cutover (`git log -- REBUILD.md` finds it). The fixed legacy app lives on `legacy-fixes`.

Work happens in this worktree (`weather-app-rebuild`), on `develop`. The main checkout (`../weather-app`) stays on `legacy-fixes` so the old app can run side by side for the parity check. Don't `npm install` there: npm 11 would prune about 300 hand-installed legacy packages.

## Commands

- `npm start` (dev server on :4200), `npm run build` (output in `dist/weather-app/browser`), `npm test` (Vitest; runs once without a TTY), `npm run lint` (angular-eslint), `npm run format` / `npm run format:check` (Prettier, `src/` only).
- CI (`.github/workflows/ci.yml`, Node 26) runs `format:check`, `lint`, `test` and `build` on pull requests and pushes to `develop`. Pushes to `develop` also deploy to GitHub Pages at `/weather-app/`, using the `OWM_API_KEY` repository secret if one is set.
- Parity check against the legacy app: build both, then `node .claude/skills/rewrite-parity/parity-check.mjs --legacy ../weather-app/index.html --new dist/weather-app/browser --out <dir>`. It exits 1 when what they render differs (details in the `rewrite-parity` skill).
- `package.json` overrides `sass-embedded` to 1.89.0. Newer versions bundle a Dart Sass binary that needs macOS 14+, and this Mac can't go past macOS 13 (unsupported hardware). Without the override, builds and tests fail with "Dispatcher closed" or `EPIPE`. Keep it when upgrading Angular, and check `npm run build` afterwards. If a future Angular needs a newer Sass API, the fallback is `NG_BUILD_SASS_EMBEDDED=0`, which switches to the slower pure-JS Sass.
- Node: the default `/usr/local/bin/node` is 26. Angular 22 needs 24.15 or newer, so nvm's 24.13 won't work.
- npm 11 blocks install scripts. esbuild, lmdb and msgpackr-extract are unapproved and run from their prebuilt binaries. Leave them that way unless something breaks.
- A PostToolUse hook runs Prettier and ESLint on every edited file under `src/` and reports any errors back. It only loads when Claude Code starts in this worktree, since the main checkout has no `.claude/` folder. Otherwise run `npm run format:check` yourself.

## Conventions

- Angular 22 defaults: standalone components, signals, zoneless change detection (no zone.js), `inject()`, built-in control flow (`@if`, `@for`), and 2025 file names without a type suffix (`clock.ts`, `clock.spec.ts`). The selector prefix is `wa` (`wa-clock`), enforced by ESLint.
- No router, no SSR and no Bootstrap (decided in the rebuild plan).
- Fonts and images used by styles live in `src/assets/`. Reference them with relative `url('../assets/…')`, and the build hashes them into `media/`. `public/` is only for files served as-is next to `index.html` (the favicon). Keep every URL relative, including `<base href="./">`, since Pages serves the app from a sub-path.
- Shared Sass partials live in `src/styles/` (`@use 'variables'`, `@use 'breakpoints'`). Components keep the legacy BEM class names (`Weather__forecast__item`), which makes the side-by-side parity check easier.
- Services use Angular 22's `@Service()`, not `@Injectable({ providedIn: 'root' })`. `provideHttpClient()` needs no `withFetch()`, since fetch is the default.
- All OpenWeatherMap access goes through `WeatherApi` in `src/app/weather/`. Components read state from `WeatherStore`. Never call `/data/2.5/group`: free keys get a 401 there.
- Reading `value()` on a failed resource throws, so check `hasValue()` first.
- Tests sit next to the code as `*.spec.ts` (Vitest with TestBed). Test HTTP with `HttpTestingController`, and call `TestBed.tick()` so resources send their requests. Don't await `ApplicationRef.whenStable()` or `fixture.whenStable()` in a test that leaves requests unanswered: they wait for all of them. Wait one macrotask and call `fixture.detectChanges()` instead (see `app.spec.ts`). Use the response builders in `weather-fixtures.ts`. When faking timers, fake only what the code uses (`toFake: ['setInterval', 'clearInterval', 'Date']`), since zoneless change detection runs on real timeouts.

## Git

- `develop` is the main branch, and every push to it deploys. `rebuild` was merged into it at cutover. `master` is stale, so don't target it.
- Commit messages are informal, past tense, with changes separated by commas (e.g. "Created date filter, removed redundant code").
- The OpenWeatherMap key in `src/app/weather/owm-config.ts` is committed on purpose. Never commit any new credentials. To use another key, pass it at build time instead: `npx ng build --define "OWM_API_KEY='<key>'"`, or `npm start -- --define "OWM_API_KEY='<key>'"`. The inner quotes are required. Without a define, the committed key is used.
- The Unsplash key for searched places' background photos is never committed. CI passes the `UNSPLASH_ACCESS_KEY` repository secret at build time like the OWM key (`src/app/weather/unsplash-config.ts`). For local development, keep the key in the gitignored `.unsplash-key` file and run `npm run start:key` or `npm run build:key`; without the file they behave as without a define. Without a key, searched places keep the dark background.
- OWM answers 401 "Invalid API key" both for a bad key and for an endpoint the key's plan doesn't include (`/group` on free keys). Test a key against `/weather` before calling it dead.
