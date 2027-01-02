import { httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Injector, Service } from '@angular/core';
import { Place } from './cities';
import { OWM_CONFIG } from './owm-config';
import { UNSPLASH_API_URL, UNSPLASH_KEY } from './unsplash-config';
import { CurrentWeather, Forecast, GeoLocation, UnsplashPhotoSearch } from './weather-models';

/**
 * All OpenWeatherMap access. Each call returns a resource that starts loading straight away.
 * There's deliberately no `/group` call: free keys get a 401 there.
 */
@Service()
export class WeatherApi {
  // Resources can be created outside an injection context (e.g. when a city is first selected),
  // so they're tied to this service's injector.
  private readonly injector = inject(Injector);
  private readonly unsplashKey = inject(UNSPLASH_KEY);

  currentWeather(place: Place): HttpResourceRef<CurrentWeather | undefined> {
    return this.resource<CurrentWeather>('weather', place);
  }

  forecast(place: Place): HttpResourceRef<Forecast | undefined> {
    return this.resource<Forecast>('forecast', place);
  }

  /** Location names for the search bar. Preset cities aren't included: they're never searched. */
  searchLocations(query: string): HttpResourceRef<GeoLocation[] | undefined> {
    return httpResource<GeoLocation[]>(
      () => ({
        url: `${OWM_CONFIG.geoApiUrl}/direct`,
        params: { q: query, limit: 5, appid: OWM_CONFIG.apiKey },
      }),
      { injector: this.injector },
    );
  }

  /**
   * A landscape photo of `query` from Unsplash, for the background of searched places. Undefined
   * when the build has no access key; the app then falls back to the dark background.
   */
  photo(query: string): HttpResourceRef<UnsplashPhotoSearch | undefined> | undefined {
    const accessKey = this.unsplashKey;
    if (!accessKey) return undefined;
    return httpResource<UnsplashPhotoSearch>(
      () => ({
        url: `${UNSPLASH_API_URL}/search/photos`,
        params: { query, per_page: 1, orientation: 'landscape' },
        headers: { Authorization: `Client-ID ${accessKey}`, 'Accept-Version': 'v1' },
      }),
      { injector: this.injector },
    );
  }

  private resource<T>(endpoint: 'weather' | 'forecast', place: Place) {
    return httpResource<T>(
      () => ({
        url: `${OWM_CONFIG.apiUrl}/${endpoint}`,
        params: { ...locationParams(place), units: OWM_CONFIG.units, appid: OWM_CONFIG.apiKey },
      }),
      { injector: this.injector },
    );
  }
}

/** Places with a city id are looked up by it; searched places only have coordinates. */
function locationParams(place: Place): Record<string, string | number> {
  return place.id !== undefined
    ? { id: place.id }
    : { lat: place.lat as number, lon: place.lon as number };
}
