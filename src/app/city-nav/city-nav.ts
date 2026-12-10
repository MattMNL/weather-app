import { DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { WeatherIcon } from '../weather-icon/weather-icon';
import { WeatherStore } from '../weather/weather-store';
import { WindSpeedPipe } from '../weather/wind-speed-pipe';

/** Every city with its current weather. Clicking one selects it. */
@Component({
  selector: 'wa-city-nav',
  imports: [DecimalPipe, WeatherIcon, WindSpeedPipe],
  styleUrl: './city-nav.scss',
  templateUrl: './city-nav.html',
})
export class CityNav {
  protected readonly store = inject(WeatherStore);
}
