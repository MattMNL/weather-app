(function() {
  'use strict';

  angular.module('bbWeatherApp')
    .filter('windSpeed', windSpeed);

  windSpeed.$inject = [];

  function windSpeed() {
    // Convert wind speed from m/s (what the API returns for metric units) to km/h
    return function(speed) {
      if (!angular.isNumber(speed)) {
        return speed;
      }

      return speed * 3.6;
    };
  }
})();
