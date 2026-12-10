(function() {
  'use strict';

  angular.module('bbWeatherApp')
    .filter('formatDate', formatDate);

  formatDate.$inject = [];

  function formatDate() {
    // Format supplied date to proper JS Date
    return function(date) {
      // Replace whitespace with 'T' as required, and append 'Z' since the API's
      // timestamps are UTC (without it, browsers parse them as local time)
      date = date.replace(' ', 'T') + 'Z';

      // Return a new JS Date
      return new Date(date);
    };
  }
})();
