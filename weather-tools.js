// Shared, deterministic weather calculations. Times are Unix seconds.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.WeatherTools = api;
})(typeof window === 'undefined' ? null : window, function () {
  const bands = [
    { min: -33, max: -15, wind: 5, gust: 10 },
    { min: -14, max: -5, wind: 10, gust: 15 },
    { min: -4, max: 5, wind: 15, gust: 25 },
    { min: 6, max: 43, wind: 20, gust: 30 },
  ];
  const number = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
  const airPollutants = [
    { key: 'pm2_5', name: 'Мелкие частицы PM₂.₅', description: 'Это крошечные частицы дыма, сажи и пыли, которые могут проникать глубоко в лёгкие.' },
    { key: 'pm10', name: 'Частицы PM₁₀', description: 'Это взвешенные в воздухе частицы пыли, почвы и других материалов размером до 10 микрометров.' },
    { key: 'nitrogen_dioxide', name: 'Диоксид азота (NO₂)', description: 'Это газ, который появляется при сгорании топлива, например в двигателях и котельных.' },
    { key: 'ozone', name: 'Озон (O₃)', description: 'У земли это газ, который образуется при реакции загрязняющих веществ на солнечном свету.' },
    { key: 'sulphur_dioxide', name: 'Диоксид серы (SO₂)', description: 'Это газ, который выделяется при сгорании топлива с серой и при некоторых промышленных процессах.' },
  ];
  function airExplanation(air) {
    const ranked = airPollutants.map(p => ({ ...p, index: number(air?.['european_aqi_' + p.key]), value: number(air?.[p.key]) }))
      .filter(p => p.index !== null).sort((a, b) => b.index - a.index);
    if (!ranked.length) return 'Данные о загрязнителях сейчас недоступны.';
    const strongest = ranked.filter(p => p.index === ranked[0].index);
    const levels = ['низкий', 'приемлемый', 'умеренный', 'высокий', 'очень высокий', 'чрезвычайно высокий'];
    const level = n => levels[n <= 20 ? 0 : n <= 40 ? 1 : n <= 60 ? 2 : n <= 80 ? 3 : n <= 100 ? 4 : 5];
    return [strongest.length === 1 ? 'Главный показатель оценки воздуха' : 'Главные показатели оценки воздуха',
      ...strongest.map(p => p.name + ' · уровень ' + level(p.index) +
        (p.value === null ? '' : ' · ' + p.value.toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' мкг/м³') + '. ' + p.description),
    ].join('\n');
  }
  function poolComfort(temperature, wind, gust) {
    const t = number(temperature), w = number(wind), g = number(gust);
    if (t === null || w === null || g === null || w < 0 || g < 0) return { status: 'unknown' };
    // Compare the same whole-number values shown in the interface.
    const rounded = Math.round(t);
    const roundedWind = Math.round(w), roundedGust = Math.round(g);
    const band = bands.find(b => rounded >= b.min && rounded <= b.max);
    if (!band) return { status: 'unknown' };
    const reasons = [];
    if (roundedWind > band.wind) reasons.push('ветер выше ' + band.wind + ' км/ч');
    if (roundedGust > band.gust) reasons.push('порывы выше ' + band.gust + ' км/ч');
    return { status: reasons.length ? 'uncomfortable' : 'comfortable', band, reasons };
  }
  const stampFormats = new Map();
  function localStamp(seconds, timezone) {
    if (!Number.isFinite(seconds)) return '';
    try {
      const zone = timezone || 'UTC';
      if (!stampFormats.has(zone)) stampFormats.set(zone, new Intl.DateTimeFormat('en-CA', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      }));
      const parts = Object.fromEntries(stampFormats.get(zone).formatToParts(new Date(seconds * 1000)).map(p => [p.type, p.value]));
      return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
    } catch { return ''; }
  }
  function localDisplay(seconds, timezone, options = {}) {
    if (!Number.isFinite(seconds)) return '—';
    try {
      return new Intl.DateTimeFormat('ru-RU', {
        timeZone: timezone || 'UTC', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
        ...options,
      }).format(new Date(seconds * 1000));
    } catch { return '—'; }
  }
  function hourlyRecord(hourly, index, timezone) {
    if (!hourly || !Number.isFinite(hourly.time?.[index])) return null;
    const record = {};
    for (const [key, values] of Object.entries(hourly)) {
      if (key !== 'time' && Array.isArray(values)) record[key] = values[index] ?? null;
    }
    record.time = localStamp(hourly.time[index], timezone);
    return record;
  }
  function currentIndex(times, now) {
    let index = -1;
    for (let i = 0; i < (times || []).length; i++) {
      if (times[i] > now) break;
      index = i;
    }
    return index;
  }
  function estimatedSnowDepth(record, hourly) {
    const modeled = number(record.snow_depth);
    if (modeled !== null && modeled > 0) return modeled;
    if (!Number.isFinite(record.time) || !hourly?.time) return 0;
    let depth = 0;
    for (let i = 0; i < hourly.time.length; i++) {
      const t = hourly.time[i];
      if (t < record.time - 24 * 3600 || t > record.time) continue;
      const snow = Math.max(0, number(hourly.snowfall?.[i]) || 0) / 100;
      const warmth = Math.max(0, number(hourly.temperature_2m?.[i]) || 0);
      depth = Math.max(0, depth + snow - warmth * .002);
    }
    return Math.min(depth, .5);
  }
  // The model's 0 cm land temperature is a proxy for pavement temperature.
  // Track moisture and freezing in chronological order, including dry hours
  // after rain. Three warm hours clear the accumulated ice estimate.
  function outdoorConditions(current = {}, hourly = {}) {
    const n = number;
    const seconds = value => {
      if (typeof value === 'number') return value;
      if (typeof value !== 'string') return NaN;
      return Date.parse(/[Z+]/.test(value.slice(10)) ? value : value + 'Z') / 1000;
    };
    const now = seconds(current.time);
    const rainCodes = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];
    const snowCodes = [71, 73, 75, 77, 85, 86];
    const freezingCodes = [56, 57, 66, 67];
    const rain = r => rainCodes.includes(n(r.weather_code)) || (n(r.rain) ?? 0) > 0 || (n(r.showers) ?? 0) > 0;
    const snow = r => snowCodes.includes(n(r.weather_code)) || (n(r.snowfall) ?? 0) > 0;
    const ground = r => n(r.soil_temperature_0cm) ?? n(r.temperature_2m);
    const rows = [];
    for (const [i, time] of (hourly.time || []).entries()) {
      const t = seconds(time);
      if (!Number.isFinite(now) || !Number.isFinite(t) || t > now || now - t > 48 * 3600) continue;
      const row = { time: t };
      for (const [key, values] of Object.entries(hourly)) if (key !== 'time' && Array.isArray(values)) row[key] = values[i];
      rows.push(row);
    }
    rows.sort((a, b) => a.time - b.time);
    let wetAt = -Infinity, frozenAt = -Infinity, warmHours = 0, lastTime = -Infinity;
    let historyAvailable = false, recentWet = false;
    function observe(row, t, hourlyRow) {
      const g = ground(row), air = n(row.temperature_2m), depth = n(row.snow_depth);
      const wet = rain(row) || (snow(row) || (depth !== null && depth > 0)) && air !== null && air > 0;
      if (hourlyRow && [row.rain, row.showers, row.snowfall, row.soil_temperature_0cm, row.temperature_2m].some(v => n(v) !== null)) historyAvailable = true;
      if (wet) {
        wetAt = t;
        if (now - t <= 2 * 3600 && rain(row)) recentWet = true;
      }
      const frost = n(row.dew_point_2m) !== null && g !== null && g <= 0 && g <= n(row.dew_point_2m) + 0.3;
      const freezing = freezingCodes.includes(n(row.weather_code)) || n(row.weather_code) === 48;
      if (freezing || (g !== null && g <= 0 && (t - wetAt <= 18 * 3600 || frost || snow(row) && g >= -2))) {
        frozenAt = t;
      }
      if (hourlyRow) {
        warmHours = g !== null && g > 2 ? (t - lastTime <= 5400 ? warmHours + 1 : 1) : 0;
        if (warmHours >= 3) { frozenAt = -Infinity; if (!wet) wetAt = -Infinity; }
        lastTime = t;
      }
    }
    for (const row of rows) observe(row, row.time, true);
    observe(current, Number.isFinite(now) ? now : 0, false);
    const code = n(current.weather_code), air = n(current.temperature_2m), surface = n(current.soil_temperature_0cm);
    const humidity = n(current.relative_humidity_2m), g = ground(current);
    const raining = rain(current), snowing = snow(current), depth = n(current.snow_depth);
    const snowOnGround = depth !== null && depth >= 0.01;
    let iceRisk = 'low', reason = 'По доступной модели признаков обледенения нет.';
    if (freezingCodes.includes(code)) {
      iceRisk = 'high'; reason = 'Прогнозируются замерзающие дождь или морось.';
    } else if (code === 48 || (Number.isFinite(now) && now - frozenAt <= 36 * 3600 && g !== null && g <= 1)) {
      iceRisk = 'possible'; reason = 'Есть признаки замерзания влаги или недавней наледи.';
    } else if (g !== null && g <= 0 && (raining || snowing && g >= -2 ||
      g >= -5 && humidity !== null && humidity >= 75)) {
      iceRisk = 'possible'; reason = 'Холодная поверхность и влага создают риск наледи.';
    } else if (g === null || surface === null && !historyAvailable || !historyAvailable && Math.abs(g) <= 3) {
      iceRisk = 'unknown'; reason = 'Недостаточно данных о поверхности или недавних осадках.';
    }
    return { wet: raining || recentWet && air !== null && air > 0 && (g === null || g > 0),
      raining, snow: snowing || snowOnGround, snowing, snowOnGround,
      ice: iceRisk === 'high' || iceRisk === 'possible', iceRisk, reason, surface };
  }
  function poolHours(seconds, timezone) {
    const stamp = localStamp(seconds, timezone);
    if (!stamp) return null;
    const date = stamp.slice(5, 10);
    const hour = Number(stamp.slice(11, 13));
    const start = date === '01-01' ? 14 : 7;
    const end = date === '12-31' ? 12 : 22;
    return { start, end, open: hour >= start && hour < end };
  }
  function poolStatusAt(record, seconds, timezone) {
    const comfort = poolComfort(record.temperature_2m, record.wind_speed_10m, record.wind_gusts_10m);
    const hours = poolHours(seconds, timezone);
    const storm = [95, 96, 97, 99].includes(record.weather_code);
    const status = !hours ? 'unknown' : !hours.open ? 'closed' : storm ? 'dangerous' : comfort.status;
    return { status, comfort, hours };
  }
  function nearestPoolHour(current, hourly, index, timezone = 'UTC') {
    const now = poolStatusAt(current, number(current.time) ?? hourly?.time?.[index], timezone);
    if (now.status === 'comfortable') return { now, index: null, found: true };
    for (let i = index + 1; i < (hourly?.time || []).length && i <= index + 72; i++) {
      const record = hourlyRecord(hourly, i, timezone);
      if (!record) continue;
      const result = poolStatusAt(record, hourly.time[i], timezone);
      if (result.status === 'comfortable') return { now, index: i, found: true };
    }
    return { now, index: null, found: false };
  }
  function poolIssue(record, seconds, timezone) {
    const result = poolStatusAt(record, seconds, timezone);
    if (result.status === 'closed') return { kind: 'closed', values: {} };
    if (result.status === 'dangerous') {
      const values = { storm: true };
      if (result.comfort.band && Math.round(number(record.wind_speed_10m)) > result.comfort.band.wind)
        values.wind = Math.round(number(record.wind_speed_10m));
      if (result.comfort.band && Math.round(number(record.wind_gusts_10m)) > result.comfort.band.gust)
        values.gust = Math.round(number(record.wind_gusts_10m));
      return { kind: 'weather', values };
    }
    if (result.status === 'comfortable') return { kind: 'good', values: {} };
    const t = number(record.temperature_2m), w = number(record.wind_speed_10m), g = number(record.wind_gusts_10m);
    if (result.status === 'unknown') {
      if (t !== null && (Math.round(t) < -33 || Math.round(t) > 43)) return { kind: 'weather', values: { temperature: Math.round(t) } };
      const values = {};
      if (t === null) values.temperatureMissing = true;
      if (w === null || w < 0) values.windMissing = true;
      if (g === null || g < 0) values.gustMissing = true;
      return { kind: 'unknown', values };
    }
    const values = {};
    if (result.comfort.band && Math.round(w) > result.comfort.band.wind) values.wind = Math.round(w);
    if (result.comfort.band && Math.round(g) > result.comfort.band.gust) values.gust = Math.round(g);
    return { kind: 'weather', values };
  }
  function poolIssueText(issue) {
    if (issue.kind === 'closed') return 'Бассейн закрыт';
    if (issue.kind === 'unknown') {
      const missing = [];
      if ('temperatureMissing' in issue.values) missing.push('температуре');
      if ('windMissing' in issue.values) missing.push('ветре');
      if ('gustMissing' in issue.values) missing.push('порывах');
      return missing.length ? 'Нет данных о ' + missing.join(', ') : 'Нет данных о погоде';
    }
    if (issue.kind === 'good') return 'Подходит для плавания';
    const value = key => {
      const v = issue.values[key];
      return Array.isArray(v) && v[0] !== v[1] ? v[0] + '–' + v[1] : String(Array.isArray(v) ? v[0] : v);
    };
    const reasons = [];
    if ('storm' in issue.values) reasons.push('Гроза');
    if ('temperature' in issue.values) reasons.push('Температура вне диапазона таблицы · ' + value('temperature') + ' °C');
    if ('wind' in issue.values) reasons.push('Сильный ветер · ' + value('wind') + ' км/ч');
    if ('gust' in issue.values) reasons.push('Сильные порывы · ' + value('gust') + ' км/ч');
    return reasons.join(' · ') || 'Нет данных о погоде';
  }
  function poolGapSegments(hourly, start, end, timezone) {
    const segments = [];
    for (let i = 0; i < (hourly?.time || []).length; i++) {
      const time = hourly.time[i];
      if (!Number.isFinite(time) || time >= end || time + 3600 <= start) continue;
      const issue = poolIssue({ temperature_2m: hourly.temperature_2m?.[i],
        wind_speed_10m: hourly.wind_speed_10m?.[i], wind_gusts_10m: hourly.wind_gusts_10m?.[i],
        weather_code: hourly.weather_code?.[i] }, time, timezone);
      if (issue.kind === 'good') continue;
      const temperature = number(hourly.temperature_2m?.[i]);
      const roundedTemperature = temperature === null ? null : Math.round(temperature);
      const from = Math.max(start, time), to = Math.min(end, time + 3600);
      const keys = Object.keys(issue.values).sort(), signature = issue.kind + ':' + keys.join(',');
      const last = segments[segments.length - 1];
      if (last && last.end === from && last.signature === signature) {
        last.end = to;
        if (roundedTemperature !== null) {
          if (!last.temperatures) last.temperatures = [roundedTemperature, roundedTemperature];
          else {
            last.temperatures[0] = Math.min(last.temperatures[0], roundedTemperature);
            last.temperatures[1] = Math.max(last.temperatures[1], roundedTemperature);
          }
        }
        for (const key of keys) if (typeof issue.values[key] === 'number') {
          last.values[key][0] = Math.min(last.values[key][0], issue.values[key]);
          last.values[key][1] = Math.max(last.values[key][1], issue.values[key]);
        }
      } else {
        const values = Object.fromEntries(keys.map(key => [key, typeof issue.values[key] === 'number'
          ? [issue.values[key], issue.values[key]] : issue.values[key]]));
        segments.push({ start: from, end: to, kind: issue.kind, values, signature,
          temperatures: roundedTemperature === null ? null : [roundedTemperature, roundedTemperature] });
      }
    }
    return segments.map(segment => {
      let text = poolIssueText(segment);
      if (segment.kind === 'weather' && segment.temperatures && !('temperature' in segment.values)) {
        const [low, high] = segment.temperatures;
        text += ' · воздух ' + (low === high ? low : low + '…' + high) + ' °C';
      }
      return { ...segment, text };
    });
  }
  function poolRangeLabel(start, end, timezone) {
    const a = localStamp(start, timezone).slice(0, 10), b = localStamp(end, timezone).slice(0, 10);
    const clock = new Intl.DateTimeFormat('ru-RU', { timeZone: timezone || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    const day = new Intl.DateTimeFormat('ru-RU', { timeZone: timezone || 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
    const format = (fmt, time) => fmt.format(new Date(time * 1000));
    return format(day, start) + ' · ' + format(clock, start) + '–' + (a === b ? '' : format(day, end) + ' · ') + format(clock, end);
  }
  function poolPeriods(current, hourly, index, timezone = 'UTC', limit = 3) {
    const nowTime = number(current.time) ?? hourly?.time?.[index];
    const now = poolStatusAt(current, nowTime, timezone);
    const periods = [];
    if (!Number.isFinite(nowTime) || !hourly?.time || index < 0) return { now, periods, gaps: [] };
    const at = i => poolStatusAt({
      temperature_2m: hourly.temperature_2m?.[i], wind_speed_10m: hourly.wind_speed_10m?.[i],
      wind_gusts_10m: hourly.wind_gusts_10m?.[i], weather_code: hourly.weather_code?.[i],
    }, hourly.time[i], timezone).status;
    let active = null;
    if (now.status === 'comfortable') {
      let start = nowTime;
      if (at(index) === 'comfortable') {
        let j = index;
        const day = localStamp(hourly.time[index], timezone).slice(0, 10);
        while (j > 0 && index - j < 24 && hourly.time[j] - hourly.time[j - 1] === 3600 &&
          localStamp(hourly.time[j - 1], timezone).slice(0, 10) === day && at(j - 1) === 'comfortable') j--;
        start = hourly.time[j];
      }
      active = { start, end: Math.max(nowTime, (hourly.time[index] ?? nowTime) + 3600), ongoing: true };
      periods.push(active);
    }
    const last = Math.min(hourly.time.length - 1, index + 72);
    for (let i = index + 1; i <= last; i++) {
      const time = hourly.time[i];
      if (!Number.isFinite(time) || time > nowTime + 72 * 3600) break;
      const suitable = at(i) === 'comfortable';
      if (active && suitable && time === active.end) {
        active.end = Math.min(time + 3600, nowTime + 72 * 3600);
      } else {
        active = null;
        if (suitable) {
          if (periods.length >= limit) break;
          active = { start: time, end: Math.min(time + 3600, nowTime + 72 * 3600), ongoing: false };
          periods.push(active);
        }
      }
    }
    const gaps = periods.slice(1).map((period, i) => ({
      start: periods[i].end, end: period.start,
      segments: poolGapSegments(hourly, periods[i].end, period.start, timezone)
    })).filter(gap => gap.end > gap.start);
    return { now, periods, gaps };
  }
  function periodDisplay(period, timezone, ongoingLabel = 'сейчас') {
    const date = new Intl.DateTimeFormat('ru-RU', {
      timeZone: timezone || 'UTC', weekday: 'long', day: 'numeric', month: 'long',
    }).format(new Date(period.start * 1000));
    const clock = new Intl.DateTimeFormat('ru-RU', {
      timeZone: timezone || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    return date + ' · ' + clock.format(new Date(period.start * 1000)) + '–' +
      clock.format(new Date(period.end * 1000)) + (period.ongoing ? ' · ' + ongoingLabel : '');
  }
  function sunTimesByDate(daily, key, timezone) {
    const result = {};
    for (const value of daily?.[key] || []) {
      const time = number(value);
      if (time === null || time <= 0) continue;
      const date = localStamp(time, timezone).slice(0, 10);
      if (date) result[date] = time;
    }
    return result;
  }
  const sunsetByDate = (daily, timezone) => sunTimesByDate(daily, 'sunset', timezone);
  const sunriseByDate = (daily, timezone) => sunTimesByDate(daily, 'sunrise', timezone);
  function poolPeriodParts(period, timezone, sunsets = {}, sunrises = {}) {
    const date = localStamp(period.start, timezone).slice(0, 10);
    const day = new Intl.DateTimeFormat('ru-RU', {
      timeZone: timezone || 'UTC', weekday: 'short', day: 'numeric', month: 'short',
    }).format(new Date(period.start * 1000));
    const clock = new Intl.DateTimeFormat('ru-RU', {
      timeZone: timezone || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    const format = time => clock.format(new Date(time * 1000));
    const sunset = number(sunsets[date]), sunrise = number(sunrises[date]);
    return { day, range: format(period.start) + '–' + format(period.end),
      sunset: sunset === null ? null : format(sunset), sunrise: sunrise === null ? null : format(sunrise) };
  }
  function windVector(degrees, speed) {
    const angle = (number(degrees) ?? 0) * Math.PI / 180;
    const v = Math.max(0, number(speed) ?? 0);
    // Meteorological direction is where the wind comes FROM. East is right.
    return { x: -Math.sin(angle) * v, y: Math.cos(angle) * v };
  }
  return { number, airExplanation, poolComfort, poolHours, poolStatusAt, poolIssue, poolIssueText, poolRangeLabel, poolPeriods, periodDisplay, sunsetByDate, sunriseByDate, poolPeriodParts, localStamp, localDisplay, hourlyRecord, currentIndex, estimatedSnowDepth, outdoorConditions, nearestPoolHour, windVector };
});
