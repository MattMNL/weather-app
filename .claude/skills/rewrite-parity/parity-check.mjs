#!/usr/bin/env node
// Runs the legacy and new apps side by side in headless Chrome against the same mocked
// OpenWeatherMap responses, a frozen clock and a fixed time zone. Compares what each renders
// (text, icons, classes), what it requests, its console errors, and how it looks (pixel diff).
//
//   node .claude/skills/rewrite-parity/parity-check.mjs \
//     --legacy ../weather-app/index.html --new dist/weather-app/browser --out <dir> [--only a,b]
//
// Build both first: `npm run build` in each checkout. No dependencies beyond Node 22+ and Chrome
// (set CHROME to override the macOS path). Exits 1 when the rendered content differs.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

const { values: args } = parseArgs({
  options: {
    legacy: { type: 'string' },
    new: { type: 'string' },
    out: { type: 'string' },
    only: { type: 'string' },
  },
});
if (!args.legacy || !args.new || !args.out) {
  console.error('Usage: parity-check.mjs --legacy <index.html> --new <build dir> --out <dir>');
  process.exit(2);
}
const CHROME =
  process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = path.resolve(args.out);
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------------------------------------
// Fixtures. Edge cases on purpose: half-way rounding (11.5, 2.5, -1.5, -2.5), a negative that
// rounds to zero (-0.3), wind that converts to x.5 km/h (6.25 m/s), and all 18 icon codes across
// the ready, Paris and Stockholm scenarios.

const NOW = Date.UTC(2026, 11, 10, 15, 42, 10); // the frozen clock
const FIRST_DT = 1796914800; // 2026-12-10 15:00 UTC, the first forecast entry

const CURRENT = {
  2643743: { name: 'London', temp: 11.5, wind: 6.25, icon: '04d', description: 'broken clouds', timezone: 0 },
  2759794: { name: 'Amsterdam', temp: -0.3, wind: 9.2, icon: '10n', description: 'light rain', timezone: 3600 },
  6455259: { name: 'Paris', temp: 2.5, wind: 0, icon: '50d', description: 'mist', timezone: 3600 },
  2950159: { name: 'Berlin', temp: -1.5, wind: 4.4, icon: '13d', description: 'snow', timezone: 3600 },
  2673730: { name: 'Stockholm', temp: -12.49, wind: 13.9, icon: '11d', description: 'thunderstorm', timezone: 3600 },
  // Cities only the rebuild has. The comparison leaves them out (see REBUILD_ONLY).
  2761369: { name: 'Vienna', temp: 3.7, wind: 2.1, icon: '03d', description: 'scattered clouds', timezone: 3600 },
  2510911: { name: 'Seville', temp: 17.2, wind: 3.6, icon: '01d', description: 'clear sky', timezone: 3600 },
  3169070: { name: 'Rome', temp: 13.8, wind: 1.5, icon: '02d', description: 'few clouds', timezone: 3600 },
  5128581: { name: 'New York', temp: 7.8, wind: 3.1, icon: '01d', description: 'clear sky', timezone: -18000 },
};
// Added after cutover, so the legacy app doesn't have them: their nav items, nav icons and
// photos aren't compared. City name to photo (`bg-<photo>.jpg`).
const REBUILD_ONLY = { Vienna: 'vienna', Seville: 'seville', Rome: 'rome', 'New York': 'newyork' };
const FORECAST_ICONS = {
  2643743: ['01d', '01n', '02d', '02n', '03d', '04d', '04d', '04d'],
  6455259: ['11n', '13n', '50n', '01d', '02d', '02d', '02d', '02d'],
  2673730: ['03n', '04n', '09d', '09n', '10d', '10d', '10d', '10d'],
};
const FORECAST_TEMPS = [11.5, 10.49, 9.5, -0.4, -2.5, -3, -3, -3];

function currentBody(id) {
  const city = CURRENT[id];
  return {
    coord: { lon: 0, lat: 0 },
    weather: [{ id: 800, main: 'Weather', description: city.description, icon: city.icon }],
    main: { temp: city.temp, feels_like: city.temp, pressure: 1009, humidity: 81 },
    wind: { speed: city.wind, deg: 270 },
    dt: Math.floor(NOW / 1000),
    id,
    name: city.name,
    cod: 200,
    // The rebuild reads this to show the city's own time in its clock.
    timezone: city.timezone,
  };
}

