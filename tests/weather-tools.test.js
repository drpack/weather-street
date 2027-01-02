const assert = require('node:assert/strict');
const w = require('../weather-tools');
for (const [key, name, explanation] of [
  ['pm2_5', 'PM₂.₅', 'лёгкие'], ['pm10', 'PM₁₀', 'пыли'],
  ['nitrogen_dioxide', 'NO₂', 'сгорании'], ['ozone', 'O₃', 'солнечном свету'],
  ['sulphur_dioxide', 'SO₂', 'топлива'],
]) {
  const text = w.airExplanation({ ['european_aqi_' + key]: 45, [key]: 12.5 });
  assert(text.includes(name) && text.includes(explanation) && text.includes('12,5'));
  if (key !== 'ozone') assert(!text.includes('Озон'));
}
assert(w.airExplanation({ european_aqi_pm2_5: 30, european_aqi_ozone: 30 }).includes('Главные показатели'));
assert(w.airExplanation(null).includes('недоступны'));

for (const [temperature, wind, gust] of [[-33, 5, 10], [-15, 5, 10], [-14, 10, 15],
  [-5, 10, 15], [-4, 15, 25], [5, 15, 25], [6, 20, 30], [43, 20, 30]]) {
  assert.equal(w.poolComfort(temperature, wind, gust).status, 'comfortable');
  assert.equal(w.poolComfort(temperature, wind + .49, gust + .49).status, 'comfortable');
  assert.equal(w.poolComfort(temperature, wind + .5, gust).status, 'uncomfortable');
  assert.equal(w.poolComfort(temperature, wind, gust + .5).status, 'uncomfortable');
}
assert.equal(w.poolComfort(44, 0, 0).status, 'unknown');
assert.equal(w.poolComfort(0, 0, null).status, 'unknown');
const hourly = { time: [31 * 3600, 32 * 3600, 33 * 3600], temperature_2m: [10, 10, 10],
  wind_speed_10m: [30, 5, 5], wind_gusts_10m: [40, 10, 10], weather_code: [0, 95, 0] };
assert.equal(w.nearestPoolHour({ time: 31 * 3600, temperature_2m: 10, wind_speed_10m: 30, wind_gusts_10m: 40 }, hourly, 0).index, 2);
assert.equal(w.currentIndex(hourly.time, 32 * 3600 + 1), 1);
const stamp = s => Date.parse(s) / 1000;
const iceTime = stamp('2026-12-25T18:00:00Z');
const iceHistory = {
  time: Array.from({ length: 25 }, (_, i) => iceTime - (24 - i) * 3600),
  temperature_2m: Array.from({ length: 25 }, (_, i) => i < 8 ? 2 : -2),
  soil_temperature_0cm: Array.from({ length: 25 }, (_, i) => i < 8 ? 2 : -1),
  rain: Array.from({ length: 25 }, (_, i) => i === 5 ? 1 : 0),
};
assert.equal(w.outdoorConditions({ time: iceTime, temperature_2m: -2, soil_temperature_0cm: -1 }, iceHistory).iceRisk, 'possible');
const thawed = { ...iceHistory, soil_temperature_0cm: iceHistory.soil_temperature_0cm.map((v, i) => i >= 15 && i <= 19 ? 4 : v) };
assert.equal(w.outdoorConditions({ time: iceTime, temperature_2m: -2, soil_temperature_0cm: -1 }, thawed).iceRisk, 'low');
assert.equal(w.outdoorConditions({ time: iceTime, weather_code: 3, temperature_2m: -2,
  soil_temperature_0cm: -2, relative_humidity_2m: 79 }).iceRisk, 'possible');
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
const first = stamp('2026-12-30T14:00:00Z');
const periodsHourly = { time: [], temperature_2m: [], wind_speed_10m: [], wind_gusts_10m: [], weather_code: [] };
for (let i = 0; i < 73; i++) {
  const hour = new Date((first + i * 3600) * 1000).getUTCHours();
  periodsHourly.time.push(first + i * 3600);
  periodsHourly.temperature_2m.push(10);
  periodsHourly.wind_speed_10m.push(hour >= 18 && hour < 20 ? 30 : 5);
  periodsHourly.wind_gusts_10m.push(10);
  periodsHourly.weather_code.push(0);
}
const live = { time: first + 1800, temperature_2m: 10, wind_speed_10m: 5, wind_gusts_10m: 10, weather_code: 0 };
const closedNow = stamp('2026-12-30T23:00:00Z');
const leadingHours = { time: [], temperature_2m: [], wind_speed_10m: [], wind_gusts_10m: [], weather_code: [] };
for (let i = 0; i < 40; i++) {
  leadingHours.time.push(closedNow + i * 3600);
  leadingHours.temperature_2m.push(0);
  leadingHours.wind_speed_10m.push(i > 0 && i < 24 ? 22 : 5);
  leadingHours.wind_gusts_10m.push(10);
  leadingHours.weather_code.push(0);
}
const leading = w.poolPeriods({ time: closedNow, temperature_2m: 0, wind_speed_10m: 5, wind_gusts_10m: 10 },
  leadingHours, 0, 'UTC');
