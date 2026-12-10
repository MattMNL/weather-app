import { httpResource, HttpResourceRef } from '@angular/common/http';
import { inject, Injector, Service } from '@angular/core';
import { OWM_CONFIG } from './owm-config';
import { CurrentWeather, Forecast } from './weather-models';

/**
 * All OpenWeatherMap access. Each call returns a resource that starts loading straight away.
 * There's deliberately no `/group` call: free keys get a 401 there.
 */
@Service()
export class WeatherApi {
  // Resources can be created outside an injection context (e.g. when a city is first selected),
  // so they're tied to this service's injector.
  private readonly injector = inject(Injector);

  currentWeather(cityId: number): HttpResourceRef<CurrentWeather | undefined> {
    return this.resource<CurrentWeather>('weather', cityId);
  }

  forecast(cityId: number): HttpResourceRef<Forecast | undefined> {
    return this.resource<Forecast>('forecast', cityId);
  }

  private resource<T>(endpoint: 'weather' | 'forecast', cityId: number) {
    return httpResource<T>(
      () => ({
        url: `${OWM_CONFIG.apiUrl}/${endpoint}`,
        params: { id: cityId, units: OWM_CONFIG.units, appid: OWM_CONFIG.apiKey },
      }),
      { injector: this.injector },
    );
  }
}