function forecastBody(id) {
  const icons = FORECAST_ICONS[id] ?? FORECAST_ICONS[2643743];
  return {
    cod: '200',
    cnt: icons.length,
    list: icons.map((icon, i) => {
      const dt = FIRST_DT + i * 3 * 3600;
      return {
        dt,
        dt_txt: new Date(dt * 1000).toISOString().replace('T', ' ').slice(0, 19),
        main: { temp: FORECAST_TEMPS[i] },
        weather: [{ id: 800, main: 'Weather', description: `forecast ${icon}`, icon }],
      };
    }),
    city: { id, name: CURRENT[id].name },
  };
}

// ---------------------------------------------------------------------------------------------
// Scenarios. `weather` and `forecast` say how the mock answers: ok, hold (never), fail (no
// connection), 401 or 500. `clicks` are nav item indexes, clicked in order.

const SCENARIOS = [
  { name: 'ready', sizes: ['375x812', '768x1024', '1024x768', '1440x900'] },
  { name: 'paris', sizes: ['1440x900'], clicks: [2] },
  { name: 'stockholm', sizes: ['375x812', '1440x900'], clicks: [4] },
  { name: 'new-york', sizes: ['1440x900'], timezone: 'America/New_York' },
  { name: 'cache', sizes: ['1440x900'], clicks: [2, 0, 2, 4, 0] },
  { name: 'loading', sizes: ['1024x768'], weather: 'hold' },
  { name: 'forecast-loading', sizes: ['1440x900'], forecast: 'hold' },
  { name: 'forecast-error', sizes: ['1440x900'], forecast: '500' },
  { name: 'error-401', sizes: ['375x812', '1024x768'], weather: '401' },
  { name: 'offline', sizes: ['1024x768'], weather: 'fail', forecast: 'fail' },
].filter((s) => !args.only || args.only.split(',').includes(s.name));

const ERROR_BODIES = {
  401: { cod: 401, message: 'Invalid API key. Please see https://openweathermap.org/faq#error401 for more info.' },
  500: { cod: '500', message: 'Internal error' },
};

// Freezes Date at NOW (the clock keeps ticking, but shows the same second).
const FREEZE_DATE = `(() => {
  const RealDate = Date;
  function FrozenDate(...args) {
    if (!new.target) return new RealDate(${NOW}).toString();
    return args.length ? new RealDate(...args) : new RealDate(${NOW});
  }
  FrozenDate.prototype = RealDate.prototype;
  FrozenDate.now = () => ${NOW};
  FrozenDate.parse = RealDate.parse;
  FrozenDate.UTC = RealDate.UTC;
  globalThis.Date = FrozenDate;
})();`;

