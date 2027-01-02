// The parts of OpenWeatherMap's 2.5 responses that the app uses. With `units=metric`,
// temperatures are °C and wind speeds are m/s.

export interface WeatherCondition {
  /** Icon code such as `04d`. */
  icon: string;
  description: string;
}

/** `GET /weather` */
export interface CurrentWeather {
  id: number;
  name: string;
  main: { temp: number };
  weather: WeatherCondition[];
  wind: { speed: number };
  /** The city's offset from UTC in seconds, day saving time included. The clock reads it. */
  timezone: number;
}

export interface ForecastEntry {
  /** Unix time in seconds (UTC). */
  dt: number;
  main: { temp: number };
  weather: WeatherCondition[];
}

/** `GET /forecast`: 3-hourly entries, oldest first. */
export interface Forecast {
  list: ForecastEntry[];
}

/**
 * `GET https://api.unsplash.com/search/photos` (not OpenWeatherMap): the app only reads the
 * first photo's `urls.regular`, a 1080px-wide version that fits the background, and the
 * photographer for the credit line Unsplash's terms require.
 */
export interface UnsplashPhotoSearch {
  results: {
    urls: { regular: string };
    user: { name: string; links: { html: string } };
  }[];
}

/** `GET /geo/1.0/direct`: one entry per matching location, for the search bar. */
export interface GeoLocation {
  name: string;
  /** State or region, when OWM has one. */
  state?: string;
  /** Uppercase ISO 3166-1 alpha-2 country code. */
  country: string;
  lat: number;
  lon: number;
}

/** When a forecast entry applies. `dt` is UTC, so this never depends on how `dt_txt` is parsed. */
export function forecastTime(entry: ForecastEntry): Date {
  return new Date(entry.dt * 1000);
}

/**
 * The same moment rewritten as if it were UTC, so formatting it with the `UTC` time zone prints
 * `utcOffsetSeconds` worth of city time. Both the clock and the forecast labels go through this,
 * since `DatePipe` only takes offsets (`'+0100'`, `'UTC'`), not names like `'Europe/Rome'`.
 */
export function cityTime(date: Date, utcOffsetSeconds: number): Date {
  return new Date(date.getTime() + utcOffsetSeconds * 1000);
}