assert.equal(leading.now.status, 'closed');
assert(leading.gaps[0].segments.some(s => s.kind === 'weather' && s.text.includes('норма до 15 км/ч')));
assert(leading.gaps[0].segments.some(s => s.kind === 'closed'));
const noSuitableHours = { ...leadingHours, wind_speed_10m: leadingHours.time.map(() => 40) };
const noSuitable = w.poolPeriods({ time: closedNow, temperature_2m: 0, wind_speed_10m: 40, wind_gusts_10m: 10 },
  noSuitableHours, 0, 'UTC');
assert.equal(noSuitable.periods.length, 0);
assert(noSuitable.gaps[0].segments.some(s => s.kind === 'weather' && s.text.includes('40 км/ч')));
assert(noSuitable.gaps[0].segments.some(s => s.kind === 'closed'));
const missingHours = { ...leadingHours, wind_gusts_10m: leadingHours.time.map(() => null) };
const missing = w.poolPeriods({ time: closedNow, temperature_2m: 0, wind_speed_10m: 5, wind_gusts_10m: null },
  missingHours, 0, 'UTC');
assert(missing.gaps[0].segments.some(s => s.kind === 'unknown' && s.text.includes('порывах')));
const poolResult = w.poolPeriods(live, periodsHourly, 0, 'UTC');
const periods = poolResult.periods;
assert.equal(poolResult.gaps[0].segments[0].kind, 'weather');
assert.equal(poolResult.gaps[0].segments[0].text, 'Сильный ветер · 30 км/ч (норма до 20 км/ч)');
assert(poolResult.gaps[1].segments.some(s => s.kind === 'closed' && s.text === 'Бассейн закрыт'));
assert.equal(w.poolStatusAt({ temperature_2m: 10, wind_speed_10m: 30, wind_gusts_10m: 40, weather_code: 95 },
  stamp('2026-12-30T23:00:00Z'), 'UTC').status, 'closed');
assert.equal(w.poolIssueText(w.poolIssue({ temperature_2m: 10, wind_speed_10m: 24,
  wind_gusts_10m: 37, weather_code: 0 }, stamp('2026-12-30T15:00:00Z'), 'UTC')),
  'Сильный ветер · 24 км/ч (норма до 20 км/ч) · Сильные порывы · 37 км/ч (норма до 30 км/ч)');
assert.equal(w.poolIssueText(w.poolIssue({ temperature_2m: -8, wind_speed_10m: 8,
  wind_gusts_10m: 19, weather_code: 0 }, stamp('2026-12-30T15:00:00Z'), 'UTC')),
  'Сильные порывы · 19 км/ч (норма до 15 км/ч)');
assert.equal(w.poolIssueText(w.poolIssue({ temperature_2m: -20, wind_speed_10m: 8,
  wind_gusts_10m: 9, weather_code: 0 }, stamp('2026-12-30T15:00:00Z'), 'UTC')),
  'Сильный ветер · 8 км/ч (норма до 5 км/ч)');
assert.equal(periods.length, 3);
assert.deepEqual(periods.map(p => [p.start, p.end, p.ongoing]), [
  [first, first + 4 * 3600, true],
  [first + 6 * 3600, first + 8 * 3600, false],
  [stamp('2026-12-31T07:00:00Z'), stamp('2026-12-31T12:00:00Z'), false],
]);
assert.match(w.periodDisplay(periods[0], 'UTC'), /среда.*14:00–18:00.*сейчас/);
const sunsets = w.sunsetByDate({ sunset: [
  stamp('2026-12-30T16:42:00Z'), null, stamp('2026-12-31T16:43:00Z'),
] }, 'Europe/Oslo');
assert.equal(sunsets['2026-12-30'], stamp('2026-12-30T16:42:00Z'));
assert.equal(w.poolPeriodParts(periods[0], 'Europe/Oslo', sunsets).sunset, '17:42');
const sunrises = w.sunriseByDate({ sunrise: [stamp('2026-12-30T06:42:00Z')] }, 'Europe/Oslo');
assert.equal(w.poolPeriodParts(periods[0], 'Europe/Oslo', sunsets, sunrises).sunrise, '07:42');
assert.equal(w.poolPeriodParts(periods[0], 'UTC', {}).sunset, null);
const eastSunsets = w.sunsetByDate({ sunset: [stamp('2026-12-30T23:30:00Z')] }, 'Asia/Tokyo');
assert.ok(eastSunsets['2026-12-31']);
assert.equal(w.localStamp(0, 'UTC'), '1970-01-01T00:00');
assert.equal(w.hourlyRecord(hourly, 1, 'UTC').time, '1970-01-02T08:00');
assert.equal(w.estimatedSnowDepth({ time: 3600, snow_depth: 0 }, {
  time: [0, 3600], snowfall: [1, 0], temperature_2m: [-2, -1],
}), .01);
assert.ok(w.windVector(90, 10).x < -9.9);
console.log('Weather tools passed: pool limits, storms, timeline, snow and wind.');
