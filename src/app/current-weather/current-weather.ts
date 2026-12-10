import { DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { WeatherIcon } from '../weather-icon/weather-icon';
import { WeatherStore } from '../weather/weather-store';
import { WindSpeedPipe } from '../weather/wind-speed-pipe';

/** The selected city's current condition, temperature and wind. */
@Component({
  selector: 'wa-current-weather',
  imports: [DecimalPipe, WeatherIcon, WindSpeedPipe],
  styleUrl: './current-weather.scss',
  templateUrl: './current-weather.html',
})
export class CurrentWeather {
  protected readonly store = inject(WeatherStore);
}
