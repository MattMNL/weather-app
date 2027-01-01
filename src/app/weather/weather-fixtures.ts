// Sample OpenWeatherMap responses for tests.
import { City } from './cities';
import { CurrentWeather, Forecast } from './weather-models';

export function currentWeatherFor(
  city: City,
  { temp = 12, windSpeed = 5, icon = '04d', description = 'broken clouds', timezone = 3600 } = {},
): CurrentWeather {
  return {
    id: city.id,
    name: city.name,
    main: { temp },
    weather: [{ icon, description }],
    wind: { speed: windSpeed },
    timezone,
  };
}

/** `entries` 3-hourly entries starting 2026-12-10 15:00 UTC. */
export function forecastOf(entries: number): Forecast {
  return {
    list: Array.from({ length: entries }, (_, i) => ({
      dt: 1796914800 + i * 3 * 3600,
      main: { temp: 10 + i },
      weather: [{ icon: '01d', description: 'clear sky' }],
    })),
  };
}
