const byId = (id) => document.getElementById(id);
const ui = {
  install: byId('installBtn'),
  locate: byId('locateBtn'),
  locateLabel: byId('locateLabel'),
  refresh: byId('refreshBtn'),
  status: byId('statusMessage'),
  weatherEmpty: byId('weatherEmpty'),
  weatherContent: byId('weatherContent'),
  weatherTitle: byId('weatherTitle'),
  weatherIcon: byId('weatherIcon'),
  temperature: byId('temperature'),
  summary: byId('weatherSummary'),
  feelsLike: byId('feelsLike'),
  wind: byId('windValue'),
  gust: byId('gustValue'),
  precip: byId('precipValue'),
  updated: byId('updatedAt'),
  modes: [...document.querySelectorAll('.mode-button')],
  wet: byId('wetToggle'),
  snow: byId('snowToggle'),
  ice: byId('iceToggle'),
  recommendationEmpty: byId('recommendationEmpty'),
  recommendationContent: byId('recommendationContent'),
  adjustedTemp: byId('adjustedTemp'),
  adjustmentSummary: byId('adjustmentSummary'),
  outfitCode: byId('outfitCode'),
  outfitText: byId('outfitText'),
  footwear: byId('footwearNote'),
  outdoor: byId('outdoorNote'),
  avatarStage: byId('avatarStage'),
  avatarTurntable: byId('avatarTurntable'),
  avatarViewLabel: byId('avatarViewLabel'),
  avatarWearStatus: byId('avatarWearStatus'),
  avatarItems: byId('avatarItems'),
  avatarReset: byId('avatarReset'),
};

const state = {
  mode: localStorage.getItem('weather-street-mode') || 'walk',
  weather: null,
  outfits: new Map(),
  rules: [],
  installPrompt: null,
  avatarAngle: 0,
  avatarItems: [],
  avatarDragX: null,
};

const AVATAR_SHORT_TOP = 'M360 278 Q443 247 527 278 L597 303 L623 492 L570 511 L550 416 L552 793 Q443 814 334 793 L337 416 L317 511 L264 492 L289 303 Z';
const AVATAR_LONG_TOP = 'M360 278 Q443 247 527 278 L600 304 L690 781 Q694 821 657 835 L590 455 L586 791 Q443 815 301 791 L297 455 L230 835 Q193 821 197 781 L287 304 Z';
const AVATAR_LEFT_LEG = 'M300 790 Q365 803 443 790 L431 1050 L402 1629 L291 1627 L284 1110 Z';
const AVATAR_RIGHT_LEG = 'M443 790 Q521 803 586 790 L603 1110 L594 1627 L483 1629 L455 1050 Z';

function avatarItemKind(label, zone = '') {
  const text = label.toLowerCase();
  if (/бальзам|трусы/.test(text)) return 'small';
  if (/термобель/.test(text)) return zone === 'low' ? 'thermalBottom' : 'thermalTop';
  if (/футболка/.test(text)) return 'tee';
  if (/рубашка/.test(text)) return text.includes('коротк') ? 'shortShirt' : 'shirt';
  if (/свитшот/.test(text)) return 'sweatshirt';
  if (/худи|кофта/.test(text)) return 'hoodie';
  if (/куртк|пуховик/.test(text)) return 'jacket';
  if (/джинс/.test(text)) return 'jeans';
  if (/шорт/.test(text)) return 'shorts';
  if (/штаны/.test(text)) return 'pants';
  if (/кепка/.test(text)) return 'cap';
  if (/шапка/.test(text)) return 'hat';
  if (/снуд/.test(text)) return 'scarf';
  if (/перчат/.test(text)) return 'gloves';
  if (/сапог|кроссов/.test(text)) return 'shoes';
  if (/носк/.test(text)) return 'socks';
  return 'other';
}

