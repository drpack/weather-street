const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const WeatherTools = require('../weather-tools');
const source = fs.readFileSync('app.js', 'utf8');
const start = source.indexOf('function renderPool()');
const end = source.indexOf('function selectWeatherHour(', start);
assert(start >= 0 && end > start);
const time = Date.parse('2026-12-30T15:00:00Z') / 1000;
const ui = { poolResult: { dataset: {} }, poolDetail: {}, poolNext: { replaceChildren() {} } };
const context = {
  WeatherTools, ui, optionalWeatherNumber: WeatherTools.number, temperatureLabel: t => t + '°',
  state: { weather: { validAt: time, raw: { time, temperature_2m: 10, wind_speed_10m: 24,
    wind_gusts_10m: 37, weather_code: 0 } }, timeline: { offset: 0, nowIndex: 0, hourly: { time: [] }, timezone: 'UTC' } }
};
vm.runInNewContext(source.slice(start, end) + '\nrenderPool();', context);
assert.equal(ui.poolResult.textContent, 'Сейчас некомфортно');
assert.equal(ui.poolDetail.textContent, 'Воздух 10° · ветер 24 км/ч (норма до 20 км/ч) · порывы 37 км/ч (норма до 30 км/ч)');
console.log('Current pool limits displayed once.');
