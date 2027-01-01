# weather-app

Current weather and a 3-hourly forecast for London, Amsterdam, Paris, Berlin, Stockholm, Vienna, Seville and Rome, from [OpenWeatherMap](https://openweathermap.org/).

Live: https://mattmnl.github.io/weather-app/

Built in 2017 with AngularJS 1.6, and rebuilt in Angular 22 with the same look and behaviour. The AngularJS version lives on the `legacy-fixes` branch.

## Development

Needs Node 24.15+ or 26.

```sh
npm install
npm start        # dev server on http://localhost:4200
npm test         # unit tests (Vitest)
npm run lint     # ESLint
npm run format   # Prettier
npm run build    # production build in dist/weather-app/browser
```

The OpenWeatherMap key in `src/app/weather/owm-config.ts` is committed on purpose. To use your own, pass it at build time: `npm run build -- --define "OWM_API_KEY='<key>'"` (works with `npm start` too).

Every pull request and push to `develop` is checked (formatting, lint, tests, build) by `.github/workflows/ci.yml`. Pushes to `develop` are also deployed to GitHub Pages, using the `OWM_API_KEY` repository secret if one is set.

## Credits

Weather icons: [Meteocons](https://www.alessioatzeni.com/meteocons/) through [IcoMoon](https://icomoon.io/). Photos: [Unsplash](https://unsplash.com/), except, from Wikimedia Commons: [Vienna](https://commons.wikimedia.org/wiki/File:Wien_Innenstadt_vom_Ringturm.jpg) by Herbert Ortner ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0)), [Seville](https://commons.wikimedia.org/wiki/File:Seville_(18370564119).jpg) by Luca Nebuloni ([CC BY 2.0](https://creativecommons.org/licenses/by/2.0)) and [Rome](https://commons.wikimedia.org/wiki/File:Skyline_of_Rome_from_Castel_Sant%27Angelo_(31677857207).jpg) by Sonse ([CC BY 2.0](https://creativecommons.org/licenses/by/2.0)), [New York](https://commons.wikimedia.org/wiki/File:View_of_Empire_State_Building_from_Rockefeller_Center_New_York_City_dllu_(cropped).jpg) by Dllu ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)), resized and cropped.