function svgTopLayer(kind) {
  const longSleeve = !['tee', 'shortShirt'].includes(kind);
  const colors = {
    thermalTop: '#c4d2cc', tee: '#e5e5de', shortShirt: '#87a8a0', shirt: '#78988c',
    sweatshirt: '#687e75', hoodie: '#536a65', jacket: '#526b5b',
  };
  const color = colors[kind] || '#66786f';
  const path = longSleeve ? AVATAR_LONG_TOP : AVATAR_SHORT_TOP;
  const details = kind === 'hoodie'
    ? '<path d="M369 280 Q368 224 407 211 Q443 196 479 211 Q518 224 517 280 L490 303 Q481 260 443 254 Q405 260 396 303 Z" fill="#465b56" stroke="#34433f" stroke-width="6"/><path d="M443 275 L443 402" fill="none" stroke="#9aa99d" stroke-width="5"/>'
    : kind === 'jacket'
      ? '<path d="M443 280 L443 797" fill="none" stroke="#d5ded4" stroke-width="6"/><path d="M458 420 L533 420 L533 489 L458 489 Z M354 420 L428 420 L428 489 L354 489 Z" fill="none" stroke="#d5ded4" stroke-width="5"/>'
      : '<path d="M380 290 Q443 309 506 290" fill="none" stroke="#d4ddd2" stroke-width="5"/>';
  return `<g><path d="${path}" fill="${color}" stroke="#34413d" stroke-width="8" stroke-linejoin="round"/>${details}</g>`;
}

function avatarSvgMarkup() {
  const worn = state.avatarItems.filter((item) => item.worn);
  const kinds = worn.map((item) => item.kind);
  const topKinds = kinds.filter((kind) => ['thermalTop', 'tee', 'shortShirt', 'shirt', 'sweatshirt', 'hoodie', 'jacket'].includes(kind));
  const bottomKinds = kinds.filter((kind) => ['thermalBottom', 'jeans', 'pants', 'shorts'].includes(kind));
  let markup = '';

  if (!kinds.includes('tee') && !topKinds.some((kind) => kind !== 'tee')) {
    markup += '<path d="M364 282 Q443 255 522 282 L565 398 L552 782 Q443 810 334 782 L321 398 Z" fill="#d9a178" stroke="#986c55" stroke-width="7"/>';
  }
  topKinds.forEach((kind) => { markup += svgTopLayer(kind); });

  if (!bottomKinds.length) {
    markup += `<path d="${AVATAR_LEFT_LEG}" fill="#dba37b" stroke="#9b7058" stroke-width="8"/><path d="${AVATAR_RIGHT_LEG}" fill="#dba37b" stroke="#9b7058" stroke-width="8"/>`;
  } else {
    bottomKinds.forEach((kind) => {
      if (kind === 'shorts') {
        markup += `<path d="${AVATAR_LEFT_LEG}" fill="#dba37b" stroke="#9b7058" stroke-width="8"/><path d="${AVATAR_RIGHT_LEG}" fill="#dba37b" stroke="#9b7058" stroke-width="8"/><path d="M300 790 Q443 814 586 790 L575 1072 L465 1083 L443 964 L420 1083 L310 1072 Z" fill="#657a70" stroke="#34413d" stroke-width="8"/><path d="M443 821 L443 1000" stroke="#d0dace" stroke-width="5"/>`;
      } else {
        const color = kind === 'thermalBottom' ? '#b9c9c4' : kind === 'pants' ? '#4c5c58' : '#344c63';
        markup += `<path d="${AVATAR_LEFT_LEG}" fill="${color}" stroke="#263b3b" stroke-width="8"/><path d="${AVATAR_RIGHT_LEG}" fill="${color}" stroke="#263b3b" stroke-width="8"/><path d="M443 805 L443 1022" stroke="#b3beaf" stroke-opacity=".6" stroke-width="5"/>`;
      }
    });
  }

  if (kinds.includes('cap')) {
    markup += '<path d="M341 83 Q360 24 443 22 Q526 24 545 83 L544 112 Q470 94 344 115 Z M440 100 Q538 94 577 122 Q510 137 442 122 Z" fill="#d7d0bc" stroke="#655e53" stroke-width="8" stroke-linejoin="round"/>';
  } else if (kinds.includes('hat')) {
    markup += '<path d="M339 112 Q337 26 443 20 Q549 26 547 112 Q443 91 339 112 Z" fill="#495d51" stroke="#2c3b35" stroke-width="8"/><path d="M341 104 Q443 123 545 104 L541 132 Q443 149 345 132 Z" fill="#647967" stroke="#2c3b35" stroke-width="6"/>';
  }
  if (kinds.includes('scarf')) markup += '<path d="M368 258 Q443 280 518 258 L532 313 Q443 337 354 313 Z M482 302 L522 310 L535 420 L489 425 Z" fill="#b66c4e" stroke="#593f38" stroke-width="7"/>';
  if (kinds.includes('gloves')) markup += '<path d="M211 858 Q230 835 252 848 L275 918 Q278 953 250 973 Q221 965 208 936 Z M612 848 Q635 835 656 858 L659 936 Q646 965 617 973 Q589 953 592 918 Z" fill="#44574f" stroke="#293b36" stroke-width="7"/>';
  if (kinds.includes('shoes') && worn.some((item) => item.kind === 'shoes' && /сапог/i.test(item.label))) {
    markup += '<path d="M278 1578 L403 1578 L406 1708 Q400 1737 363 1747 L267 1737 Q252 1724 260 1692 Z M484 1578 L609 1578 L627 1692 Q635 1724 620 1737 L524 1747 Q487 1737 481 1708 Z" fill="#3e5149" stroke="#283831" stroke-width="9"/>';
  }

  return markup;
}

