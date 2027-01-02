import { Component, computed, inject } from '@angular/core';
import { CityNav } from './city-nav/city-nav';
import { CurrentWeather } from './current-weather/current-weather';
import { Forecast } from './forecast/forecast';
import { Header } from './header/header';
import { WeatherStore } from './weather/weather-store';

/** Shows the splash (or why loading failed) until every city's weather is in, then the app. */
@Component({
  selector: 'wa-root',
  imports: [CityNav, CurrentWeather, Forecast, Header],
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly store = inject(WeatherStore);

  /**
   * The searched place's Unsplash photo, inline over the bundled country photo of the
   * `selected-<country>` class. Null when no photo applies, so the class (or the dark background)
   * shows instead.
   */
  protected readonly backgroundStyle = computed(() => {
    const url = this.store.backgroundUrl();
    return url ? `url(${url})` : null;
  });
}
