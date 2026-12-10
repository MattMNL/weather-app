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

/** When a forecast entry applies. `dt` is UTC, so this never depends on how `dt_txt` is parsed. */
export function forecastTime(entry: ForecastEntry): Date {
  return new Date(entry.dt * 1000);
}