// Reads what a user sees, in both apps' shared BEM class names. Skips hidden and
// visually-hidden text, so the new app's screen-reader-only "°C" doesn't count. Nav items of
// rebuild-only cities, and their icons, go in `rebuildOnly` instead, which isn't compared.
// `date` and `forecastLabels` are deliberate differences (see DELIBERATE_DIVERGENCE) and are only
// reported.
const SNAPSHOT = `(() => {
  const rebuildOnly = new Set(${JSON.stringify(Object.keys(REBUILD_ONLY))});
  const shown = (el) => el && el.checkVisibility();
  const text = (root) => {
    if (!shown(root)) return null;
    const parts = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (el.closest('.visually-hidden') || !shown(el)) continue;
      parts.push(node.data);
    }
    return parts.join(' ').replace(/\\s+/g, ' ').trim();
  };
  const all = (selector) => [...document.querySelectorAll(selector)].filter(shown);
  const splash = document.querySelector('.Splash');
  const main = document.querySelector('.app-container');
  const forecast = document.querySelector('.Weather__forecast');
  const isExtra = (item) =>
    rebuildOnly.has(item.querySelector('.Weather__navigation__item__city')?.textContent.trim());
  const navItems = all('.Weather__navigation__item');
  const shared = navItems.filter((item) => !isExtra(item));
  const extraIcon = (el) => isExtra(el.closest('.Weather__navigation__item') ?? el);
  return {
    background: [...(main?.classList ?? [])].filter((c) => c.startsWith('selected-')).join(' '),
    splash: !shown(splash) ? 'hidden' : splash.classList.contains('is-error') ? 'error' : 'loading',
    splashText: text(splash),
    city: text(document.querySelector('.Weather__head__city')),
    date: text(document.querySelector('.Weather__head__date')),
    current: text(document.querySelector('.Weather__current')),
    forecastLoaded: shown(forecast) ? forecast.classList.contains('is-loaded') : null,
    forecastWidth: shown(forecast) ? Math.round(forecast.getBoundingClientRect().width) : null,
    forecastTemps: all('.Weather__forecast__item__temp').map(text),
    forecastLabels: all('.Weather__forecast__item__label').map(text),
    nav: shared.map(text),
    selected: shared.findIndex((el) => el.classList.contains('is-selected')),
    icons: all('.Weather-icon').filter((el) => !extraIcon(el)).map((el) => [...el.classList].filter((c) => c.startsWith('icon-')).join(' ')),
    rebuildOnly: { nav: navItems.filter(isExtra).map(text) },
  };
})()`;

// Fields the two apps are allowed to differ in. `rebuildOnly` holds the cities the legacy app
// doesn't have. `date` and `forecastLabels` are times the rebuild renders in the selected city's
// zone (from OWM's `timezone`) and the legacy app in the viewer's, so they never agree and their
// pixels differ wherever the clock or the hour labels are on screen.
const DELIBERATE_DIVERGENCE = new Set(['rebuildOnly', 'date', 'forecastLabels']);

// The same two, for the report: each names a snapshot field and why it differs.
const REPORTED_DIVERGENCE = [
  ["date", "the rebuild shows the selected city's time, the legacy app the viewer's"],
  [
    "forecastLabels",
    "the rebuild shows the forecast hours in the city's time, the legacy app in the viewer's",
  ],
];

// ---------------------------------------------------------------------------------------------
// Chrome over the DevTools pipe (remote debugging ports don't open on every machine).

const profile = mkdtempSync(path.join(tmpdir(), 'parity-chrome-'));
const chrome = spawn(
  CHROME,
  ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--remote-debugging-pipe', `--user-data-dir=${profile}`],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
);
const pending = new Map();
const listeners = new Set();
let nextId = 0;
let buffer = '';
chrome.stdio[4].on('data', (chunk) => {
  buffer += chunk.toString('utf8');
  for (let end = buffer.indexOf('\0'); end !== -1; end = buffer.indexOf('\0')) {
    const message = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end + 1);
    if (message.id) {
      pending.get(message.id)?.(message);
      pending.delete(message.id);
    } else {
      for (const listener of listeners) listener(message);
    }
  }
});
function send(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`${method}: no answer from Chrome in 30s`));
    }, 30_000);
    pending.set(id, (message) => {
      clearTimeout(timer);
      if (message.error) reject(new Error(`${method}: ${message.error.message}`));
      else resolve(message.result);
    });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------------------------
// The new app is served over HTTP (it needs a real origin); the legacy one runs from file://.

function serve(dir) {
  const root = path.resolve(dir);
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
    '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
  const server = createServer((req, res) => {
    let file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) {
      file = path.join(root, 'index.html');
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] ?? 'application/octet-stream' });
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const isDir = (p) => existsSync(p) && statSync(p).isDirectory();
const servers = [];
async function appUrl(target) {
  if (/^(https?|file):/.test(target)) return target;
  if (isDir(target)) {
    const server = await serve(target);
    servers.push(server);
    return `http://127.0.0.1:${server.address().port}/`;
  }
  return pathToFileURL(path.resolve(target)).href;
}
const APPS = { legacy: await appUrl(args.legacy), new: await appUrl(args.new) };

// ---------------------------------------------------------------------------------------------

