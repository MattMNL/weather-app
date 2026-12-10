# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Status

Legacy AngularJS 1.6.4 app (2017): ES5, Gulp 3, Bower, Bootstrap 3, SCSS/BEM. A full rewrite to a modern stack is planned, so don't polish legacy patterns beyond what the task needs. The `rewrite-parity` skill describes what the rewrite must keep. The rebuild to Angular 22 happens on the `rebuild` branch and follows `REBUILD.md`.

## Build

- Setup is `npm install && bower install`. `gulp` (the default task) builds `build/app.min.css` and `build/app.min.js`, serves the repo root with BrowserSync and watches for changes.
- Gulp 3 crashes on Node 12+ ("primordials" error). The default Node is 26 (`/usr/local/bin/node`), and nvm also has 24.13. Until the tooling is upgraded, build with `npm run build` (`scripts/build.mjs`): it does what `gulp sass` and `gulp script` do, running Sass through `npx`, but has no autoprefixer, watcher or server. There are no lockfiles.
- Don't `npm install` packages into this project. npm 11 would prune about 300 hand-installed packages that aren't listed in package.json, including `gulp-babel` and its Babel presets.
- `build/` is gitignored, but `index.html` loads `build/app.min.*`. Nothing renders until a build has run, and changes to `js/`, `scss/` or the key only show after `npm run build`.
- `gulp image` overwrites `assets/img/` in place.
- Lint with `npm run lint`, which runs ESLint 10 through `npx` and works on Node 24 without Gulp. `eslint.config.mjs` lists the recommended rules inline because `@eslint/js` isn't installed. The jshint step inside `gulp script` has no reporter, so it never reports anything. There are no tests, no formatter and no CI.
- Per the README, the app must run from `file://`. So there's no routing and no `templateUrl`; component templates are inline template literals.

## Legacy code conventions

- Each file is one IIFE with `'use strict'`. Every injectable, including component controllers (named functions), declares `X.$inject = [...]`. `index.html` sets `ng-strict-di`, so implicit DI throws at runtime. Controllers use `var vm = this`.
- Components get a `wa` prefix (`waClock` → `<wa-clock>`). Files are named `name.type.js` (e.g. `js/components/clock.component.js`).
- JS is concatenated, not transpiled. `gulp script` globs a fixed list of directories in order (app.js → filters → services → factories → components → controllers), so a new JS directory must also be added to that list in `gulpfile.js` and in `scripts/build.mjs`.
- New SCSS partials must be `@import`ed in `scss/main.scss`. Use BEM with capitalised blocks (`.Weather__head__city`), the `e()`/`m()` mixins, `is-*` state classes, and the `mobile`/`tablet`/`desktop` breakpoint mixins.

## Git

- Commit directly to `develop`, without PRs. `master` is stale (it only has the first commit), so don't target it.
- Commit messages are informal, past tense, with changes separated by commas (e.g. "Created date filter, removed redundant code").
- The OpenWeatherMap key in `js/factories/weather.factory.js` is committed on purpose. Leave it there, but never commit any new credentials.
- OWM answers 401 "Invalid API key" both for a bad key and for an endpoint the key's plan doesn't include (`/group` on free keys). Test a key against `/weather` before calling it dead.
