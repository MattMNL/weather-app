import { formatDate } from '@angular/common';
import { forecastTime, ForecastEntry } from './weather-models';

describe('forecastTime', () => {
  // OWM sends dt 1796914800 with dt_txt "2026-12-10 15:00:00", both UTC.
  const entry: ForecastEntry = { dt: 1796914800, main: { temp: 12 }, weather: [] };

  it('treats dt as UTC', () => {
    expect(forecastTime(entry).toISOString()).toBe('2026-12-10T15:00:00.000Z');
  });

  it("shows the hour in the viewer's time zone", () => {
    expect(formatDate(forecastTime(entry), 'h a', 'en-US', 'UTC')).toBe('3 PM');
    expect(formatDate(forecastTime(entry), 'h a', 'en-US', '+0100')).toBe('4 PM');
  });
});
