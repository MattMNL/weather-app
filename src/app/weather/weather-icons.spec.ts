import { weatherIconClass } from './weather-icons';

describe('weatherIconClass', () => {
  it.each([
    ['01d', 'icon-sun'],
    ['01n', 'icon-moon'],
    ['02d', 'icon-cloudy'],
    ['02n', 'icon-cloud'],
    ['03d', 'icon-cloud2'],
    ['03n', 'icon-cloud2'],
    ['04d', 'icon-cloudy2'],
    ['04n', 'icon-cloudy2'],
    ['09d', 'icon-rainy2'],
    ['09n', 'icon-rainy2'],
    ['10d', 'icon-rainy'],
    ['10n', 'icon-rainy'],
    ['11d', 'icon-lightning2'],
    ['11n', 'icon-lightning2'],
    ['13d', 'icon-snowy3'],
    ['13n', 'icon-snowy3'],
    ['50d', 'icon-weather'],
    ['50n', 'icon-weather2'],
  ])('maps %s to %s', (code, iconClass) => {
    expect(weatherIconClass(code)).toBe(iconClass);
  });

  it('returns null for unknown or missing codes', () => {
    for (const code of ['99d', '', 'constructor', undefined]) {
      expect(weatherIconClass(code)).toBeNull();
    }
  });
});
