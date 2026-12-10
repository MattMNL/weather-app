# Rebuild plan: Angular 22

Replace the AngularJS 1.6 app with an Angular 22 app that does everything the legacy app does, keeps its bug fixes, and is set up for agentic work: tests, lint and a formatter that Claude can run, and a CLAUDE.md that matches the new stack.

The spec is the `rewrite-parity` skill (`.claude/skills/rewrite-parity/SKILL.md`). This plan covers how to get there. The fixed legacy app lives on the `legacy-fixes` branch.

**Status (2026-12-10):** Phases 0–4 are done and all six decisions are signed off. Next up is Phase 5, the cutover.

## Decisions

Signed off on 2026-12-10.

1. **Drop the `file://` requirement.** Angular builds load as ES module scripts, and browsers won't load those from `file://`. Develop with `ng serve` and deploy the build as static files, for example on GitHub Pages. Keeping `file://` would need a custom post-build step that re-bundles everything into one classic script and gives up lazy loading. It's not worth it.
2. **Drop Bootstrap 3.** The app only uses its grid (`container`, `row`, `col-*`), `list-unstyled` and text alignment helpers. CSS grid and flexbox replace them.
3. **Keep the look and the assets:** the city photos, the IcoMoon/Meteocons icon font, Roboto, the splash loader and the vignette. The vignette is the app's only gradient, and it's part of the original design.
4. **Keep the committed OWM key** and move it into a single config file. Any key ships inside the client bundle, so it isn't a secret, but don't commit new ones (CLAUDE.md).
5. **No router and no SSR.** It's a single screen.
6. **Keep the `wa` component prefix,** so element names stay recognisable (`wa-clock`).

## Stack (checked 2026-12-10)

- **Angular 22.3**, the latest stable release (22.4 is in `next`). It needs Node `^22.22.3`, `^24.15` or `>=26`. The default Node here is 26 (`/usr/local/bin/node`). The 24.13 install under nvm is too old.
- **What `ng new` sets up in v22:** standalone components, zoneless change detection (no zone.js), the esbuild `@angular/build:application` builder, Vitest 5 with jsdom, TypeScript 6, Prettier, and a `public/` folder for static files. File names drop the type suffix (`clock.ts` rather than `clock.component.ts`).
- **Data:** `httpResource` (stable since 22.0) for the API calls, and signals for state.
- **Lint:** angular-eslint (`ng add angular-eslint`). **Formatting:** Prettier, as generated.

## Architecture

| Legacy | New |
|---|---|
| `LocationService`: cities, selected city, callback list | `cities.ts` (constant list) and a `WeatherStore` service holding a `selectedCity` signal |
| `WeatherFactory` (`$resource`) | `WeatherApi`: `/weather` and `/forecast` as `httpResource`s, config in one file |
| `IndexController`: initial load, splash | `App` component: loading, error or ready state |
| `waAppHeader`, `waClock` | `Header`, `Clock` (a signal ticking every second, cleaned up on destroy) |
| `waWeatherForecast`, `waCurrentWeather` | `Forecast`, `CurrentWeather` |
| `waAppNavigation` | `CityNav` |
| `waWeatherIcon` | `WeatherIcon` (OWM icon code to font class, as listed in the skill) |
| `windSpeed` filter | `windSpeed` pipe: m/s to km/h, whole numbers |
| `formatDate` filter | Removed. The forecast's `dt` is Unix seconds (UTC), so `dt * 1000` with `DatePipe` `'h a'` can't reintroduce the timezone bug |
| SCSS partials and Bootstrap | Global `styles.scss` (base elements, icon font) with partials in `src/styles/` (variables, breakpoint mixins, glyphs), component styles, and `app.scss` for the grid, backgrounds, vignette and splash |

**Data flow**
- **On start,** load current weather with one `/weather?id=` call per city, 5 in parallel. Never use `/group`, which free keys can't access. Show the splash until all 5 succeed. If any fails, show the error screen with the reason: the HTTP status and OWM's message, or a connection message for status 0.
- **Forecast:** create one resource per city the first time that city is selected, and keep it for the session. While it loads, show the full-width placeholder, then fade the entries in.
- **Every call** goes over `https://` with `units=metric` and `appid`. Type only the response fields the UI uses.
- **Backgrounds:** the selected city's `countryCode` picks the photo, with a 0.3s transition. Preload the other photos so switching doesn't flicker.

## Phases

Every phase ends with `npm run lint`, `npm test` and `npm run build` passing, and a commit on `rebuild`. Each phase is sized for one Claude Code session, with this plan and the parity skill as the brief.

