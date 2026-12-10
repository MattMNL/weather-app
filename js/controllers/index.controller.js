(function() {
  'use strict';

  angular.module('bbWeatherApp')
    .controller('IndexController', IndexController);

  IndexController.$inject = ['$q', 'LocationService', 'WeatherFactory'];

  function IndexController($q, LocationService, WeatherFactory) {
    var vm = this;

    // Get list of available locations from service
    vm.locations = LocationService.getLocations();

    // Get the currently selected location
    vm.selectedLocation = LocationService.getSelectedLocation();

    // Functions on our view model
    vm.loadWeatherDataForLocations = loadWeatherDataForLocations;

    // Function that loads initial weather data for all locations. It makes one call per
    // location, since the API's group endpoint isn't available to free API keys.
    function loadWeatherDataForLocations() {
      var requests = vm.locations.map(function(location) {
        return WeatherFactory.getWeather(location).$promise
          .then(function(weather) {
            location.weather = weather;
          });
      });

      return $q.all(requests)
        .then(function() {
          // Indicate the app has finished loading
          vm.appHasLoaded = true;
        })
        .catch(function(res) {
          // Show why loading failed on the splash screen
          vm.loadError = describeLoadError(res);
        });
    }

    // Function that turns a failed API response into a readable reason
    function describeLoadError(res) {
      if (!res || res.status <= 0) {
        return 'OpenWeatherMap could not be reached. Check your internet connection.';
      }

      var message = res.data && res.data.message;
      return 'OpenWeatherMap returned ' + res.status + (message ? ': ' + message : '.');
    }

    // Register callback for selected location update
    LocationService.registerLocationUpdate(function(location) {
      vm.selectedLocation = location;
    });

    loadWeatherDataForLocations();
  }
})();
