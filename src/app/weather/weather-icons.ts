// OpenWeatherMap icon codes mapped to the IcoMoon/Meteocons font (`icon-<name>` classes).
const ICONS = new Map<string, string>([
  ['01d', 'sun'],
  ['01n', 'moon'],
  ['02d', 'cloudy'],
  ['02n', 'cloud'],
  ['03d', 'cloud2'],
  ['03n', 'cloud2'],
  ['04d', 'cloudy2'],
  ['04n', 'cloudy2'],
  ['09d', 'rainy2'],
  ['09n', 'rainy2'],
  ['10d', 'rainy'],
  ['10n', 'rainy'],
  ['11d', 'lightning2'],
  ['11n', 'lightning2'],
  ['13d', 'snowy3'],
  ['13n', 'snowy3'],
  ['50d', 'weather'],
  ['50n', 'weather2'],
]);

/** The icon font class for an OWM icon code, or null when the code is unknown. */
export function weatherIconClass(code: string | undefined): string | null {
  const name = code === undefined ? undefined : ICONS.get(code);
  return name ? `icon-${name}` : null;
}