### Phase 0: Setup
- [x] Create the `rebuild` branch off `agentic-setup`, with this plan.
- [x] Point npm at `https://registry.npmjs.org/`. `~/.npmrc` used plain `http://`, which let anyone on the network tamper with installed packages.
- [x] Do the work in a worktree: `git worktree add ../weather-app-rebuild rebuild`. It gets its own `node_modules`, so `npm install` can't prune the hand-installed legacy packages in this checkout. Keep this checkout on `legacy-fixes` for side-by-side comparison (`npm run build`, then open `index.html`).

### Phase 1: Scaffold (done)
- Remove the legacy app from the branch: `index.html`, `js/`, `scss/`, `gulpfile.js`, `bower.json`, `.htaccess` and the old `package.json`. Move the assets with `git mv assets public/assets`.
- Generate the app with `ng new` (SCSS, no routing, no SSR, prefix `wa`) and merge it into the repo root, keeping `README.md`, `CLAUDE.md` and `.claude/`. Then `ng add angular-eslint`, and add `lint` and `format` npm scripts.
- Update the agentic setup for the new stack:
  - CLAUDE.md: commands, conventions, Node 26, the worktree.
  - Lint hook: run ESLint and Prettier from `node_modules` on `src/**`.
  - Parity skill: point to `legacy-fixes` for the legacy source.
- Findings:
  - Recent `sass-embedded` binaries need macOS 14+, and this Mac can't go past macOS 13. `package.json` overrides `sass-embedded` to 1.89.0, whose binary does run here.
  - npm 11 blocks install scripts. esbuild, lmdb and msgpackr-extract work without theirs.
  - `@angular/router` and `@angular/forms` were removed, since the app has no routes or forms.

### Phase 2: Data layer (done)
- Config (key, base URL, units), API models, `WeatherApi` and `WeatherStore`, including the forecast cache.
- Unit tests, using `HttpTestingController` for the HTTP ones:
  - 5 per-city requests with the right params, and no `/group`
  - error reasons for a 401 with a message and for status 0
  - wind conversion
  - forecast times from UTC `dt`
  - all 18 icon codes
  - the forecast fetched only once per city
- Result: everything lives in `src/app/weather/`, with 38 tests. A temporary page against the live API loaded all 5 cities and London's forecast. The `WindSpeedPipe` and `weatherIconClass()` are ready for Phase 3. The store already serves the first 5 forecast entries (`selectedForecast`).
- Findings:
  - Angular 22 has a `@Service()` decorator for auto-provided services, which replaces `@Injectable({ providedIn: 'root' })`.
  - `withFetch()` is deprecated because fetch is already the default backend.
  - The default city's forecast now loads at start, in parallel with current weather. The legacy app waited until the forecast component rendered.

### Phase 3: UI (done)
- Build the components bottom-up: `WeatherIcon`, `Clock`, `Header`, `CurrentWeather`, `Forecast`, `CityNav`, then the `App` shell with its splash, error and ready states.
- Port the styles. Replace the Bootstrap grid and keep the breakpoints.
- A few small accessibility fixes beyond parity: city items become `<button>`s with `aria-pressed`, icons get `aria-hidden`, and the error message goes in a `role="alert"` region.
- Component tests with mocked HTTP.
- Result: 50 tests. `app.spec.ts` drives the whole UI through `HttpTestingController`: splash, error reason, ready state, forecast placeholder, and switching city. Breaking the nav's click handler fails exactly the switch test. Headless Chrome screenshots against the legacy app (live API, same minute) match at 375, 768, 1024 and 1440px, including after clicking Paris and on the error screen with the API blocked.
- Findings:
  - Legacy defines `tablet` and `desktop` mixins but never uses them. The real breakpoints are `mobile` (≤480px) and Bootstrap's: the 8/4 columns from 768px, and container widths of 750, 970 and 1170px from 768, 992 and 1200px. The rebuild ports exactly those.
  - Between 768 and 1199px the legacy layout breaks: the forecast wraps onto two rows and the big temperature splits from its °C. The rebuild keeps this for parity. It's a candidate to fix after cutover.
  - The style assets moved from `public/` to `src/assets/`, so the build bundles them with content hashes and relative `./media/` URLs. Only the favicon stays in `public/`. The EOT and SVG font files were dropped, since they only served IE and old iOS.
  - Bootstrap's clearfix on `.container` also stopped the header's top margin collapsing through it. Without it, a 50px dark band showed above the photo, so `.container` now uses `display: flow-root`.
  - Angular's `'medium'` date format puts a comma after the year, and AngularJS's didn't. The clock uses `'MMM d, y h:mm:ss a'` to match.
  - A `<button>` stretched taller than its content centres that content vertically. The nav buttons are top-aligned flex columns to match the legacy list items, and plain blocks on mobile so the margins still collapse.
  - Valid HTML: the city name is an `h1` (it was a `div` inside an `h2`), the date is a `p`, and the nav buttons use spans in place of `h4` and `p`, with the same box metrics. Temperatures get visually hidden "°C" text.
  - Small motion changes: the background transitions only `background-image`, not `all`, and forecast entries fade in with a keyframe animation that's turned off under `prefers-reduced-motion`.
  - Screenshot tooling for Phase 4: Chrome's `--window-size` can't go narrower than its minimum window, so use DevTools device emulation (`Emulation.setDeviceMetricsOverride`). On this Mac, `--remote-debugging-port` never opens, but `--remote-debugging-pipe` works.

