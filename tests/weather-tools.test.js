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
const hourly = { time: [31 * 3600, 32 * 3600, 33 * 3600], temperature_2m: [10, 10, 10],
  wind_speed_10m: [30, 5, 5], wind_gusts_10m: [40, 10, 10], weather_code: [0, 95, 0] };
assert.equal(w.nearestPoolHour({ time: 31 * 3600, temperature_2m: 10, wind_speed_10m: 30, wind_gusts_10m: 40 }, hourly, 0).index, 2);
assert.equal(w.currentIndex(hourly.time, 32 * 3600 + 1), 1);
const stamp = s => Date.parse(s) / 1000;
const status = (s, code = 0, zone = 'UTC') => w.poolStatusAt({
  temperature_2m: 10, wind_speed_10m: 5, wind_gusts_10m: 10, weather_code: code,
}, stamp(s), zone).status;
for (const [time, expected] of [
  ['2026-12-30T06:59:00Z', 'closed'], ['2026-12-30T07:00:00Z', 'comfortable'],
  ['2026-12-30T22:00:00Z', 'closed'], ['2026-12-31T11:59:00Z', 'comfortable'],
  ['2026-12-31T12:00:00Z', 'closed'], ['2027-01-01T13:59:00Z', 'closed'],
  ['2027-01-01T14:00:00Z', 'comfortable'], ['2027-01-01T22:00:00Z', 'closed'],
  ['2027-01-02T07:00:00Z', 'comfortable'],
]) assert.equal(status(time), expected);
assert.equal(status('2026-12-30T10:00:00Z', 95), 'dangerous');
assert.equal(status('2026-12-31T11:00:00Z', 0, 'Europe/Berlin'), 'closed');
const holidayTimes = ['2026-12-31T12:00:00Z', '2027-01-01T13:00:00Z', '2027-01-01T14:00:00Z'].map(stamp);
assert.equal(w.nearestPoolHour({ time: holidayTimes[0], temperature_2m: 10, wind_speed_10m: 5, wind_gusts_10m: 10 },
  { time: holidayTimes, temperature_2m: [10, 10, 10], wind_speed_10m: [5, 5, 5],
    wind_gusts_10m: [10, 10, 10], weather_code: [0, 0, 0] }, 0).index, 2);
assert.equal(w.localStamp(0, 'UTC'), '1970-01-01T00:00');
assert.equal(w.hourlyRecord(hourly, 1, 'UTC').time, '1970-01-02T08:00');
assert.equal(w.estimatedSnowDepth({ time: 3600, snow_depth: 0 }, {
  time: [0, 3600], snowfall: [1, 0], temperature_2m: [-2, -1],
}), .01);
assert.ok(w.windVector(90, 10).x < -9.9);
console.log('Weather tools passed: pool limits, storms, timeline, snow and wind.');
