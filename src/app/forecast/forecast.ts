import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { WeatherIcon } from '../weather-icon/weather-icon';
import { cityTime, ForecastEntry, forecastTime } from '../weather/weather-models';
import { WeatherStore } from '../weather/weather-store';

/**
 * The selected city's next 3-hourly forecasts. While they load, a full-width placeholder shows;
 * once they're in, the box shrinks to fit and the entries fade in. If they fail, the empty box
 * shrinks to nothing, as in the legacy app. The hours are the selected city's own, like the clock.
 */
@Component({
  selector: 'wa-forecast',
  imports: [DatePipe, DecimalPipe, WeatherIcon],
  styleUrl: './forecast.scss',
  templateUrl: './forecast.html',
})
export class Forecast {
  protected readonly store = inject(WeatherStore);
  /** The entry's real time, for the `datetime` attribute. */
  protected readonly time = forecastTime;
  /** The same moment in the selected city's time zone, shifted onto UTC to be formatted as UTC. */
  protected readonly hour = (entry: ForecastEntry) =>
    cityTime(forecastTime(entry), this.store.utcOffsetSeconds());
}