### Phase 4: Parity check (done)
- Run the legacy and new apps side by side against the same mocked API responses. Compare headless Chrome screenshots at 375, 1024 and 1440px wide.
- Go through the skill's checklist line by line, including "Fixed legacy bugs".
- Do a final check against the live API with the committed key.
- Result: `.claude/skills/rewrite-parity/parity-check.mjs` runs 10 scenarios at 15 viewport sizes (see the skill). Two final runs both matched the legacy app on every size: the same text, icons, classes, downloaded photos and API requests, and 0.00% pixel difference. The one exception was the loading splash on one run, at 0.56%: its animated dots were caught at a different moment. The only extra request is the known early forecast. The live check matched too, apart from OWM data that changed between the two apps' requests.
- Checklist:
  - Data: the same 5 cities, ids, order and backgrounds, London by default. One `/weather` per city at start. Each forecast fetched once per city, including when switching back and forth. Every call uses `https`, `units=metric` and `appid`, and never `/group`.
  - UI: splash, both error reasons (401 and offline), header and clock format, the forecast (5 entries, labels, rounding, placeholder, fade-in), current weather, navigation and selection, backgrounds with vignette and preload, every breakpoint, and all 18 icons.
  - Fixed legacy bugs: wind in km/h, UTC forecast times shown in local time (checked in Amsterdam and New York time), https, the vignette, preloading, the full-width placeholder while loading, no `/group`, and the error screen all hold. Two items don't apply to Angular: the per-request params object, since the rebuild builds params per call, and strict DI, which `inject()` replaces.
  - Rounding is identical, including the edge cases: 11.5 → 12, 2.5 → 3, −1.5 → −2, −2.5 → −3, −0.3 → 0, and 6.25 m/s → 22.5 → 23 km/h. Angular's `DecimalPipe` uses the same rounding and negative-zero rules as AngularJS's `number` filter.
- Findings:
  - A failed forecast differed. Legacy sets `is-loaded` on `$resolved`, which is also true after an error, so the empty box collapses. The rebuild kept showing the full-width loading placeholder forever. Fixed: the store now exposes `selectedForecastStatus`, and the box gets `is-loaded` once the request settles either way. The skill now records this behaviour.
  - Legacy logs "Possibly unhandled rejection" when a forecast fails. The rebuild logs nothing beyond the browser's own failed-request line.
  - Chrome keeps no resource timing for `file://` pages, so the script tracks photo downloads through DevTools network events.
  - Fixed waits made the screenshots flaky: when Google Fonts was slow, the legacy page sometimes hadn't bootstrapped yet. The script now waits until fonts are loaded, the DOM is stable and the network is idle.

### Phase 5: Cutover
- Rewrite the README to cover what the app is and `npm start`, `npm test` and `npm run build`.
- Optional: a GitHub Actions workflow that runs lint, tests and the build, and deploys to GitHub Pages. That would be the repo's first CI. If the app is served from a sub-path, keep asset URLs relative.
- Merge `rebuild` into `develop` once parity is signed off. If `legacy-fixes` has been merged into `develop` first, expect delete/modify conflicts on the legacy files, and resolve them in favour of `rebuild`.
- Delete this plan, and keep the parity skill as the regression spec.

## Risks

- **OWM changes what free keys can use.** `/group` already went this way. All API access sits in `WeatherApi`, and failures show on the error screen. `/data/2.5/weather` and `/forecast` work on the committed key (checked 2026-12-10).
- **The committed key gets revoked.** No new key may be committed. A replacement can be passed at build time as `OWM_API_KEY` (`ng build --define`, see `owm-config.ts`), and builds without it fall back to the committed key. Either way, the key ends up readable in the deployed bundle.

## Out of scope

New features (more cities, search, geolocation, °F), SSR, offline/PWA, i18n, and replacing the icon font with SVG icons. These can come later, on top of a working rebuild.
