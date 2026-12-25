const assert = require('node:assert/strict');
const w = require('../weather-tools');

for (const [temperature, wind, gust] of [[-33, 5, 10], [-15, 5, 10], [-14, 10, 15],
  [-5, 10, 15], [-4, 15, 25], [5, 15, 25], [6, 20, 30], [43, 20, 30]]) {
  assert.equal(w.poolComfort(temperature, wind, gust).status, 'comfortable');
  assert.equal(w.poolComfort(temperature, wind + .1, gust).status, 'uncomfortable');
  assert.equal(w.poolComfort(temperature, wind, gust + .1).status, 'uncomfortable');
}
assert.equal(w.poolComfort(44, 0, 0).status, 'unknown');
assert.equal(w.poolComfort(0, 0, null).status, 'unknown');
const hourly = { time: [0, 3600, 7200], temperature_2m: [10, 10, 10],
  wind_speed_10m: [30, 5, 5], wind_gusts_10m: [40, 10, 10], weather_code: [0, 95, 0] };
assert.equal(w.nearestPoolHour({ temperature_2m: 10, wind_speed_10m: 30, wind_gusts_10m: 40 }, hourly, 0).index, 2);
assert.equal(w.currentIndex(hourly.time, 4000), 1);
assert.equal(w.localStamp(0, 'UTC'), '1970-01-01T00:00');
assert.equal(w.hourlyRecord(hourly, 1, 'UTC').time, '1970-01-01T01:00');
assert.equal(w.estimatedSnowDepth({ time: 3600, snow_depth: 0 }, {
  time: [0, 3600], snowfall: [1, 0], temperature_2m: [-2, -1],
}), .01);
assert.ok(w.windVector(90, 10).x < -9.9);
console.log('Weather tools passed: pool limits, storms, timeline, snow and wind.');