function answer(sessionId, requestId, url, scenario) {
  const endpoint = url.pathname.split('/').pop();
  const id = Number(url.searchParams.get('id'));
  const mode = (endpoint === 'forecast' ? scenario.forecast : scenario.weather) ?? 'ok';
  if (mode === 'hold') return;
  if (mode === 'fail') {
    return send('Fetch.failRequest', { requestId, errorReason: 'InternetDisconnected' }, sessionId);
  }
  const known = endpoint in { weather: 1, forecast: 1 } && id in CURRENT;
  const status = mode === 'ok' ? (known ? 200 : 404) : Number(mode);
  const body =
    status === 200
      ? endpoint === 'weather' ? currentBody(id) : forecastBody(id)
      : ERROR_BODIES[status] ?? { cod: String(status), message: 'city not found' };
  return send('Fetch.fulfillRequest', {
    requestId,
    responseCode: status,
    responseHeaders: [
      { name: 'Content-Type', value: 'application/json; charset=utf-8' },
      { name: 'Access-Control-Allow-Origin', value: '*' },
    ],
    body: Buffer.from(JSON.stringify(body)).toString('base64'),
  }, sessionId);
}

async function run(app, scenario, size) {
  const [width, height] = size.split('x').map(Number);
  const { browserContextId } = await send('Target.createBrowserContext');
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);

  const requests = [];
  const errors = [];
  // City photos downloaded: the selected one plus the preloaded rest. Network events, because
  // Chrome keeps no resource timing for file:// pages.
  const photoRequests = new Map();
  const photos = new Set();
  // Requests still loading, apart from mocked API calls (which may be held on purpose).
  const inflight = new Set();
  let markLoaded;
  const loaded = new Promise((resolve) => (markLoaded = resolve));
  const listener = ({ method, params, sessionId: from }) => {
    if (from !== sessionId) return;
    if (method === 'Page.loadEventFired') {
      markLoaded();
    } else if (method === 'Network.requestWillBeSent') {
      if (!params.request.url.includes('api.openweathermap.org')) inflight.add(params.requestId);
      const photo = params.request.url.match(/bg-([a-z]+)[^/]*\.jpg/)?.[1];
      if (photo) photoRequests.set(params.requestId, photo);
    } else if (method === 'Network.loadingFinished' || method === 'Network.loadingFailed') {
      inflight.delete(params.requestId);
      if (method === 'Network.loadingFinished' && photoRequests.has(params.requestId)) {
        photos.add(photoRequests.get(params.requestId));
      }
    } else if (method === 'Fetch.requestPaused') {
      const url = new URL(params.request.url);
      requests.push({
        endpoint: url.pathname.split('/').pop(),
        id: url.searchParams.get('id'),
        https: url.protocol === 'https:',
        units: url.searchParams.get('units'),
        appid: Boolean(url.searchParams.get('appid')),
      });
      answer(sessionId, params.requestId, url, scenario)?.catch(() => {});
    } else if (method === 'Runtime.exceptionThrown') {
      errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    } else if (method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(params.type)) {
      errors.push(params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    } else if (method === 'Log.entryAdded' && params.entry.level === 'error') {
      errors.push(params.entry.text + (params.entry.url ? ` (${params.entry.url})` : ''));
    }
  };
  listeners.add(listener);

  // Waits until fonts are in, the DOM has stopped changing and nothing is loading for a second,
  // then lets the 0.3s transitions and fade-ins finish. Gives up after 20s.
  const settle = async () => {
    await page('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
    const deadline = Date.now() + 20_000;
    let last = '';
    let stableSince = Date.now();
    while (Date.now() < deadline) {
      const { result } = await page('Runtime.evaluate', {
        expression: 'document.documentElement.outerHTML',
        returnByValue: true,
      });
      if (result.value !== last || inflight.size) {
        last = result.value;
        stableSince = Date.now();
      } else if (Date.now() - stableSince >= 1000) {
        break;
      }
      await sleep(200);
    }
    await sleep(700);
  };

  try {
    await page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width <= 480 });
    await page('Emulation.setTimezoneOverride', { timezoneId: scenario.timezone ?? 'Europe/Amsterdam' });
    await page('Emulation.setLocaleOverride', { locale: 'en-US' });
    await page('Page.addScriptToEvaluateOnNewDocument', { source: FREEZE_DATE });
    await page('Fetch.enable', { patterns: [{ urlPattern: '*api.openweathermap.org*' }] });
    await page('Network.enable');
    await page('Runtime.enable');
    await page('Log.enable');
    await page('Page.enable');
    await page('Page.navigate', { url: APPS[app] });
    await Promise.race([loaded, sleep(20_000)]);
    await settle();

    for (const index of scenario.clicks ?? []) {
      await page('Runtime.evaluate', {
        expression: `document.querySelectorAll('.Weather__navigation__item')[${index}]?.click()`,
      });
      await settle();
    }

    const snapshot = (await page('Runtime.evaluate', { expression: SNAPSHOT, returnByValue: true })).result.value;
    const extraPhotos = Object.values(REBUILD_ONLY);
    snapshot.photos = [...photos].filter((p) => !extraPhotos.includes(p)).sort();
    snapshot.rebuildOnly.photos = [...photos].filter((p) => extraPhotos.includes(p)).sort();
    const shot = await page('Page.captureScreenshot', { format: 'png' });
    const file = path.join(OUT, `${scenario.name}-${width}-${app}.png`);
    writeFileSync(file, Buffer.from(shot.data, 'base64'));
    return { snapshot, requests, errors, file };
  } finally {
    listeners.delete(listener);
    await send('Target.disposeBrowserContext', { browserContextId });
  }
}

