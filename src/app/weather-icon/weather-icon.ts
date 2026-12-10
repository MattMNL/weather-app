import { Component, computed, input } from '@angular/core';
import { weatherIconClass } from '../weather/weather-icons';

/**
 * A weather condition glyph from the icon font. The host element is the icon itself, so parent
 * components can size and position it, and screen readers announce the description.
 */
@Component({
  selector: 'wa-weather-icon',
  template: '',
  host: {
    class: 'Weather-icon icon',
    '[class]': 'iconClass()',
    '[attr.role]': 'description() ? "img" : null',
    '[attr.aria-label]': 'description() || null',
    '[attr.aria-hidden]': 'description() ? null : "true"',
  },
})
export class WeatherIcon {
  /** OWM icon code, such as `04d`. */
  readonly code = input<string>();
  /** OWM condition description, such as `broken clouds`. */
  readonly description = input<string>();

  protected readonly iconClass = computed(() => weatherIconClass(this.code()) ?? '');
}
