import { formatDate } from '@angular/common';
import { cityTime, ForecastEntry, forecastTime } from './weather-models';

describe('forecastTime', () => {
  // OWM sends dt 1796914800 with dt_txt "2026-12-10 15:00:00", both UTC.
  const entry: ForecastEntry = { dt: 1796914800, main: { temp: 12 }, weather: [] };

  it('treats dt as UTC', () => {
    expect(forecastTime(entry).toISOString()).toBe('2026-12-10T15:00:00.000Z');
  });
});

describe('cityTime', () => {
  const entry: ForecastEntry = { dt: 1796914800, main: { temp: 12 }, weather: [] };
  const hour = (utcOffsetSeconds: number, format = 'h a') =>
    formatDate(cityTime(forecastTime(entry), utcOffsetSeconds), format, 'en-US', 'UTC');

  it('moves a moment onto UTC so formatting it as UTC prints the city time', () => {
    expect(hour(0)).toBe('3 PM'); // London in December
    expect(hour(3600)).toBe('4 PM'); // the rest of Europe
    expect(hour(-5 * 3600)).toBe('10 AM'); // New York
    expect(hour(-5 * 3600 + 1800, 'h:mm a')).toBe('10:30 AM'); // a half-hour offset
  });

  it('leaves the moment it was given alone', () => {
    const at = forecastTime(entry);
    cityTime(at, 3600);
    expect(at.toISOString()).toBe('2026-12-10T15:00:00.000Z');
  });
});