function updateAvatarVisual() {
  const markup = avatarSvgMarkup();
  document.querySelectorAll('.avatar-garments').forEach((svg) => { svg.innerHTML = markup; });
}

function updateAvatarWearStatus() {
  const wearable = state.avatarItems.filter((item) => item.kind !== 'small');
  const worn = wearable.filter((item) => item.worn).length;
  ui.avatarWearStatus.textContent = wearable.length ? `${worn} из ${wearable.length} надето` : 'Жду рекомендацию';
  updateAvatarVisual();
}

function renderAvatarWardrobe(outfitText) {
  let zone = '';
  const labels = outfitText.split(/[;→,]/).map((part) => {
    let label = part.trim().replace(/[.!]+$/, '');
    if (/^низ:/i.test(label)) zone = 'low';
    if (/^верх:/i.test(label)) zone = 'top';
    label = label.replace(/^(верх|низ):\s*/i, '');
    return { label, zone };
  }).filter((part) => part.label);
  const seen = new Set();
  state.avatarItems = labels.filter(({ label }) => {
    const key = label.toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(({ label, zone: itemZone }) => ({ label, zone: itemZone, kind: avatarItemKind(label, itemZone), worn: true }));

  ui.avatarItems.replaceChildren();
  state.avatarItems.forEach((item, index) => {
    if (item.kind === 'small') return;
    const button = document.createElement('button');
    button.className = 'avatar-item is-worn';
    button.type = 'button';
    button.textContent = item.label;
    button.setAttribute('aria-pressed', 'true');
    button.setAttribute('aria-label', `Снять: ${item.label}`);
    button.addEventListener('click', () => {
      item.worn = !item.worn;
      button.classList.toggle('is-worn', item.worn);
      button.setAttribute('aria-pressed', String(item.worn));
      button.setAttribute('aria-label', `${item.worn ? 'Снять' : 'Надеть'}: ${item.label}`);
      updateAvatarWearStatus();
    });
    ui.avatarItems.append(button);
  });
  updateAvatarWearStatus();
}

function updateAvatarRotation() {
  const angle = ((state.avatarAngle % 360) + 360) % 360;
  ui.avatarTurntable.style.transform = `rotateY(${angle}deg)`;
  const label = angle > 135 && angle < 225 ? 'Вид сзади' : angle > 45 && angle < 135 ? 'Поворот вправо' : angle > 225 && angle < 315 ? 'Поворот влево' : 'Вид спереди';
  ui.avatarViewLabel.textContent = label;
  ui.avatarStage.setAttribute('aria-valuenow', String(Math.round(angle)));
  ui.avatarStage.setAttribute('aria-valuetext', label);
}

function parseSemicolonCsv(input) {
  const text = input.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ';') {
      row.push(field);
      field = '';
    } else if (char === '\n') {
      row.push(field.replace(/\r$/, ''));
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field || row.length) {
    row.push(field.replace(/\r$/, ''));
    if (row.some((cell) => cell !== '')) rows.push(row);
  }
  const headers = rows.shift();
  return rows.map((cells) => Object.fromEntries(headers.map((header, i) => [header, cells[i] ?? ''])));
}

async function loadClothingTable() {
  let csvText = window.__WEATHER_STREET_TABLE_TEXT;
  if (typeof csvText !== 'string') {
    const response = await fetch(new URL('./odezhda_po_pogode.csv', document.baseURI), { cache: 'no-cache' });
    if (!response.ok) throw new Error('Не удалось загрузить таблицу комплектов.');
    csvText = await response.text();
  }
  const records = parseSemicolonCsv(csvText);
  for (const record of records) {
    if (record.тип_строки === 'Комплект') {
      state.outfits.set(Number(record.температура_после_поправок_С), record);
    } else if (record.тип_строки === 'Правило' || record.тип_строки === 'Пояснение') {
      state.rules.push(record);
    }
  }
}

function getRule(category, conditionPart) {
  return state.rules.find((item) => item.категория_правила === category && item.условие.includes(conditionPart));
}

function adjustmentFor(rule, mode) {
  if (!rule) return 0;
  const raw = mode === 'walk' ? rule.поправка_пешком_С : rule.поправка_авто_С;
  const amount = Number.parseInt(raw, 10);
  return Number.isFinite(amount) ? amount : 0;
}

function meanWindAdjustment(windKmh, temperature, mode) {
  const rules = state.rules.filter((item) => item.категория_правила === 'Средний ветер');
  let adjustment = 0;
  for (const rule of rules) {
    const range = rule.условие.match(/(\d+)\s*[–-]\s*(\d+)/);
    const open = rule.условие.match(/(\d+)\s*км\/ч и выше/);
    if (range && windKmh >= Number(range[1]) && windKmh <= Number(range[2])) {
      adjustment = adjustmentFor(rule, mode);
      break;
    }
    if (open && windKmh >= Number(open[1])) {
      adjustment = adjustmentFor(rule, mode);
      break;
    }
  }

  const gustDifference = Math.max(0, (state.weather?.gustKmh ?? windKmh) - windKmh);
  const gustRules = state.rules.filter((item) => item.категория_правила === 'Порывы ветра');
  let gustAdjustment = 0;
  for (const rule of gustRules) {
    const minimum = rule.условие.match(/на (\d+) км\/ч или больше/);
    const interval = rule.условие.match(/на (\d+)–(\d+) км\/ч/);
    if (minimum && gustDifference >= Number(minimum[1])) {
      gustAdjustment = adjustmentFor(rule, mode);
    } else if (interval && gustDifference >= Number(interval[1]) && gustDifference <= Number(interval[2])) {
      gustAdjustment = adjustmentFor(rule, mode);
    }
  }
  adjustment += gustAdjustment;

  if (temperature > 25) return 0;
  if (temperature > 15) {
    const capRule = getRule('Ветер в тёплую погоду', 'Температура +16');
    const cap = adjustmentFor(capRule, mode);
    adjustment = Math.min(adjustment, cap);
  }
  return adjustment;
}

function precipitationAdjustment(temperature, mode, isWet, isSnow, wetSnow) {
  if (isSnow) {
    if (temperature > 5) return adjustmentFor(getRule('Осадки', 'Снег выше +5'), mode);
    if (wetSnow) return adjustmentFor(getRule('Осадки', 'Мокрый снег'), mode);
    return adjustmentFor(getRule('Осадки', 'Сухой снег'), mode);
  }
  if (!isWet) return 0;
  if (temperature > 25) return 0;
  if (temperature > 15) return adjustmentFor(getRule('Осадки', 'Дождь, +16'), mode);
  return adjustmentFor(getRule('Осадки', 'Дождь или промокшая'), mode);
}

function temperatureLabel(value, digits = 0) {
  const rounded = Number(value).toFixed(digits);
  const number = Number(rounded);
  return `${number > 0 ? '+' : ''}${rounded.replace('.', ',')}°`;
}

function weatherDescription(symbol) {
  const code = String(symbol || '').toLowerCase();
  if (code.includes('thunder')) return 'Гроза';
  if (code.includes('sleet')) return 'Мокрый снег';
  if (code.includes('snow')) return 'Снег';
  if (code.includes('rain')) return 'Дождь';
  if (code.includes('fog')) return 'Туман';
  if (code.includes('partlycloudy')) return 'Переменная облачность';
  if (code.includes('cloudy')) return 'Облачно';
  if (code.includes('fair')) return 'Малооблачно';
  if (code.includes('clearsky')) return 'Ясно';
  return 'Погода по прогнозу Open-Meteo';
}

function weatherEmoji(symbol) {
  const code = String(symbol || '').toLowerCase();
  if (code.includes('thunder')) return '⛈️';
  if (code.includes('sleet')) return '🌨️';
  if (code.includes('snow')) return '❄️';
  if (code.includes('rain')) return '🌧️';
  if (code.includes('fog')) return '🌫️';
  if (code.includes('partlycloudy')) return '⛅';
  if (code.includes('cloudy')) return '☁️';
  if (code.includes('clearsky') || code.includes('fair')) return '☀️';
  return '🌤️';
}

function openMeteoSymbol(code) {
  if ([0].includes(code)) return 'clearsky_day';
  if ([1].includes(code)) return 'fair_day';
  if ([2].includes(code)) return 'partlycloudy_day';
  if ([3].includes(code)) return 'cloudy';
  if ([45, 48].includes(code)) return 'fog';
  if ([51, 53, 55, 61, 63, 80, 81].includes(code)) return 'lightrain';
  if ([65, 82].includes(code)) return 'rain';
  if ([56, 57, 66, 67].includes(code)) return 'sleet';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([95, 96, 99].includes(code)) return 'thunderstorm';
  return 'partlycloudy_day';
}

function formatTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' }).format(date);
}

