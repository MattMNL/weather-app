import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Place } from './cities';
import { OWM_CONFIG } from './owm-config';
import { UNSPLASH_API_URL, UNSPLASH_KEY } from './unsplash-config';
import { WeatherApi } from './weather-api';
import { CurrentWeather, Forecast, GeoLocation } from './weather-models';
import { unsplashPhotoFor } from './weather-fixtures';

/** A preset city as a place: preset cities are looked up by their OWM id. */
const amsterdam: Place = { id: 2759794, name: 'Amsterdam', countryCode: 'nl' };
/** A searched place: the geocoding endpoint gives coordinates, not a city id. */
const copenhagen: Place = { name: 'Copenhagen', countryCode: 'dk', lat: 55.6761, lon: 12.5683 };

describe('WeatherApi', () => {
  let api: WeatherApi;
  let http: HttpTestingController;
  const settle = () => TestBed.inject(ApplicationRef).whenStable();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: UNSPLASH_KEY, useValue: 'test-key' },
      ],
    });
    api = TestBed.inject(WeatherApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests current weather over https with metric units and the key', async () => {
    const weather = api.currentWeather(amsterdam);
    TestBed.tick();

    const req = http.expectOne((r) => r.url === 'https://api.openweathermap.org/data/2.5/weather');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('id')).toBe('2759794');
    expect(req.request.params.get('lat')).toBeNull();
    expect(req.request.params.get('units')).toBe('metric');
    expect(req.request.params.get('appid')).toBe(OWM_CONFIG.apiKey);

    const body: CurrentWeather = {
      id: 2759794,
      name: 'Amsterdam',
      main: { temp: 11.2 },
      weather: [{ icon: '04d', description: 'broken clouds' }],
      wind: { speed: 10.3 },
      timezone: 3600,
    };
    req.flush(body);
    await settle();
    expect(weather.value()).toEqual(body);
  });

  it('requests a forecast', async () => {
    const forecast = api.forecast({ id: 6455259, name: 'Paris', countryCode: 'fr' });
    TestBed.tick();

    const req = http.expectOne((r) => r.url === `${OWM_CONFIG.apiUrl}/forecast`);
    expect(req.request.params.get('id')).toBe('6455259');
    expect(req.request.params.get('units')).toBe('metric');

    const body: Forecast = { list: [] };
    req.flush(body);
    await settle();
    expect(forecast.value()).toEqual(body);
  });

  it('requests weather and forecast by coordinates for places without a city id', async () => {
    const weather = api.currentWeather(copenhagen);
    const forecast = api.forecast(copenhagen);
    TestBed.tick();

    const weatherReq = http.expectOne((r) => r.url === `${OWM_CONFIG.apiUrl}/weather`);
    const forecastReq = http.expectOne((r) => r.url === `${OWM_CONFIG.apiUrl}/forecast`);
    for (const req of [weatherReq, forecastReq]) {
      expect(req.request.params.get('id')).toBeNull();
      expect(req.request.params.get('lat')).toBe('55.6761');
      expect(req.request.params.get('lon')).toBe('12.5683');
      expect(req.request.params.get('units')).toBe('metric');
      expect(req.request.params.get('appid')).toBe(OWM_CONFIG.apiKey);
    }

    weatherReq.flush({
      id: 2618425,
      name: 'Copenhagen',
      main: { temp: 3 },
      weather: [{ icon: '01d', description: 'clear sky' }],
      wind: { speed: 1 },
      timezone: 3600,
    });
    forecastReq.flush({ list: [] });
    await settle();
    expect(weather.value()?.name).toBe('Copenhagen');
    expect(forecast.value()).toEqual({ list: [] });
  });

  it('requests search results from the geocoding endpoint, capped at five', async () => {
    const results = api.searchLocations('Copen');
    TestBed.tick();

    const req = http.expectOne((r) => r.url === `${OWM_CONFIG.geoApiUrl}/direct`);
    expect(req.request.params.get('q')).toBe('Copen');
    expect(req.request.params.get('limit')).toBe('5');
    expect(req.request.params.get('appid')).toBe(OWM_CONFIG.apiKey);
    // The geocoding endpoint takes no units: it returns places, not weather.
    expect(req.request.params.get('units')).toBeNull();

    const body: GeoLocation[] = [{ name: 'Copenhagen', country: 'DK', lat: 55.6761, lon: 12.5683 }];
    req.flush(body);
    await settle();
    expect(results.value()).toEqual(body);
  });

  it('requests a landscape photo of a searched place from Unsplash', async () => {
    const photo = api.photo('Copenhagen');
    TestBed.tick();

    const req = http.expectOne((r) => r.url === `${UNSPLASH_API_URL}/search/photos`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('query')).toBe('Copenhagen');
    expect(req.request.params.get('per_page')).toBe('1');
    expect(req.request.params.get('orientation')).toBe('landscape');
    expect(req.request.headers.get('Authorization')).toBe('Client-ID test-key');
    // Unsplash isn't OpenWeatherMap: no units, no appid.
    expect(req.request.params.get('units')).toBeNull();
    expect(req.request.params.get('appid')).toBeNull();

    const body = unsplashPhotoFor();
    req.flush(body);
    await settle();
    expect(photo?.value()).toEqual(body);
  });

  it('gives every request its own params', () => {
    api.currentWeather({ id: 1, name: 'A', countryCode: 'aa' });
    api.forecast({ id: 2, name: 'B', countryCode: 'bb' });
    api.currentWeather({ id: 3, name: 'C', countryCode: 'cc' });
    TestBed.tick();

    const ids = http.match(() => true).map((req) => req.request.params.get('id'));
    expect(ids).toEqual(['1', '2', '3']);
  });
});
