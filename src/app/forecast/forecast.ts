import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { WeatherIcon } from '../weather-icon/weather-icon';
import { forecastTime } from '../weather/weather-models';
import { WeatherStore } from '../weather/weather-store';

/**
 * The selected city's next 3-hourly forecasts. While they load, a full-width placeholder shows;
 * once they're in, the box shrinks to fit and the entries fade in. If they fail, the empty box
 * shrinks to nothing, as in the legacy app.
 */
@Component({
  selector: 'wa-forecast',
  imports: [DatePipe, DecimalPipe, WeatherIcon],
  styleUrl: './forecast.scss',
  templateUrl: './forecast.html',
})
export class Forecast {
  protected readonly store = inject(WeatherStore);
  protected readonly time = forecastTime;
}
