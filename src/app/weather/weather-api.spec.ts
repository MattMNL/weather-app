import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OWM_CONFIG } from './owm-config';
import { WeatherApi } from './weather-api';
import { CurrentWeather, Forecast } from './weather-models';

describe('WeatherApi', () => {
  let api: WeatherApi;
  let http: HttpTestingController;
  const settle = () => TestBed.inject(ApplicationRef).whenStable();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(WeatherApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests current weather over https with metric units and the key', async () => {
    const weather = api.currentWeather(2759794);
    TestBed.tick();

    const req = http.expectOne((r) => r.url === 'https://api.openweathermap.org/data/2.5/weather');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('id')).toBe('2759794');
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
    const forecast = api.forecast(6455259);
    TestBed.tick();

    const req = http.expectOne((r) => r.url === `${OWM_CONFIG.apiUrl}/forecast`);
    expect(req.request.params.get('id')).toBe('6455259');
    expect(req.request.params.get('units')).toBe('metric');

    const body: Forecast = { list: [] };
    req.flush(body);
    await settle();
    expect(forecast.value()).toEqual(body);
  });

  it('gives every request its own params', () => {
    api.currentWeather(1);
    api.forecast(2);
    api.currentWeather(3);
    TestBed.tick();

    const ids = http.match(() => true).map((req) => req.request.params.get('id'));
    expect(ids).toEqual(['1', '2', '3']);
  });
});
