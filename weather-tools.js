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
  function localStamp(seconds, timezone) {
    if (!Number.isFinite(seconds)) return '';
    try {
      const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
      }).formatToParts(new Date(seconds * 1000)).map(p => [p.type, p.value]));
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
  function nearestPoolHour(current, hourly, index) {
    const now = poolComfort(current.temperature_2m, current.wind_speed_10m, current.wind_gusts_10m);
    const storm = code => [95, 96, 99].includes(code);
    if (now.status === 'comfortable' && !storm(current.weather_code)) return { now, index: null, found: true };
    for (let i = index + 1; i < (hourly?.time || []).length && i <= index + 72; i++) {
      if (storm(hourly.weather_code?.[i])) continue;
      const result = poolComfort(hourly.temperature_2m?.[i], hourly.wind_speed_10m?.[i], hourly.wind_gusts_10m?.[i]);
      if (result.status === 'comfortable') return { now, index: i, found: true };
    }
    return { now, index: null, found: false };
  }
  function windVector(degrees, speed) {
    const angle = (number(degrees) ?? 0) * Math.PI / 180;
    const v = Math.max(0, number(speed) ?? 0);
    // Meteorological direction is where the wind comes FROM. East is right.
    return { x: -Math.sin(angle) * v, y: Math.cos(angle) * v };
  }
  return { number, poolComfort, localStamp, localDisplay, hourlyRecord, currentIndex, estimatedSnowDepth, nearestPoolHour, windVector };
});
