/**
 * OpenWeatherMap API settings. The key is committed on purpose: a browser app ships its key in
 * the bundle anyway. Never commit a new one.
 */
export const OWM_CONFIG = {
  apiUrl: 'https://api.openweathermap.org/data/2.5',
  apiKey: '3d8b309701a13f65b660fa2c64cdc517',
  units: 'metric',
} as const;
