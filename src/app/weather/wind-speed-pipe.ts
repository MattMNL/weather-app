import { Pipe, PipeTransform } from '@angular/core';

/** Converts a wind speed in m/s (what OWM returns for `units=metric`) to whole km/h. */
@Pipe({
  name: 'windSpeed',
})
export class WindSpeedPipe implements PipeTransform {
  transform(metersPerSecond: number | null | undefined): number | null {
    return metersPerSecond == null ? null : Math.round(metersPerSecond * 3.6);
  }
}
