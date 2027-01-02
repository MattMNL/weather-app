---
name: rewrite-parity
description: Reference spec of what the legacy AngularJS weather app does (cities, OpenWeatherMap calls, UI features, icon mapping, styling), plus legacy bugs that must not come back, and a script that checks the Angular app against it. Use when changing the app's behaviour or looks, when reviewing such a change, or when checking the app still matches the legacy one.
---

# Legacy weather app: parity reference

The legacy app (`index.html`, `js/`, `scss/`) lives on the `legacy-fixes` branch, which the main checkout (`../weather-app`) keeps checked out. Read its files with `git show legacy-fixes:<path>`. To run it, use `npm run build` in the main checkout, then open its `index.html`. The Angular rebuild met this checklist at cutover (2026-12-10), and keeps it as its regression spec. A deliberate change in behaviour should update this file too. When in doubt, check the legacy source.

## Data

Cities are hardcoded in `js/services/locations.service.js`. London is selected by default. `countryCode` decides which background is shown.

| City      | OWM city id | countryCode |
|-----------|-------------|-------------|
| London    | 2643743     | gb          |
| Amsterdam | 2759794     | nl          |
| Paris     | 6455259     | fr          |
| Berlin    | 2950159     | de          |
| Stockholm | 2673730     | se          |

The rebuild added four cities after cutover (2026-12-11), after Stockholm in the nav: Vienna (2761369, `at`), Seville (2510911, `es`), Rome (3169070, `it`) and New York (5128581, `us`). OWM names Sevilla "Seville", and the header shows OWM's name, so the city list uses it too. Everything below about the legacy app's "5" cities applies to all 9 in the rebuild.

The app uses OpenWeatherMap API 2.5 (`js/factories/weather.factory.js`). Every call sends `units=metric` and `appid`.
- `GET /data/2.5/weather?id=<id>` runs once per city on load (5 calls in parallel) and fetches current weather.
- `GET /data/2.5/forecast?id=<id>` runs the first time a city is selected. The result is cached on that city for the rest of the session.

## UI

