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
    // The supplied table uses whole degrees, as does the temperature display.
    const rounded = Math.round(t);
    const band = bands.find(b => rounded >= b.min && rounded <= b.max);
    if (!band) return { status: 'unknown' };
    const reasons = [];
    if (w > band.wind) reasons.push('ветер выше ' + band.wind + ' км/ч');
    if (g > band.gust) reasons.push('порывы выше ' + band.gust + ' км/ч');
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
    const status = storm ? 'dangerous' : !hours ? 'unknown' : !hours.open ? 'closed' : comfort.status;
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
  function poolPeriods(current, hourly, index, timezone = 'UTC', limit = 3) {
    const nowTime = number(current.time) ?? hourly?.time?.[index];
    const now = poolStatusAt(current, nowTime, timezone);
    const periods = [];
    if (!Number.isFinite(nowTime) || !hourly?.time || index < 0) return { now, periods };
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
    return { now, periods };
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
  function sunsetByDate(daily, timezone) {
    const result = {};
    for (const value of daily?.sunset || []) {
      const time = number(value);
      if (time === null || time <= 0) continue;
      const date = localStamp(time, timezone).slice(0, 10);
      if (date) result[date] = time;
    }
    return result;
  }
  function poolPeriodParts(period, timezone, sunsets = {}) {
    const date = localStamp(period.start, timezone).slice(0, 10);
    const day = new Intl.DateTimeFormat('ru-RU', {
      timeZone: timezone || 'UTC', weekday: 'short', day: 'numeric', month: 'short',
    }).format(new Date(period.start * 1000));
    const clock = new Intl.DateTimeFormat('ru-RU', {
      timeZone: timezone || 'UTC', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    const format = time => clock.format(new Date(time * 1000));
    const sunset = number(sunsets[date]);
    return { day, range: format(period.start) + '–' + format(period.end),
      sunset: sunset === null ? null : format(sunset) };
  }
  function windVector(degrees, speed) {
    const angle = (number(degrees) ?? 0) * Math.PI / 180;
    const v = Math.max(0, number(speed) ?? 0);
    // Meteorological direction is where the wind comes FROM. East is right.
    return { x: -Math.sin(angle) * v, y: Math.cos(angle) * v };
  }
  return { number, airExplanation, poolComfort, poolHours, poolStatusAt, poolPeriods, periodDisplay, sunsetByDate, poolPeriodParts, localStamp, localDisplay, hourlyRecord, currentIndex, estimatedSnowDepth, nearestPoolHour, windVector };
});