function showStatus(message, isError = false) {
  ui.status.textContent = message;
  ui.status.classList.toggle('is-error', isError);
}

function renderWeather() {
  const weather = state.weather;
  if (!weather) return;
  ui.weatherEmpty.hidden = true;
  ui.weatherContent.hidden = false;
  ui.weatherTitle.textContent = weather.demo ? 'Предпросмотр приложения' : 'Погода по геопозиции';
  ui.weatherIcon.textContent = weatherEmoji(weather.symbolCode);
  ui.temperature.textContent = temperatureLabel(weather.temperatureC);
  ui.summary.textContent = weatherDescription(weather.symbolCode);
  ui.feelsLike.textContent = weather.apparentC == null ? '' : `Ощущается как ${temperatureLabel(weather.apparentC)}`;
  ui.wind.textContent = `${Math.round(weather.windKmh)} км/ч`;
  ui.gust.textContent = weather.gustKmh == null ? 'нет данных' : `${Math.round(weather.gustKmh)} км/ч`;
  ui.precip.textContent = `${Number(weather.precipitationMm || 0).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} мм`;
  const validAt = weather.validAt || weather.updatedAt;
  const updated = validAt ? `Погодные условия на ${formatTime(validAt)}` : '';
  ui.updated.textContent = `${weather.demo ? 'Демо-данные, не текущая погода' : updated}`;
  ui.wet.checked = Boolean(weather.wetDetected);
  ui.snow.checked = Boolean(weather.snowDetected);
  renderRecommendation();
}