- Splash screen: `.Splash`, a `#3a3e4e` background with `assets/img/grid.svg`. It shows until all 5 current-weather calls resolve. If any fails, the loader is replaced by "The weather couldn't be loaded" and the reason: OWM's status and message, or a connection message when there's no response.
- Header: the selected city name (the API's `name` field) with a location icon, and a live clock (`date:'medium'`, updated every second). The legacy clock shows the viewer's own time. The rebuild's shows the selected city's local time, and carries a `title` naming the city ("London time"), since the number alone no longer says whose time it is. Both read the city's offset from OWM's `timezone` field of that city's current weather (a deliberate difference, see "Expected difference" below).
- Search (rebuild-only, added 2027-01-01): a search bar under the header clock (`wa-location-search`), built on PrimeNG's unstyled AutoComplete (added 2027-01-02; the dropdown, keyboard navigation and focus are PrimeNG's, styled under `.Weather__head__search`). Typing (PrimeNG's 300ms delay, from two characters) queries `GET /geo/1.0/direct` with `limit=5`; picking a result loads that location's `/weather` and `/forecast` by its `lat`/`lon` (geocoding gives no city id), and PrimeNG leaves the picked label in the input. The searched place shows in the main view and the clock, but the nav keeps the nine preset cities. Its background is a landscape photo from Unsplash (`api.unsplash.com/search/photos`, one result), fetched when the build has an `UNSPLASH_ACCESS_KEY` (CI passes the repository secret; locally, `--define "UNSPLASH_ACCESS_KEY='<key>'"`). Without a key, or when the request fails or finds nothing, the place falls back to its country photo or the dark background, and a credit line ("Photo by … on Unsplash", linking to the photographer and Unsplash) shows under the nav only while a searched photo is up, as Unsplash's terms require; preset cities always keep their bundled photo. The parity snapshot doesn't compare the search bar, and its scenarios never type, so no geocoding or Unsplash request runs during a parity check; the bar's pixels do show up in the diff image.
- Forecast, left column (`col-sm-8`): the first 5 entries of the 3-hourly forecast. Each entry shows an hour label (`h a`), an icon, and the temperature rounded to a whole number with a °C icon. Entries fade in through the `is-loaded` class. `is-loaded` is also set when the forecast request fails, so the empty box collapses to nothing (no error message), and that city's forecast isn't retried in the session. The legacy app labels the hours in the viewer's time zone; the rebuild labels them in the selected city's, to match its clock (a deliberate difference, see "Expected difference" below).
- Current weather, right column (`col-sm-4`): an icon, the temperature (whole number) with a °C icon, and wind speed.
- Navigation, at the bottom: all 5 cities, each with icon, temperature and wind. Clicking a city selects it, and the selected city gets `is-selected`. The rebuild's 9 cities don't fit narrower desktops, so each is at least 170px wide, nothing in them wraps, and the bar scrolls sideways below about 1360px. On mobile it scrolls two at a time, as before.
- Background: a full-cover photo for the selected city (`assets/img/bg-*.jpg`) with a 0.3s transition. The other photos are preloaded so switching doesn't flicker.
- Breakpoints: mobile ≤480px is the only one the app's own styles use (the `tablet` and `desktop` mixins are defined but never included). Bootstrap 3's grid adds the rest: the 8/4 columns from 768px, and container widths of 750, 970 and 1170px from 768, 992 and 1200px. Font: Roboto 300–900 from Google Fonts. Weather icons come from the IcoMoon/Meteocons font in `assets/fonts/`.
- Icon mapping, from OWM icon code to icon font class `icon-<name>`:
  01d sun, 01n moon, 02d cloudy, 02n cloud, 03d/03n cloud2, 04d/04n cloudy2, 09d/09n rainy2, 10d/10n rainy, 11d/11n lightning2, 13d/13n snowy3, 50d weather, 50n weather2.

## Fixed legacy bugs: keep them fixed

These were bugs in the original app. They're fixed in the legacy code now, and the Angular app must not bring them back.
- Wind: OWM returns m/s with `units=metric`. The UI converts it to km/h (×3.6, whole numbers) through the `windSpeed` filter.
- Forecast `dt_txt` is UTC. It's parsed with a `Z` suffix, so it isn't read as the viewer's local time by mistake. Which zone then labels the hour is up to the app: the legacy one shows the viewer's, the rebuild the selected city's (see "Expected difference" below).
- Every time the app shows comes from one place: `cityTime()` in `src/app/weather/weather-models.ts` shifts a moment onto UTC by the selected city's offset, and the templates format it as `'UTC'`. `DatePipe` only takes offsets (`'+0100'`, `'UTC'`), not names like `'Europe/Rome'`, so names would be silently ignored. Change the clock or the labels without it and the two drift apart again.
- The API is called over `https://`, to avoid mixed-content errors on HTTPS hosts.
- Each request gets its own params object instead of mutating a shared one.
- The radial vignette (`.app-container:before`) renders. The background preload lives on `:after` as `content: url(...)` on a 0×0 box, because `display: none` skips the downloads.
- `is-loaded` waits for `forecast.$resolved`, so a full-width placeholder shows while the forecast loads.
- All DI is explicit (`$inject`), enforced by `ng-strict-di`.
- The initial load doesn't use `/data/2.5/group`: OWM answers 401 "Invalid API key" there for free keys, even valid ones (checked 2026-12-10), which left the app on the splash screen.
- A failed initial load shows an error with the reason instead of an endless loader.

## Parity check script

`parity-check.mjs` (next to this file) runs both apps in headless Chrome against the same mocked OWM responses, with the clock frozen at 2026-12-10 15:42:10 UTC, the Europe/Amsterdam time zone and the en-US locale. Build both apps first, then run from the rebuild checkout:

```sh
node .claude/skills/rewrite-parity/parity-check.mjs \
  --legacy ../weather-app/index.html --new dist/weather-app/browser --out <dir> [--only ready,paris]
```

- Scenarios: ready at 375, 768, 1024 and 1440px; clicking Paris and Stockholm; New York time; switching cities back and forth (forecast cache); loading; forecast loading or failing; a 401; offline.
- The fixtures cover half-way rounding, a negative that rounds to 0, wind that converts to x.5 km/h, and all 18 icon codes.
- Cities only the rebuild has (`REBUILD_ONLY`) get mocked weather too, but their nav items, nav icons and photos are left out of the comparison. The report's ready @ 1440 JSON lists them under `rebuildOnly`. Their extra nav columns make the pixel diff larger wherever the nav bar is on screen: several percent at 768, 1024 and 1440px.
- Per run it compares the visible text, icon classes, selected city, background class, forecast box state and which city photos were downloaded, plus a pixel diff. It lists both apps' OWM requests (flagging any without `https`, `units` or `appid`) and console errors side by side. It writes `report.md`, both screenshots and a diff image (differences in red) to `<dir>`. It exits 1 when content differs.
- Known noise, so rerun before chasing it:
  - a few hundredths of a percent on single glyphs is font rasterisation;
  - up to about 0.6% in the loading scenario is the splash's pulsing dots (`grid.svg` animates), caught at a different moment.
- Expected difference: the rebuild requests the default city's forecast at start, so error and loading scenarios show one extra `forecast London` request.
- Expected difference: the times. The rebuild shows the selected city's local time, from OWM's `timezone` in each city's `/weather` response (so the mocks send one per city), while the legacy app shows the viewer's. That's the header clock (`date`) and the forecast hour labels (`forecastLabels`); the script leaves both out of the comparison and prints them under Details instead, and their pixels show up in the diff wherever they're on screen. The snapshot still compares the forecast temperatures (`forecastTemps`) and every `datetime` attribute, neither of which depends on a time zone.
- Cities whose offset matches the viewer's (Europe/Amsterdam in December: Amsterdam, Paris, Berlin, Stockholm, Vienna, Seville and Rome) render the same times as the legacy app, so only London (UTC) and New York (UTC-5) differ.
