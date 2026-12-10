(function() {
  'use strict';

  angular.module('bbWeatherApp')
    .factory('WeatherFactory', WeatherFactory);

  WeatherFactory.$inject = ['$resource'];

  function WeatherFactory($resource) {
    // Setup base Resource URLs for Open Weather API
    var api = 'https://api.openweathermap.org/data/2.5/';
    var Weather = $resource(api + 'weather');
    var WeatherForecast = $resource(api + 'forecast');

    // Define our base options for API calls
    var baseParams = {
      units: 'metric',
      appid: '3d8b309701a13f65b660fa2c64cdc517'
    };

    // Function that builds fresh params per request, so calls never share or mutate state
    function paramsFor(id) {
      return angular.extend({ id: id }, baseParams);
    }

    // Function that queries the API to get current weather based on location
    function getWeather(location) {
      return Weather.get(paramsFor(location.id));
    }

    // Function that queries the API to get the weather forecast based on location
    function getForecast(location) {
      return WeatherForecast.get(paramsFor(location.id));
    }

    // Return available functions for this factory
    return {
      getWeather: getWeather,
      getForecast: getForecast
    };
  }
})();
