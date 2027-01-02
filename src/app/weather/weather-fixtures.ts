// Sample OpenWeatherMap responses for tests.
import { City } from './cities';
import { CurrentWeather, Forecast, GeoLocation } from './weather-models';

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

/** A search result as OWM's geocoding endpoint returns it: Copenhagen by default. */
export function geoLocationFor({
  name = 'Copenhagen',
  country = 'DK',
  lat = 55.6761,
  lon = 12.5683,
  state,
}: Partial<GeoLocation> = {}): GeoLocation {
  return { name, country, lat, lon, ...(state === undefined ? {} : { state }) };
}