function footwearNote(effectiveTemp, isWet, isSnow, hasIce) {
  const notes = [];
  if (hasIce) {
    const footwearRule = getRule('Обувь и гололёд', 'Гололёд');
    notes.push(effectiveTemp <= 0
      ? 'Гололёд: сапоги, длинные тёплые носки и шипы.'
      : 'Гололёд: непромокаемые кроссовки, длинные носки и шипы.');
    if (footwearRule && !footwearRule.правило_или_пояснение.includes('длинные носки')) {
      notes.push(footwearRule.правило_или_пояснение);
    }
  } else if (isSnow) {
    notes.push(effectiveTemp <= 0
      ? 'Снег: сапоги и длинные тёплые носки.'
      : 'Снег или слякоть: непромокаемые кроссовки либо сапоги, длинные носки.');
  } else if (isWet) {
    notes.push(effectiveTemp <= 0
      ? 'Мокро и холодно: сапоги и длинные носки.'
      : 'Мокрая погода: непромокаемые кроссовки и длинные носки.');
  }
  return notes.join(' ');
}

function renderRecommendation() {
  const weather = state.weather;
  const ready = state.outfits.size === 77;
  ui.modes.forEach((button) => {
    const active = button.dataset.mode === state.mode;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  ui.recommendationEmpty.hidden = Boolean(weather && ready);
  ui.recommendationContent.hidden = !(weather && ready);
  if (!weather || !ready) return;

  const isSnow = ui.snow.checked;
  const isWet = ui.wet.checked;
  const hasIce = ui.ice.checked;
  const wind = meanWindAdjustment(weather.windKmh, weather.temperatureC, state.mode);
  const isWetSnow = isSnow && (weather.temperatureC >= 0 || weather.precipitationMm >= 0.2);
  const precip = precipitationAdjustment(weather.temperatureC, state.mode, isWet, isSnow, isWetSnow);
  const effectiveTemp = Math.max(-33, Math.min(43, Math.floor(weather.temperatureC - wind - precip)));
  const outfit = state.outfits.get(effectiveTemp);
  const modeCode = state.mode === 'walk' ? outfit.комплект_пешком_код : outfit.комплект_авто_код;
  const outfitText = state.mode === 'walk' ? outfit.комплект_пешком_полный : outfit.комплект_авто_полный;
  ui.adjustedTemp.textContent = temperatureLabel(effectiveTemp);
  ui.outfitCode.textContent = `${modeCode} · ${state.mode === 'walk' ? 'Пешком' : 'На машине'}`;
  ui.outfitText.textContent = outfitText;

  const adjustments = [];
  if (wind > 0) adjustments.push(`ветер −${wind}°`);
  if (precip > 0) adjustments.push(`${isSnow ? 'снег/слякоть' : 'мокрая погода'} −${precip}°`);
  ui.adjustmentSummary.textContent = adjustments.length
    ? `Воздух ${temperatureLabel(weather.temperatureC, 1)} · поправки: ${adjustments.join(' · ')}`
    : `Воздух ${temperatureLabel(weather.temperatureC, 1)} · дополнительных поправок нет`;

  const shoes = footwearNote(effectiveTemp, isWet, isSnow, hasIce);
  ui.footwear.hidden = !shoes;
  ui.footwear.textContent = shoes;
  const notes = [];
  if (state.mode === 'car') {
    notes.push('Для долгой прогулки после парковки переключись на «Пешком». В машине зимнюю куртку можно расстегнуть или снять.');
  }
  if (weather.demo) notes.push('Сейчас включён демонстрационный пример. Нажми «Определить местоположение», чтобы запросить реальную погоду.');
  ui.outdoor.hidden = notes.length === 0;
  ui.outdoor.textContent = notes.join(' ');
  renderAvatarWardrobe(outfitText);
}

async function loadWeather(latitude, longitude) {
  ui.locate.disabled = true;
  ui.locateLabel.textContent = 'Получаю прогноз…';
  ui.refresh.disabled = true;
  showStatus('Запрашиваю прогноз Open-Meteo для текущих координат…');
  try {
    const params = new URLSearchParams({
      latitude: Number(latitude).toFixed(4),
      longitude: Number(longitude).toFixed(4),
      current: 'temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m',
      wind_speed_unit: 'kmh',
      precipitation_unit: 'mm',
      timezone: 'auto',
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.reason || `Open-Meteo ответил с кодом ${response.status}.`);
    const current = data.current || {};
    const weatherCode = Number(current.weather_code);
    const precipitationMm = Number(current.precipitation || 0);
    if (!Number.isFinite(Number(current.temperature_2m)) || !Number.isFinite(Number(current.wind_speed_10m))) {
      throw new Error('В ответе Open-Meteo нет температуры или скорости ветра.');
    }
    const symbolCode = openMeteoSymbol(weatherCode);
    state.weather = {
      temperatureC: Number(current.temperature_2m),
      apparentC: Number.isFinite(Number(current.apparent_temperature)) ? Number(current.apparent_temperature) : null,
      windKmh: Number(current.wind_speed_10m),
      gustKmh: Number.isFinite(Number(current.wind_gusts_10m)) ? Number(current.wind_gusts_10m) : null,
      precipitationMm,
      symbolCode,
      wetDetected: precipitationMm > 0 || [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(weatherCode),
      snowDetected: [71, 73, 75, 77, 85, 86].includes(weatherCode),
      updatedAt: current.time || new Date().toISOString(),
      validAt: current.time || null,
      source: 'Open-Meteo',
      demo: false,
    };
    showStatus('');
    renderWeather();
  } catch (error) {
    showStatus(error.message || 'Не удалось получить прогноз. Проверь, доступен ли Open-Meteo через VPN, и повтори попытку.', true);
  } finally {
    ui.locate.disabled = false;
    ui.locateLabel.textContent = 'Определить местоположение';
    ui.refresh.disabled = false;
  }
}

function requestLocation() {
  if (!('geolocation' in navigator)) {
    showStatus('Этот браузер не предоставляет геолокацию. Открой приложение в Chrome на Android.', true);
    return;
  }
  showStatus('Жду разрешение на определение местоположения…');
  navigator.geolocation.getCurrentPosition(
    (position) => loadWeather(position.coords.latitude, position.coords.longitude),
    (error) => {
      const message = error.code === error.PERMISSION_DENIED
        ? 'Разреши доступ к местоположению в настройках браузера и нажми ещё раз.'
        : error.code === error.TIMEOUT
          ? 'Не удалось определить местоположение вовремя. Попробуй ещё раз.'
          : 'Местоположение пока недоступно. Проверь GPS и повтори попытку.';
      showStatus(message, true);
    },
    { enableHighAccuracy: false, timeout: 18000, maximumAge: 300000 },
  );
}

function activateDemoPreview() {
  state.weather = {
    temperatureC: 8,
    apparentC: 6,
    windKmh: 17,
    gustKmh: 24,
    precipitationMm: 0.2,
    symbolCode: 'lightrain',
    updatedAt: new Date().toISOString(),
    validAt: new Date().toISOString(),
    wetDetected: true,
    snowDetected: false,
    demo: true,
  };
  renderWeather();
}

ui.locate.addEventListener('click', requestLocation);
ui.refresh.addEventListener('click', requestLocation);
document.querySelectorAll('.avatar-turn-button').forEach((button) => button.addEventListener('click', () => {
  state.avatarAngle += Number(button.dataset.turn || 0);
  updateAvatarRotation();
}));
ui.avatarReset.addEventListener('click', () => {
  state.avatarAngle = 0;
  updateAvatarRotation();
});
ui.avatarStage.addEventListener('pointerdown', (event) => {
  state.avatarDragX = event.clientX;
  ui.avatarStage.setPointerCapture(event.pointerId);
});
ui.avatarStage.addEventListener('pointermove', (event) => {
  if (state.avatarDragX == null) return;
  const delta = event.clientX - state.avatarDragX;
  state.avatarDragX = event.clientX;
  state.avatarAngle += delta * 0.9;
  updateAvatarRotation();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((eventName) => ui.avatarStage.addEventListener(eventName, () => { state.avatarDragX = null; }));
ui.avatarStage.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    state.avatarAngle += event.key === 'ArrowLeft' ? -20 : 20;
    updateAvatarRotation();
  }
});
ui.modes.forEach((button) => button.addEventListener('click', () => {
  state.mode = button.dataset.mode;
  localStorage.setItem('weather-street-mode', state.mode);
  renderRecommendation();
}));
[ui.wet, ui.snow, ui.ice].forEach((input) => input.addEventListener('change', () => {
  if (input === ui.ice) localStorage.setItem('weather-street-ice', String(input.checked));
  renderRecommendation();
}));

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  state.installPrompt = event;
  ui.install.hidden = false;
});
ui.install.addEventListener('click', async () => {
  if (!state.installPrompt) return;
  state.installPrompt.prompt();
  await state.installPrompt.userChoice;
  state.installPrompt = null;
  ui.install.hidden = true;
});

async function startApp() {
  ui.ice.checked = localStorage.getItem('weather-street-ice') === 'true';
  try {
    await loadClothingTable();
    if (new URLSearchParams(location.search).get('preview') === '1') {
      document.documentElement.classList.add('phone-preview');
      activateDemoPreview();
    }
  } catch (error) {
    ui.recommendationEmpty.textContent = error.message || 'Не удалось загрузить таблицу одежды.';
    showStatus('Таблица одежды не загрузилась. Перезагрузи приложение.', true);
  }
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
}

startApp();