// Pixel diff in Node, with just enough PNG to read Chrome's screenshots (8-bit RGB or RGBA,
// not interlaced) and write the diff: differing pixels in red over a dimmed copy of the new one.

function readPng(file) {
  const buf = readFileSync(file);
  const idat = [];
  let width, height, depth, type, interlace;
  for (let pos = 8; pos < buf.length; ) {
    const length = buf.readUInt32BE(pos);
    const kind = buf.toString('ascii', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + length);
    if (kind === 'IHDR') {
      [width, height, depth, type, interlace] = [data.readUInt32BE(0), data.readUInt32BE(4), data[8], data[9], data[12]];
    } else if (kind === 'IDAT') {
      idat.push(data);
    }
    pos += 12 + length;
  }
  if (depth !== 8 || interlace !== 0 || (type !== 2 && type !== 6)) {
    throw new Error(`${file}: unsupported PNG (bit depth ${depth}, colour type ${type})`);
  }
  const bpp = type === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idat));
  const rgb = Buffer.alloc(width * height * 3);
  let previous = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = new Uint8Array(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? line[x - bpp] : 0;
      const b = previous[x];
      const c = x >= bpp ? previous[x - bpp] : 0;
      if (filter === 1) line[x] += a;
      else if (filter === 2) line[x] += b;
      else if (filter === 3) line[x] += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
        line[x] += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
    }
    for (let x = 0; x < width; x++) {
      rgb.set(line.subarray(x * bpp, x * bpp + 3), (y * width + x) * 3);
    }
    previous = line;
  }
  return { width, height, rgb };
}

function writePng(file, width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  }
  const chunk = (kind, data) => {
    const body = Buffer.concat([Buffer.from(kind, 'ascii'), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  writeFileSync(file, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]));
}

/** Share of pixels where any channel differs by more than 16. Writes the diff image to `out`. */
function diff(fileA, fileB, out) {
  const [a, b] = [readPng(fileA), readPng(fileB)];
  if (a.width !== b.width || a.height !== b.height) return 1;
  const image = Buffer.alloc(a.rgb.length);
  let changed = 0;
  for (let p = 0; p < a.rgb.length; p += 3) {
    const delta = Math.max(
      Math.abs(a.rgb[p] - b.rgb[p]),
      Math.abs(a.rgb[p + 1] - b.rgb[p + 1]),
      Math.abs(a.rgb[p + 2] - b.rgb[p + 2]),
    );
    if (delta > 16) {
      changed++;
      image.set([255, 0, 64], p);
    } else {
      const grey = (b.rgb[p] * 0.3 + b.rgb[p + 1] * 0.59 + b.rgb[p + 2] * 0.11) * 0.35;
      image.fill(grey, p, p + 3);
    }
  }
  writePng(out, a.width, a.height, image);
  return changed / (a.width * a.height);
}

const summarise = (requests) => {
  const counts = {};
  for (const r of requests) {
    const key = r.endpoint === 'forecast' ? `forecast ${CURRENT[r.id]?.name ?? r.id}` : r.endpoint;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  const bad = requests.filter((r) => !r.https || r.units !== 'metric' || !r.appid).length;
  return Object.entries(counts).map(([k, n]) => `${k} ×${n}`).join(', ') + (bad ? ` (${bad} malformed)` : '');
};

// ---------------------------------------------------------------------------------------------

const rows = [];
const details = [];
let mismatches = 0;
try {
  for (const scenario of SCENARIOS) {
    for (const size of scenario.sizes) {
      const legacy = await run('legacy', scenario, size);
      const fresh = await run('new', scenario, size);
      const changed = diff(legacy.file, fresh.file, path.join(OUT, `${scenario.name}-${size.split('x')[0]}-diff.png`));
      const fields = Object.keys(legacy.snapshot).filter(
        (key) =>
          !DELIBERATE_DIVERGENCE.has(key) &&
          JSON.stringify(legacy.snapshot[key]) !== JSON.stringify(fresh.snapshot[key]),
      );
      mismatches += fields.length;
      const label = `${scenario.name} @ ${size}`;
      rows.push(`| ${label} | ${(changed * 100).toFixed(2)}% | ${fields.join(', ') || '—'} | ${summarise(legacy.requests) || '—'} | ${summarise(fresh.requests) || '—'} | ${legacy.errors.length} / ${fresh.errors.length} |`);
      console.log(`${label}: ${(changed * 100).toFixed(2)}% pixels differ, ${fields.length ? `content differs in ${fields.join(', ')}` : 'same content'}`);
      details.push(`### ${label}\n`);
      for (const key of fields) {
        details.push(`- \`${key}\`\n  - legacy: \`${JSON.stringify(legacy.snapshot[key])}\`\n  - new: \`${JSON.stringify(fresh.snapshot[key])}\``);
      }
      for (const [key, why] of REPORTED_DIVERGENCE) {
        if (legacy.snapshot[key] === undefined && fresh.snapshot[key] === undefined) continue;
        if (JSON.stringify(legacy.snapshot[key]) === JSON.stringify(fresh.snapshot[key])) continue;
        details.push(
          `- \`${key}\` (expected: ${why})\n  - legacy: \`${JSON.stringify(legacy.snapshot[key])}\`\n  - new: \`${JSON.stringify(fresh.snapshot[key])}\``,
        );
      }
      for (const [app, result] of [['legacy', legacy], ['new', fresh]]) {
        for (const error of result.errors) details.push(`- ${app} console: ${error.split('\n')[0]}`);
      }
      if (scenario.name === 'ready' && size === '1440x900') {
        details.push('', '```json', JSON.stringify(fresh.snapshot, null, 2), '```');
      }
      details.push('');
    }
  }
} finally {
  // Chrome keeps writing its profile while it shuts down, so wait before deleting it.
  const exited = new Promise((resolve) => chrome.once('exit', resolve));
  chrome.kill();
  await Promise.race([exited, sleep(5000)]);
  for (const server of servers) server.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

const report = [
  '# Parity check',
  '',
  `Legacy: ${APPS.legacy}  `,
  `New: ${APPS.new}  `,
  `Clock frozen at ${new Date(NOW).toISOString()}, Europe/Amsterdam unless stated, en-US.`,
  '',
  '| Scenario | Pixels differ | Content differs in | Legacy requests | New requests | Console errors (legacy / new) |',
  '|---|---|---|---|---|---|',
  ...rows,
  '',
  '## Details',
  '',
  ...details,
].join('\n');
writeFileSync(path.join(OUT, 'report.md'), report);
console.log(`\nReport: ${path.join(OUT, 'report.md')}`);
process.exit(mismatches ? 1 : 0);
