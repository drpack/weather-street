const byId = (id) => document.getElementById(id);
const ui = {
  install: byId('installBtn'),
  locate: byId('locateBtn'),
  locateLabel: byId('locateLabel'),
  refresh: byId('refreshBtn'),
  status: byId('statusMessage'),
  cityToggle: byId('manualCityToggle'),
  geo: byId('geoBtn'), weatherEyebrow: byId('weatherEyebrow'),
  cityForm: byId('cityForm'),
  cityInput: byId('cityInput'),
  citySearch: byId('citySearchBtn'),
  cityResults: byId('cityResults'),
  cityStatus: byId('cityStatus'),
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
  precipLabel: byId('precipLabel'),
  updated: byId('updatedAt'),
  modes: [...document.querySelectorAll('.mode-button')],
  outdoorConditions: byId('outdoorConditions'),
  rainCondition: byId('rainCondition'),
  snowCondition: byId('snowCondition'),
  iceCondition: byId('iceCondition'),
  cloud: byId('cloudValue'), humidity: byId('humidityValue'), uv: byId('uvValue'),
  direction: byId('directionValue'), airQuality: byId('airQualityValue'), airBreakdown: byId('airBreakdown'),
  poolResult: byId('poolResult'), poolDetail: byId('poolDetail'), poolNext: byId('poolNext'),
  timeline: byId('timeline'), timelineRange: byId('timelineRange'), timelineTime: byId('timelineTime'),
  timelineCaption: byId('timelineCaption'), timelineNow: byId('timelineNow'),
  recommendationEmpty: byId('recommendationEmpty'),
  recommendationContent: byId('recommendationContent'),
  outfitToggle: byId('outfitToggle'),
  adjustedTemp: byId('adjustedTemp'),
  clothingTemperature: byId('clothingTemperature'),
  airTemperature: byId('airTemperature'),
  airTemp: byId('airTemp'),
  adjustmentSummary: byId('adjustmentSummary'),
  outfitCode: byId('outfitCode'),
  avatarStage: byId('avatarStage'),
  avatarCanvas: byId('avatarCanvas'),
  avatarFallback: byId('avatarFallback'),
  avatarWeatherHint: byId('avatarWeatherHint'),
  avatarSlots: byId('avatarSlots'),
};

const savedMode = localStorage.getItem('weather-street-mode');
const state = {
  mode: ['walk', 'car', 'pool'].includes(savedMode) ? savedMode : 'walk',
  weather: null,
  liveWeather: null,
  timeline: null,
  air: null,
  landscape: null,
  weatherLocation: null,
  weatherFetchedAt: 0,
  weatherRequest: 0,
  backgroundRefreshPending: false,
  outfits: new Map(),
  rules: [],
  installPrompt: null,
  avatarItems: [],
  avatarRenderer: null,
};

function avatarItemKind(label, zone = '') {
  const text = label.toLowerCase();
  if (/бальзам/.test(text)) return 'lipBalm';
  if (/трусы/.test(text)) return 'underwear';
  if (/термобель/.test(text)) return zone === 'low' ? 'thermalBottom' : 'thermalTop';
  if (/футболка/.test(text)) return 'tee';
  if (/рубашка/.test(text)) return text.includes('коротк') ? 'shortShirt' : 'longShirt';
  if (/свитшот/.test(text)) return 'sweatshirt';
  if (/худи|кофта/.test(text)) return 'hoodie';
  if (/летняя куртк/.test(text)) return 'lightJacket';
  if (/весенне.?осенняя куртк|обычный пуховик/.test(text)) return 'midJacket';
  if (/зимняя куртк/.test(text)) return 'winterJacket';
  if (/куртк|пуховик/.test(text)) return 'midJacket';
  if (/тонк.*джинс/.test(text)) return 'thinJeans';
  if (/толст.*джинс/.test(text)) return 'thickJeans';
  if (/джинс/.test(text)) return 'jeans';
  if (/шорт/.test(text)) return 'shorts';
  if (/спортивные штаны|спорт\. штаны/.test(text)) return 'sportsPants';
  if (/штаны/.test(text)) return 'sportsPants';
  if (/кепка/.test(text)) return 'cap';
  if (/тонкая шапка/.test(text)) return 'thinHat';
  if (/толстая шапка/.test(text)) return 'thickHat';
  if (/шапка/.test(text)) return 'thinHat';
  if (/снуд/.test(text)) return 'scarf';
  if (/тонкие перчат/.test(text)) return 'thinGloves';
  if (/толстые перчат/.test(text)) return 'thickGloves';
  if (/перчат/.test(text)) return 'thinGloves';
  if (/шип/.test(text)) return 'spikes';
  if (/сапог/.test(text)) return 'boots';
  if (/непромокаемые кроссов/.test(text)) return 'waterproofShoes';
  if (/кроссов/.test(text)) return 'shoes';
  if (/короткие носки/.test(text)) return 'shortSocks';
  if (/носк/.test(text)) return 'longSocks';
  return 'other';
}

function updateAvatarVisual() {
  // Lip balm is a checklist item and has no 3D asset.
  state.avatarRenderer?.setItems(state.avatarItems.filter(item => item.kind !== 'lipBalm'));
  const underwear = state.avatarItems.find((item) => item.kind === 'underwear');
  // When the outfit has no underwear slot, the built-in boxer texture must
  // still be covered by the skin-tone material.
  state.avatarRenderer?.setUnderwearState(underwear?.worn ?? false);
}

function renderAvatarWardrobe(items) {
  const previousWorn = new Map(state.avatarItems.map(item => [item.kind, item.worn]));
  const parsedItems = items.map(item => ({ ...item, worn: previousWorn.get(item.kind) ?? false })).sort(compareWardrobeLayers);
  const oldScroll = ui.avatarSlots.scrollTop;
  state.avatarItems = parsedItems;

  ui.avatarSlots.replaceChildren();
  const slots = new Map();
  const alternatives = [
    ['thinJeans', 'thickJeans', 'shorts', 'jeans'], ['sportsPants', 'thinJeans', 'shorts', 'jeans'],
    ['shortShirt', 'longShirt'], ['lightJacket', 'midJacket', 'winterJacket'],
    ['thinHat', 'thickHat', 'cap'], ['thinGloves', 'thickGloves'],
    ['shortSocks', 'longSocks'], ['shoes', 'waterproofShoes', 'boots'],
  ];
  function syncSlot(item) {
    const slot = slots.get(item);
    if (!slot) return;
    slot.button.classList.toggle('is-worn', item.worn);
    slot.button.setAttribute('aria-pressed', String(item.worn));
    slot.button.setAttribute('aria-label', item.kind === 'lipBalm'
      ? `${item.worn ? 'Снять отметку' : 'Отметить'}: ${item.label}`
      : `${item.worn ? 'Снять' : 'Надеть'}: ${item.label}`);
    slot.mark.textContent = item.worn ? '✓' : '＋';
  }
  const visibleItems = state.avatarItems.filter(item => item.kind !== 'small' && item.kind !== 'other');
  ui.avatarSlots.style.setProperty('--slot-rows', String(Math.max(1, Math.ceil(visibleItems.length / 2))));
  visibleItems.forEach((item, slotIndex) => {
    const button = document.createElement('button');
    button.className = item.worn ? 'avatar-slot is-worn' : 'avatar-slot';
    button.type = 'button';
    button.title = item.label;
    const icon = document.createElement('span');
    icon.className = 'avatar-slot-icon';
    icon.dataset.kind = item.kind;
    icon.setAttribute('aria-hidden', 'true');
    icon.innerHTML = avatarItemIcon(item);
    const name = document.createElement('span');
    name.className = 'avatar-slot-name';
    name.textContent = item.label;
    const stateMark = document.createElement('span');
    stateMark.className = 'avatar-slot-state';
    stateMark.textContent = item.worn ? '✓' : '＋';
    button.append(icon, name, stateMark);
    button.setAttribute('aria-pressed', String(item.worn));
    button.setAttribute('aria-label', item.kind === 'lipBalm'
      ? `${item.worn ? 'Снять отметку' : 'Отметить'}: ${item.label}`
      : `${item.worn ? 'Снять' : 'Надеть'}: ${item.label}`);
    slots.set(item, { button, mark: stateMark });
    button.addEventListener('click', () => {
      item.worn = !item.worn;
      if (item.worn) for (const other of state.avatarItems) {
        if (other !== item && alternatives.some(group => group.includes(item.kind) && group.includes(other.kind))) {
          other.worn = false;
          syncSlot(other);
        }
      }
      syncSlot(item);
      updateAvatarVisual();
    });
    const position = wardrobeSlotPosition(slotIndex, visibleItems.length);
    button.style.gridColumn = position.column === 'left' ? '1' : '3';
    button.style.gridRow = String(position.row);
    button.classList.toggle('avatar-slot-right', position.column === 'right');
    ui.avatarSlots.append(button);
  });
  ui.avatarSlots.scrollTop = oldScroll;
  updateAvatarVisual();
}

function avatarItemIcon(item) {
  const shape = d => `<path class="slot-icon-fill" d="${d}"/>`;
  const line = d => `<path d="${d}"/>`;
  const tee = 'M8 4 3 7 1.8 12 6 14l1-3v9h10v-9l1 3 4.2-2L21 7 16 4c-1 3-7 3-8 0Z';
  const sleeve = 'M8 4 4 6 1.5 17 5 18l2-7v9h10v-9l2 7 3.5-1L20 6 16 4c-1 3-7 3-8 0Z';
  const shirt = 'M8 4 4 6 1.5 17 5 18l2-7v9h10v-9l2 7 3.5-1L20 6 16 4 12 6Z';
  const jacket = 'M8 4 4 6 1.5 18 5 19l2-8v10h10V11l2 8 3.5-1L20 6 16 4 12 5Z';
  const pants = 'M7 3h10l1 18h-5l-1-12-1 12H6Z';
  const socks = 'M10 3h7v10l-5 6c-2 2-5 2-7 0l-2-2 2-3 3 1 2-3Z';
  const shoe = 'M3 11 7 9l4 4 5 2 4 1c2 1 2 3 1 4H3c-1 0-2-2-1-4Z';
  const hat = 'M4 15c0-7 3-11 8-11s8 4 8 11l1 1v4H3v-4Z';
  const glove = 'M8 21 4 15 2 11c-1-2 1-3 2-2l3 3V5c0-2 3-2 3 0v5-7c0-2 3-2 3 0v7-6c0-2 3-2 3 0v7-4c0-2 3-2 3 0v8l-4 6Z';
  const icons = {
    lipBalm: shape('M8 11h8v10H8Z M9 11V6l5-4c1 0 2 1 2 3v6Z') + line('M8 15h8M10 19h4'),
    thermalTop: shape(sleeve) + line('M9 8l2 3m4-3-2 3M8 16h8M9 18h6'),
    tee: shape(tee) + line('M9 4c1 2 5 2 6 0'),
    shortShirt: shape(tee) + line('m8 4 4 4 4-4M12 8v12m2-9h2'),
    longShirt: shape(shirt) + line('m8 4 4 4 4-4M12 8v12m2-9h2M2 15l4 1m12 0 4-1'),
    sweatshirt: shape(sleeve) + line('M8 17h8M8 19h8M2 15l4 1m12 0 4-1'),
    hoodie: shape(jacket) + line('M8 5c-3-4 1-5 4-5s7 1 4 5l-4 3Z M10 8v4m4-4v4m-5 4h6l1 3H8Z'),
    lightJacket: shape(jacket) + line('M12 5v16M8 4l2 4 2-3 2 3 2-4M8 15l2-2m4 0 2 2'),
    midJacket: shape(jacket) + line('M12 5v16M7 10h10M7 13h10M7 16h10M7 19h10M8 4l4 3 4-3'),
    winterJacket: shape('M8 4 4 6 1 18 5 19l2-8v12h10V11l2 8 4-1-3-12-4-2 2-3-3-1H9L6 1Z') + line('M12 5v18M7 10h10M7 14h10M7 18h10'),
    underwear: shape('M3 6h18l-1 6-5 7H9l-5-7Z') + line('M3 9h18M5 12l5 3 2 4m7-7-5 3-2 4'),
    thermalBottom: shape(pants) + line('M7 6h10M8 10l1 8m7-8-1 8'),
    sportsPants: shape(pants) + line('M7 6h10M8 7 7 19m9-12 1 12M10 6l2 3 2-3'),
    jeans: shape(pants) + line('M7 6h10M9 6l-1 4m7-4 1 4M12 6v4'),
    thinJeans: shape(pants) + line('M7 6h10M9 6l-1 4m7-4 1 4M12 6v4'),
    thickJeans: shape(pants) + line('M7 6h10M9 6l-1 4m7-4 1 4M12 6v4M6 18h5m2 0h5'),
    shorts: shape('M6 4h12l2 13h-7l-1-6-1 6H4Z') + line('M6 7h12M8 7l-1 4m9-4 1 4'),
    longSocks: shape(socks) + line('M10 6h7M10 9h7'),
    shortSocks: shape('M10 9h7v5l-5 5c-2 2-5 2-7 0l-2-2 2-3 3 1 2-3Z') + line('M10 11h7'),
    shoes: shape(shoe) + line('M2 18h20M8 11l3-1m-1 3 3-1m-1 3 3-1'),
    waterproofShoes: shape(shoe) + line('M2 18h20M8 11l3-1m-1 3 3-1') + shape('M17 2l4 2v3c0 3-2 5-4 6-2-1-4-3-4-6V4Z') + line('m15 7 2 2 3-4'),
    boots: shape('M5 3h9l-1 9 6 3 3 2v3H2v-5l3-4Z') + line('M2 18h20M6 6h7m-6 3h6m-5 3 5-1'),
    cap: shape('M3 14c0-6 4-10 10-10 5 0 8 4 8 10l-6 2-12-2Z') + line('M3 14 1 17c5 2 11 2 15-1M13 4c-3 3-4 6-4 10'),
    thinHat: shape(hat) + line('M3 16h18'),
    thickHat: shape(hat) + line('M3 15h18M6 16v3m3-3v3m3-3v3m3-3v3m3-3v3M8 7l-1 6m5-8v8m4-6 1 6'),
    scarf: shape('M5 6c4-3 10-3 14 0l2 8c-5 5-13 5-18 0Z') + line('M5 8c4 4 10 4 14 0M4 13c5 3 11 3 16 0'),
    thinGloves: shape(glove) + line('M8 18h8'),
    thickGloves: shape(glove) + line('M7 17h10m-9 2h8M9 13l2 2m2-3 2 2'),
    spikes: shape('M3 9c3-4 15-4 18 0v5c-3 4-15 4-18 0Z') + line('M4 13c5 3 11 3 16 0m-14 3 1 5 3-4m4 0 3 4 1-5'),
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[item.kind] || line('M5 12h14M12 5v14')}</svg>`;
}

function avatarItemShortName(item) {
  const names = {
    underwear: 'Трусы', lipBalm: 'Бальзам для губ', thermalTop: 'Термоверх', thermalBottom: 'Термониз', tee: 'Футболка',
    shortShirt: 'Короткая рубашка', longShirt: 'Длинная рубашка', shirt: 'Рубашка', sweatshirt: 'Свитшот',
    hoodie: 'Худи', lightJacket: 'Лёгкая куртка', midJacket: 'Пуховик', winterJacket: 'Зимняя куртка',
    jeans: 'Джинсы', thinJeans: 'Тонкие джинсы', thickJeans: 'Толстые джинсы', sportsPants: 'Спорт. штаны', shorts: 'Шорты',
    shortSocks: 'Короткие носки', longSocks: 'Длинные носки', cap: 'Кепка', thinHat: 'Тонкая шапка', thickHat: 'Толстая шапка',
    scarf: 'Снуд', thinGloves: 'Тонкие перчатки', thickGloves: 'Толстые перчатки', spikes: 'Шипы',
  };
  if (item.kind === 'shoes') return 'Кроссовки';
  if (item.kind === 'waterproofShoes') return 'Непром. кроссовки';
  if (item.kind === 'boots') return 'Сапоги';
  return names[item.kind] || item.label;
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

function allWardrobeItems() {
  const entries = [
    ['Трусы', 'low'], ['Термобельё низ', 'low'], ['Спортивные штаны', 'low'],
    ['Тонкие джинсы', 'low'], ['Толстые джинсы', 'low'], ['Шорты', 'low'],
    ['Термобельё верх', 'top'], ['Футболка', 'top'], ['Рубашка с коротким рукавом', 'top'],
    ['Рубашка с длинным рукавом', 'top'], ['Свитшот', 'top'], ['Кофта/худи', 'top'],
    ['Длинные носки', 'low'], ['Короткие носки', 'low'], ['Кроссовки', 'low'],
    ['Непромокаемые кроссовки', 'low'], ['Сапоги', 'low'], ['Кепка', 'top'],
    ['Снуд', 'top'], ['Тонкая шапка', 'top'], ['Толстая шапка', 'top'],
    ['Тонкие перчатки', 'top'], ['Толстые перчатки', 'top'], ['Летняя куртка', 'top'],
    ['Весенне-осенняя куртка', 'top'], ['Зимняя куртка', 'top'], ['Шипы', 'low'], ['Бальзам для губ', 'top'],
  ];
  return entries.map(([label, zone]) => ({ label, zone, kind: avatarItemKind(label, zone), worn: false })).sort(compareWardrobeLayers);
}

// Fill the left column from top to bottom, then the right column.
function wardrobeSlotPosition(index, count) {
  const leftCount = Math.ceil(count / 2);
  return index < leftCount
    ? { column: 'left', row: index + 1 }
    : { column: 'right', row: index - leftCount + 1 };
}

// Order inner layers first, then gloves, jackets, spikes and footwear.
function compareWardrobeLayers(a, b) {
  const order = [
    'shortSocks', 'longSocks',
    'underwear', 'thermalBottom', 'sportsPants', 'shorts', 'thinJeans', 'thickJeans', 'jeans',
    'thermalTop', 'tee', 'shortShirt', 'longShirt', 'sweatshirt', 'hoodie',
    'scarf', 'thinHat', 'thickHat', 'cap', 'lipBalm', 'thinGloves', 'thickGloves',
    'lightJacket', 'midJacket', 'winterJacket',
    'spikes', 'shoes', 'waterproofShoes', 'boots',
  ];
  const rank = kind => order.includes(kind) ? order.indexOf(kind) : order.length;
  return rank(a.kind) - rank(b.kind);
}

function renderWeatherWardrobe(outfitText, temperature, conditions) {
  const catalog = allWardrobeItems();
  const selected = new Set();
  const normalizeNumber = value => Number(value.replace(/[−–]/g, '-'));
  const range = /при\s+([+−–-]?\d+)\s*(?:…|\.\.\.|–)\s*([+−–-]?\d+)\s*°/i;
  let text = outfitText.toLowerCase();
  // The car row may mention an extra layer for a long walk after parking.
  text = text.split('.').filter(sentence => !sentence.includes('если до места')).join('.');
  // Some rows refer to another outfit by its code.
  text = text.replace(/как\s+([wc]\d+)/gi, (match, code) => {
    for (const row of state.outfits.values()) {
      if (row.комплект_пешком_код.toLowerCase() === code) return row.комплект_пешком_полный.toLowerCase();
      if (row.комплект_авто_код.toLowerCase() === code) return row.комплект_авто_полный.toLowerCase();
    }
    return match;
  });
  const patterns = {
    underwear: /трус/,
    lipBalm: /бальзам/,
    thermalTop: /термобель[её]\s+с длинным рукавом/,
    thermalBottom: /термобель[её]/,
    sportsPants: /спортивн[а-яё]*\s+штан/,
    thinJeans: /тонк[а-яё]*\s+джинс/,
    thickJeans: /толст[а-яё]*\s+джинс/,
    shorts: /шорт/,
    tee: /футболк/,
    shortShirt: /рубашк[а-яё]*\s+с коротк[а-яё]*\s+рукав/,
    longShirt: /рубашк[а-яё]*\s+с длинн[а-яё]*\s+рукав/,
    sweatshirt: /свитшот/,
    hoodie: /худи|кофта/,
    lightJacket: /летн[а-яё]*\s+куртк/,
    midJacket: /весенне[-–]осенн[а-яё]*\s+куртк|пуховик/,
    winterJacket: /зимн[а-яё]*\s+куртк/,
    shortSocks: /коротк[а-яё]*\s+носк/,
    longSocks: /длинн[а-яё]*\s+носк/,
    shoes: /кроссов/,
    boots: /сапог/,
    cap: /кепк/,
    thinHat: /тонк[а-яё]*\s+шапк/,
    thickHat: /толст[а-яё]*\s+шапк/,
    scarf: /снуд/,
    thinGloves: /перчат/,
    thickGloves: /толст[а-яё]*\s+перчат/,
    spikes: /шип/,
  };
  for (const clause of text.split(/[;,.]/).map(part => part.trim()).filter(Boolean)) {
    if (/если до места|по ощущениям/.test(clause)) continue;
    const interval = clause.match(range);
    if (interval && (temperature < normalizeNumber(interval[1]) || temperature > normalizeNumber(interval[2]))) continue;
    const below = clause.match(/температур[а-яё]*\s+ниже\s+([+−–-]?\d+)\s*°/);
    if (below && temperature >= normalizeNumber(below[1])) continue;
    if (/при сильном холоде/.test(clause) && temperature > -5) continue;
    if (/на солнце/.test(clause) && !['clearsky_day', 'fair_day'].includes(conditions.symbolCode)) continue;
    if (/при сухой погоде/.test(clause) && (conditions.wet || conditions.snow)) continue;
    for (const [kind, pattern] of Object.entries(patterns)) {
      if (!pattern.test(clause)) continue;
      if (kind === 'thermalBottom' && patterns.thermalTop.test(clause)) continue;
      if (kind === 'shoes' && /непромокаем[а-яё]*\s+кроссов/.test(clause)) continue;
      if (kind === 'thinGloves' && patterns.thickGloves.test(clause)) continue;
      selected.add(kind);
    }
  }
  // The table's footwear rules override the dry-weather footwear.
  if (/^W[1-5]$/.test(conditions.walkCode || '')) {
    selected.add('scarf');
    if (!['thinHat', 'thickHat', 'cap'].some(kind => selected.has(kind))) selected.add('thinHat');
    if (!['thinGloves', 'thickGloves'].some(kind => selected.has(kind))) selected.add('thinGloves');
  }
  if (conditions.ice || conditions.snow || conditions.wet) {
    selected.delete('shoes');
    selected.delete('shortSocks');
    selected.add(temperature <= 0 ? 'boots' : 'waterproofShoes');
    selected.add('longSocks');
    if (conditions.ice) selected.add('spikes');
  }
  // Underwear follows the travel mode and the innermost lower-body layer.
  // Jeans over thermals or sports trousers do not touch the skin.
  const mode = conditions.mode || state.mode || 'walk';
  if (mode === 'pool') {
    if (selected.has('shorts')) {
      for (const kind of ['thermalBottom', 'sportsPants', 'thinJeans', 'thickJeans', 'jeans']) selected.delete(kind);
    } else if (['thinJeans', 'thickJeans', 'jeans'].some(kind => selected.has(kind))) {
      for (const kind of ['thinJeans', 'thickJeans', 'jeans']) selected.delete(kind);
      selected.add('sportsPants');
    }
  }
  if (mode !== 'walk') selected.delete('spikes');
  const jeans = ['thinJeans', 'thickJeans', 'jeans'].some(kind => selected.has(kind));
  const innerLayer = ['thermalBottom', 'sportsPants', 'shorts'].some(kind => selected.has(kind));
  if (mode === 'walk' || ((mode === 'car' || mode === 'pool') && jeans && !innerLayer)) selected.add('underwear');
  else selected.delete('underwear');
  const items = catalog.filter(item => selected.has(item.kind));
  if (state.avatarItems.map(item => item.kind).join() !== items.map(item => item.kind).join()) {
    renderAvatarWardrobe(items);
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
  if (code.includes('freezingrain')) return 'Замерзающий дождь или морось';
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
  if (code.includes('freezingrain')) return '🌧️';
  if (code.includes('sleet')) return '🌨️';
  if (code.includes('snow')) return '❄️';
  if (code.includes('rain')) return '🌧️';
  if (code.includes('fog')) return '🌫️';
  if (code.includes('partlycloudy')) return '⛅';
  if (code.includes('cloudy')) return '☁️';
  if (code.includes('clearsky') || code.includes('fair')) return '☀️';
  return '🌤️';
}

function optionalWeatherNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function detectOutdoorConditions(current = {}, hourly = {}) {
  return WeatherTools.outdoorConditions(current, hourly);
}

function openMeteoSymbol(code) {
  if ([0].includes(code)) return 'clearsky_day';
  if ([1].includes(code)) return 'fair_day';
  if ([2].includes(code)) return 'partlycloudy_day';
  if ([3].includes(code)) return 'cloudy';
  if ([45, 48].includes(code)) return 'fog';
  if ([51, 53, 55, 61, 63, 80, 81].includes(code)) return 'lightrain';
  if ([65, 82].includes(code)) return 'rain';
  if ([56, 57, 66, 67].includes(code)) return 'freezingrain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'snow';
  if ([95, 96, 97, 99].includes(code)) return 'thunderstorm';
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
  ui.refresh.hidden = false;
  const isGeo = !weather.demo && state.weatherLocation?.source === 'geo';
  ui.weatherEyebrow.textContent = isGeo ? 'ПОГОДА РЯДОМ С ВАМИ' : 'ПОГОДА';
  ui.geo.hidden = weather.demo || isGeo;
  ui.weatherTitle.textContent = weather.demo ? 'Предпросмотр' : (weather.placeLabel || 'Погода по геопозиции');
  ui.weatherIcon.textContent = weatherEmoji(weather.symbolCode);
  ui.temperature.textContent = temperatureLabel(weather.temperatureC);
  ui.summary.textContent = weatherDescription(weather.symbolCode);
  ui.feelsLike.textContent = weather.apparentC == null ? '' : `Ощущается как ${temperatureLabel(weather.apparentC)}`;
  ui.wind.textContent = `${Math.round(weather.windKmh)} км/ч`;
  ui.gust.textContent = weather.gustKmh == null ? 'нет данных' : `${Math.round(weather.gustKmh)} км/ч`;
  ui.precip.textContent = weather.precipitationMm == null ? '—' : `${Number(weather.precipitationMm).toLocaleString('ru-RU', { maximumFractionDigits: 1 })} мм`;
  const validAt = weather.validAt || weather.updatedAt;
  const updated = Number.isFinite(validAt) ? `Погодные условия на ${WeatherTools.localDisplay(validAt, weather.timezone)}` : validAt ? `Погодные условия на ${formatTime(validAt)}` : '';
  ui.updated.textContent = `${weather.demo ? 'Демо-данные, не текущая погода' : updated}`;
  renderOutdoorConditions(weather.conditions, weather.demo, weather.stale);
  renderWeatherExtras(weather);
  state.landscape?.setWeather(weather);
  renderRecommendation();
}

function renderOutdoorConditions(conditions) {
  ui.outdoorConditions.hidden = !conditions;
  if (!conditions) return;
  ui.rainCondition.textContent = conditions.raining ? 'Дождь идёт' : conditions.wet ? 'Недавно был дождь' : 'Дождя нет';
  ui.snowCondition.textContent = conditions.snowing ? 'Снег идёт' : conditions.snowOnGround ? 'Снег на земле' : 'Снега нет';
  const iceLabels = { high: 'Есть признаки гололёда', possible: 'Возможен гололёд', low: 'Признаков гололёда нет', unknown: 'Гололёд: нет данных' };
  ui.iceCondition.textContent = iceLabels[conditions.iceRisk];
  ui.iceCondition.dataset.risk = conditions.iceRisk;
  ui.iceCondition.title = conditions.reason + ' Оценка по погодной модели, состояние тротуара неизвестно.';
  ui.rainCondition.dataset.active = String(conditions.wet);
  ui.snowCondition.dataset.active = String(conditions.snow);
}

const weatherVariables = [
  'temperature_2m', 'apparent_temperature', 'precipitation', 'rain', 'showers', 'snowfall',
  'snow_depth', 'soil_temperature_0cm', 'dew_point_2m', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m',
  'wind_direction_10m', 'relative_humidity_2m', 'cloud_cover', 'uv_index', 'is_day',
].join(',');

function makeWeather(record, timeline, placeLabel, demo = false) {
  const number = optionalWeatherNumber;
  const stamp = WeatherTools.localStamp(record.time, timeline.timezone);
  const snowDepth = WeatherTools.estimatedSnowDepth(record, timeline.hourly);
  const current = { ...record, snow_depth: snowDepth, time: stamp };
  return {
    temperatureC: number(record.temperature_2m), apparentC: number(record.apparent_temperature),
    windKmh: number(record.wind_speed_10m), gustKmh: number(record.wind_gusts_10m),
    precipitationMm: number(record.precipitation), windDirection: number(record.wind_direction_10m),
    cloudCover: number(record.cloud_cover), humidity: number(record.relative_humidity_2m),
    uv: number(record.uv_index), isDay: number(record.is_day), snowDepth,
    snowing: (number(record.snowfall) || 0) > 0 || [71, 73, 75, 77, 85, 86].includes(record.weather_code),
    rain: (number(record.rain) || 0) + (number(record.showers) || 0),
    code: number(record.weather_code), symbolCode: openMeteoSymbol(record.weather_code),
    conditions: detectOutdoorConditions({ ...current, time: record.time }, timeline.hourly),
    validAt: record.time, timezone: timeline.timezone, localHour: Number(stamp.slice(11, 13)),
    precipitationMinutes: number(record.interval) ? Number(record.interval) / 60 : 60,
    placeLabel, demo, raw: record,
  };
}

function directionLabel(degrees) {
  if (degrees == null) return '—';
  const names = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
  return names[Math.round(degrees / 45) % 8] + ' · ' + Math.round(degrees) + '°';
}

function renderWeatherExtras(weather) {
  const percent = n => n == null ? '—' : Math.round(n) + '%';
  ui.cloud.textContent = percent(weather.cloudCover);
  ui.humidity.textContent = percent(weather.humidity);
  const uvBand = weather.uv == null ? '' : weather.uv < 3 ? 'низкий' : weather.uv < 6 ? 'умеренный' :
    weather.uv < 8 ? 'высокий' : weather.uv < 11 ? 'очень высокий' : 'экстремальный';
  ui.uv.textContent = weather.uv == null ? '—' : weather.uv.toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + ' · ' + uvBand;
  ui.precipLabel.textContent = 'Осадки за ' + Math.round(weather.precipitationMinutes) + ' мин';
  ui.direction.textContent = directionLabel(weather.windDirection);
  const air = state.timeline?.offset ? state.air?.byTime.get(weather.validAt) : state.air?.current;
  const aqi = optionalWeatherNumber(air?.european_aqi);
  const bands = ['Хорошее', 'Приемлемое', 'Умеренное', 'Плохое', 'Очень плохое', 'Чрезвычайно плохое'];
  const index = aqi == null ? -1 : aqi <= 20 ? 0 : aqi <= 40 ? 1 : aqi <= 60 ? 2 : aqi <= 80 ? 3 : aqi <= 100 ? 4 : 5;
  ui.airQuality.textContent = index < 0 ? 'Нет данных' : bands[index];
  ui.airBreakdown.textContent = WeatherTools.airExplanation(air);
}

function renderPool() {
  if (!state.weather || !state.timeline) return;
  const timeline = state.timeline;
  const selected = timeline.offset !== 0;
  const result = WeatherTools.poolPeriods(state.weather.raw, timeline.hourly, timeline.nowIndex + timeline.offset, timeline.timezone);
  const status = result.now.status;
  ui.poolResult.dataset.status = status;
  const labels = selected
    ? { dangerous: 'На выбранное время опасно · гроза', closed: 'В это время бассейн закрыт',
      comfortable: 'Подходит для плавания', uncomfortable: 'На выбранное время некомфортно', unknown: 'Недостаточно данных' }
    : { dangerous: 'Сейчас опасно · гроза', closed: 'Бассейн сейчас закрыт',
      comfortable: 'Сейчас подходит для плавания', uncomfortable: 'Сейчас некомфортно', unknown: 'Недостаточно данных' };
  const raw = state.weather.raw;
  const issue = WeatherTools.poolIssue(raw, state.weather.validAt, timeline.timezone);
  ui.poolResult.textContent = labels[status];
  const values = [raw.temperature_2m, raw.wind_speed_10m, raw.wind_gusts_10m];
  const limit = key => status === 'uncomfortable' && key in issue.values && issue.limits?.[key] != null
    ? ' (норма до ' + issue.limits[key] + ' км/ч)' : '';
  ui.poolDetail.textContent = values.every(v => optionalWeatherNumber(v) !== null)
    ? 'Воздух ' + temperatureLabel(raw.temperature_2m) + ' · ветер ' + Math.round(raw.wind_speed_10m) +
      ' км/ч' + limit('wind') + ' · порывы ' + Math.round(raw.wind_gusts_10m) + ' км/ч' + limit('gust')
    : 'Нет полного набора температуры, ветра и порывов.';
  if (status === 'unknown') {
    ui.poolDetail.textContent = WeatherTools.poolIssueText(issue) + ' · ' + ui.poolDetail.textContent;
  }
  ui.poolNext.replaceChildren();
  const appendIssue = segment => {
    const row = document.createElement('span'); row.className = 'pool-entry pool-entry--' + segment.kind;
    const time = document.createElement('span'); time.className = 'pool-entry-time';
    time.textContent = WeatherTools.poolRangeLabel(segment.start, segment.end, timeline.timezone);
    const reason = document.createElement('span'); reason.className = 'pool-entry-reason';
    reason.textContent = segment.text;
    row.append(time, reason); ui.poolNext.append(row);
  };
  if (!result.periods.length) {
    ui.poolNext.textContent = 'В доступном прогнозе подходящих периодов нет.';
    const segments = (result.gaps || []).flatMap(gap => gap.segments);
    const relevant = segments.filter(item => item.kind !== 'closed');
    for (const segment of (relevant.length ? relevant : segments)) appendIssue(segment);
  } else {
    for (const [index, period] of result.periods.entries()) {
      const gap = result.gaps?.find(item => item.end === period.start);
      if (gap) {
        for (const segment of gap.segments.filter(item => item.kind === 'weather')) appendIssue(segment);
      }
      const parts = WeatherTools.poolPeriodParts(period, timeline.timezone, timeline.sunsets, timeline.sunrises);
      const row = document.createElement('span');
      row.className = 'pool-period-row pool-entry pool-entry--good';
      const day = document.createElement('span');
      day.className = 'pool-period-day';
      day.textContent = parts.day;
      const range = document.createElement('span');
      range.textContent = parts.range;
      if (period.ongoing) range.title = selected ? 'Выбранное время входит в период' : 'Период идёт сейчас';
      const sunset = document.createElement('span');
      sunset.className = 'pool-period-sunset';
      sunset.title = parts.sunset ? 'Закат в этот день: ' + parts.sunset : 'Время заката недоступно';
      sunset.setAttribute('aria-label', sunset.title);
      sunset.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M2 17h20M6 17a6 6 0 0 1 12 0M12 3v4M3.5 9l2.5 2M20.5 9 18 11M5 21h14"/></svg>';
      sunset.append(document.createTextNode(parts.sunset || '—'));
      const sunrise = document.createElement('span'); sunrise.className = 'pool-period-sunrise';
      sunrise.title = parts.sunrise ? 'Рассвет в этот день: ' + parts.sunrise : 'Время рассвета недоступно';
      sunrise.setAttribute('aria-label', sunrise.title);
      sunrise.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M2 17h20M6 17a6 6 0 0 1 12 0M12 2v7m-3-4 3-3 3 3M3.5 9l2.5 2M20.5 9 18 11M5 21h14"/></svg>';
      sunrise.append(document.createTextNode(parts.sunrise || '—'));
      const main = document.createElement('span'); main.className = 'pool-period-main'; main.append(day, range);
      const sunTimes = document.createElement('span'); sunTimes.className = 'pool-sun-times'; sunTimes.append(sunrise, sunset);
      row.setAttribute('aria-label', 'Подходит для плавания');
      row.append(main, sunTimes);
      ui.poolNext.append(row);
    }
  }
  if (status === 'closed') {
    ui.poolResult.dataset.status = 'closed';
    const hours = result.now.hours;
    ui.poolDetail.textContent = (selected ? 'В этот день работает с ' : 'Сегодня работает с ') + hours.start + ':00 до ' + hours.end + ':00.';
  }
}

function selectWeatherHour(offset) {
  const timeline = state.timeline;
  if (!timeline) return;
  const min = Math.max(-24, -timeline.nowIndex);
  const max = Math.min(72, timeline.hourly.time.length - 1 - timeline.nowIndex);
  timeline.offset = Math.max(min, Math.min(max, Math.round(offset)));
  const i = timeline.nowIndex + timeline.offset;
  if (timeline.offset === 0) state.weather = state.liveWeather;
  else {
    const record = WeatherTools.hourlyRecord(timeline.hourly, i, timeline.timezone);
    if (!record || record.temperature_2m == null || record.wind_speed_10m == null) return;
    record.time = timeline.hourly.time[i];
    state.weather = makeWeather(record, timeline, state.liveWeather.placeLabel, state.liveWeather.demo);
  }
  ui.timelineRange.value = String(timeline.offset);
  ui.timelineNow.disabled = timeline.offset === 0;
  clearTimelineConfirmation();
  const rangeMin = Number(ui.timelineRange.min), rangeMax = Number(ui.timelineRange.max);
  const nowFraction = rangeMax > rangeMin ? (0 - rangeMin) / (rangeMax - rangeMin) : 0;
  ui.timeline.style.setProperty('--now-position', 'calc(' + (nowFraction * 100) + '% + ' + (8 - 16 * nowFraction) + 'px)');
  ui.timelineTime.textContent = timeline.offset === 0 ? 'Сейчас · ' + WeatherTools.localDisplay(state.liveWeather.validAt, timeline.timezone)
    : WeatherTools.localDisplay(state.weather.validAt, timeline.timezone) + ' · ' + (timeline.offset > 0 ? '+' : '') + timeline.offset + ' ч';
  ui.timelineRange.setAttribute('aria-valuetext', ui.timelineTime.textContent);
  const selectedPool = WeatherTools.poolStatusAt(state.weather.raw, state.weather.validAt, timeline.timezone).status;
  const poolLabels = { dangerous: 'опасно, гроза', closed: 'закрыт', comfortable: 'подходит для плавания',
    uncomfortable: 'некомфортно', unknown: 'недостаточно данных' };
  const poolLabel = poolLabels[selectedPool] || WeatherTools.poolIssueText(
    WeatherTools.poolIssue(state.weather.raw, state.weather.validAt, timeline.timezone));
  ui.timelineCaption.textContent = (timeline.offset < 0 ? 'Прошлая модельная оценка' : timeline.offset > 0 ? 'Прогноз' : 'Текущие условия') +
    ' · время выбранной локации · бассейн: ' + poolLabel;
  renderWeather();
  renderPool();
}

function footwearNote(effectiveTemp, isWet, isSnow, hasIce) {
  const notes = [];
  if (hasIce) {
    const footwearRule = getRule('Обувь и гололёд', 'Гололёд');
    notes.push(effectiveTemp <= 0
      ? 'При риске гололёда: сапоги, длинные тёплые носки и шипы.'
      : 'При риске гололёда: непромокаемые кроссовки, длинные носки и шипы.');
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
  ui.outfitToggle.hidden = !(weather && ready);
  ui.clothingTemperature.hidden = !(weather && ready);
  ui.airTemperature.hidden = !weather;
  if (weather) ui.airTemp.textContent = temperatureLabel(weather.temperatureC);
  if (!weather || !ready) return;

  const isSnow = Boolean(weather.conditions?.snow);
  const isWet = Boolean(weather.conditions?.wet);
  const hasIce = Boolean(weather.conditions?.ice);
  const wind = meanWindAdjustment(weather.windKmh, weather.temperatureC, state.mode);
  const isSnowing = Boolean(weather.conditions?.snowing);
  const isWetSnow = isSnowing && weather.temperatureC >= -1;
  const precip = precipitationAdjustment(weather.temperatureC, state.mode, isWet, isSnowing, isWetSnow);
  const effectiveTemp = Math.max(-33, Math.min(43, Math.floor(weather.temperatureC - wind - precip)));
  const outfit = state.outfits.get(effectiveTemp);
  const baseCode = state.mode === 'walk' ? outfit.комплект_пешком_код : outfit.комплект_авто_код;
  const modeCode = state.mode === 'pool' ? baseCode.replace(/^C/, 'P') : baseCode;
  const outfitText = state.mode === 'walk' ? outfit.комплект_пешком_полный : outfit.комплект_авто_полный;
  ui.avatarWeatherHint.hidden = true;
  renderWeatherWardrobe(outfitText, effectiveTemp, {
    wet: isWet, snow: isSnow, ice: hasIce, symbolCode: weather.symbolCode,
    mode: state.mode,
    walkCode: state.mode === 'walk' ? modeCode : '',
  });
  ui.adjustedTemp.textContent = temperatureLabel(effectiveTemp);
  ui.outfitCode.textContent = modeCode;

  const adjustments = [];
  if (wind > 0) adjustments.push(`ветер −${wind}°`);
  if (precip > 0) adjustments.push(`${isSnow ? 'снег/слякоть' : 'мокрая погода'} −${precip}°`);
  ui.adjustmentSummary.textContent = adjustments.length
    ? `Воздух ${temperatureLabel(weather.temperatureC, 1)} · поправки: ${adjustments.join(' · ')}`
    : `Воздух ${temperatureLabel(weather.temperatureC, 1)} · дополнительных поправок нет`;

}

async function loadAirQuality(latitude, longitude, request) {
  const fields = ['european_aqi', 'european_aqi_pm2_5', 'european_aqi_pm10',
    'european_aqi_nitrogen_dioxide', 'european_aqi_ozone', 'european_aqi_sulphur_dioxide',
    'pm2_5', 'pm10', 'nitrogen_dioxide', 'ozone', 'sulphur_dioxide'].join(',');
  const params = new URLSearchParams({
    latitude: Number(latitude).toFixed(4), longitude: Number(longitude).toFixed(4),
    current: fields, hourly: fields, past_hours: '26', forecast_hours: '73', timeformat: 'unixtime', timezone: 'auto',
  });
  try {
    const response = await fetch('https://air-quality-api.open-meteo.com/v1/air-quality?' + params);
    if (!response.ok) throw new Error('Air quality unavailable');
    const data = await response.json();
    if (request !== state.weatherRequest) return;
    const byTime = new Map();
    for (const [i, time] of (data.hourly?.time || []).entries()) {
      const record = {};
      for (const [key, values] of Object.entries(data.hourly)) if (key !== 'time' && Array.isArray(values)) record[key] = values[i];
      byTime.set(time, record);
    }
    state.air = { current: data.current || null, byTime };
  } catch {
    if (request !== state.weatherRequest) return;
    state.air = null;
  }
  if (state.weather) renderWeatherExtras(state.weather);
}

async function resolveCurrentCity(latitude, longitude) {
  // Only use the free client endpoint for a fresh device geolocation fix.
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const params = new URLSearchParams({ latitude: String(latitude), longitude: String(longitude), localityLanguage: 'ru' });
    const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`, { signal: controller.signal });
    if (!response.ok) return '';
    const data = await response.json();
    const city = data.city || data.locality || data.principalSubdivision;
    return [...new Set([city, data.countryName].filter(Boolean))].join(', ');
  } catch {
    return '';
  } finally {
    clearTimeout(timeout);
  }
}

async function loadWeather(latitude, longitude, placeLabel = '', background = false, resolveCity = false) {
  const request = ++state.weatherRequest;
  const cityLookup = resolveCity ? resolveCurrentCity(latitude, longitude) : null;
  if (!background) {
    ui.locate.disabled = true;
    ui.locateLabel.textContent = 'Получаю прогноз…';
    ui.refresh.disabled = true;
    showStatus('Запрашиваю прогноз Open-Meteo для текущих координат…');
  }
  try {
    const params = new URLSearchParams({
      latitude: Number(latitude).toFixed(4),
      longitude: Number(longitude).toFixed(4),
      current: weatherVariables,
      hourly: weatherVariables,
      daily: 'sunrise,sunset',
      past_days: '2',
      forecast_days: '7',
      past_hours: '74',
      forecast_hours: '145',
      timeformat: 'unixtime',
      wind_speed_unit: 'kmh',
      precipitation_unit: 'mm',
      timezone: 'auto',
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.reason || `Open-Meteo ответил с кодом ${response.status}.`);
    const current = data.current || {};
    if (optionalWeatherNumber(current.temperature_2m) === null || optionalWeatherNumber(current.wind_speed_10m) === null) {
      throw new Error('В ответе Open-Meteo нет температуры или скорости ветра.');
    }
    if (request !== state.weatherRequest) return;
    const source = resolveCity ? 'geo' : background ? state.weatherLocation?.source || 'manual' : 'manual';
    state.weatherLocation = { latitude, longitude, placeLabel, source };
    syncAndroidWeatherMonitor();
    if (resolveCity) {
      localStorage.removeItem('weather-street-manual-place');
      showCityForm(false);
    }
    state.weatherFetchedAt = Date.now();
    const oldOffset = background ? state.timeline?.offset || 0 : 0;
    const timezone = data.timezone || 'UTC';
    const hourly = data.hourly;
    const nowIndex = WeatherTools.currentIndex(hourly?.time, current.time);
    if (nowIndex < 0) throw new Error('В ответе нет почасового прогноза.');
    const localHourly = { ...hourly, time: hourly.time.map(t => WeatherTools.localStamp(t, timezone)) };
    state.timeline = { hourly, localHourly, timezone, nowIndex, offset: 0,
      sunsets: WeatherTools.sunsetByDate(data.daily, timezone), sunrises: WeatherTools.sunriseByDate(data.daily, timezone) };
    state.liveWeather = makeWeather(current, state.timeline, placeLabel);
    state.air = null;
    showStatus('');
    ui.timeline.hidden = false;
    ui.timelineRange.min = String(Math.max(-24, -nowIndex));
    ui.timelineRange.max = String(Math.min(72, hourly.time.length - 1 - nowIndex));
    selectWeatherHour(oldOffset);
    loadAirQuality(latitude, longitude, request);
    if (cityLookup) cityLookup.then((label) => {
      if (request !== state.weatherRequest || !state.weatherLocation || !state.weather) return;
      if (!label) {
        ui.weatherTitle.textContent = 'Город не определён';
        return;
      }
      state.weatherLocation.placeLabel = label;
      state.liveWeather.placeLabel = label;
      state.weather.placeLabel = label;
      ui.weatherTitle.textContent = label;
    });
  } catch (error) {
    if (request === state.weatherRequest) {
      if (state.weather) {
        state.weather.stale = true;
        renderOutdoorConditions(state.weather.conditions, state.weather.demo, true);
      }
      showStatus(background ? 'Не удалось обновить погоду. Пока показан последний прогноз.' :
        error.message || 'Не удалось получить прогноз. Проверь, доступен ли Open-Meteo через VPN, и повтори попытку.', true);
    }
  } finally {
    if (!background) {
      ui.locate.disabled = false;
      ui.locateLabel.textContent = 'Определить местоположение';
      ui.refresh.disabled = false;
    }
  }
}

const weatherRefreshInterval = 15 * 60 * 1000;
function refreshWeatherIfDue() {
  if (document.hidden || ui.locate.disabled || state.backgroundRefreshPending || !state.weatherLocation ||
      Date.now() - state.weatherFetchedAt < weatherRefreshInterval) return;
  const { latitude, longitude, placeLabel } = state.weatherLocation;
  state.backgroundRefreshPending = true;
  loadWeather(latitude, longitude, placeLabel, true).finally(() => { state.backgroundRefreshPending = false; });
}
setInterval(refreshWeatherIfDue, weatherRefreshInterval);
document.addEventListener('visibilitychange', refreshWeatherIfDue);

let locationRequestPending = false;
function locationTimeout(promise, ms, code = 'LOCATION_TIMEOUT') {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('Location timeout'), { code })), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
function browserLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject({ code: 'LOCATION_UNAVAILABLE' }); return; }
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 18000, maximumAge: 300000 });
  });
}
async function requestLocation(automatic = false) {
  if (locationRequestPending) return;
  locationRequestPending = true;
  const native = window.WeatherStreetNative?.location;
  let position = null;
  ui.locate.disabled = true;
  try {
    if (native) {
      let status = await locationTimeout(native.getStatus(), 8000);
      if (!status.granted) {
        if (automatic) throw { code: 'PERMISSION_NEEDED' };
        showStatus('Запрашиваю доступ к местоположению…');
        status = await locationTimeout(native.requestAccess(), 90000, 'PERMISSION_TIMEOUT');
        if (!status.granted) throw { code: 'PERMISSION_DENIED' };
      }
      if (!status.servicesEnabled) throw { code: 'LOCATION_DISABLED' };
      showStatus('Определяю местоположение…');
      ui.locateLabel.textContent = 'Определяю местоположение…';
      position = await locationTimeout(native.locate(), 22000);
    } else {
      showStatus('Определяю местоположение…');
      position = await locationTimeout(browserLocation(), 22000);
    }
    if (!Number.isFinite(position?.coords?.latitude) || !Number.isFinite(position?.coords?.longitude)) {
      throw { code: 'LOCATION_UNAVAILABLE' };
    }
  } catch (error) {
    position = null;
    const code = error?.code;
    const message = code === 'PERMISSION_NEEDED' ? 'Нажми «Определить местоположение», чтобы разрешить доступ, или укажи город вручную.'
      : code === 'PERMISSION_DENIED' || code === 1 ? 'Нет доступа к местоположению. Проверь разрешение приложения в настройках устройства.'
      : code === 'LOCATION_DISABLED' ? 'Геолокация устройства выключена. Включи её в настройках или укажи город вручную.'
      : code === 'LOCATION_TIMEOUT' || code === 3 || code === 'PERMISSION_TIMEOUT' ? 'Не удалось получить координаты вовремя. Повтори попытку или укажи город вручную.'
      : 'Местоположение недоступно. Проверь настройки геолокации или укажи город вручную.';
    showStatus(message, true);
    showCityForm(true, false);
  } finally {
    locationRequestPending = false;
    ui.locate.disabled = false;
    ui.locateLabel.textContent = 'Определить местоположение';
  }
  if (position) loadWeather(position.coords.latitude, position.coords.longitude, '', false, true);
}

function showCityForm(show, focus = true) {
  ui.cityForm.hidden = !show;
  ui.cityToggle.textContent = show ? 'Скрыть выбор города' : 'Указать город вручную';
  if (show && focus) ui.cityInput.focus();
}

async function searchCity(event) {
  event.preventDefault();
  const query = ui.cityInput.value.trim();
  if (!query) {
    ui.cityStatus.textContent = 'Введи название города.';
    return;
  }
  ui.citySearch.disabled = true;
  ui.cityResults.replaceChildren();
  ui.cityStatus.textContent = 'Ищу город…';
  try {
    const params = new URLSearchParams({ name: query, count: '6', language: 'ru', format: 'json' });
    const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { headers: { Accept: 'application/json' } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.reason || `Сервис поиска ответил с кодом ${response.status}.`);
    const results = Array.isArray(data.results) ? data.results : [];
    if (!results.length) {
      ui.cityStatus.textContent = 'Не нашёл этот город. Проверь написание или попробуй соседний крупный город.';
      return;
    }
    ui.cityStatus.textContent = 'Выбери нужный вариант:';
    results.forEach((result) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'city-result';
      const locationParts = [result.name, result.admin1, result.country].filter((part, index, list) => part && list.indexOf(part) === index);
      const label = locationParts.join(', ');
      button.textContent = label;
      button.addEventListener('click', () => {
        const savedPlace = { latitude: result.latitude, longitude: result.longitude, label };
        localStorage.setItem('weather-street-manual-place', JSON.stringify(savedPlace));
        ui.cityStatus.textContent = '';
        ui.cityResults.replaceChildren();
        showCityForm(false);
        showStatus('');
        loadWeather(savedPlace.latitude, savedPlace.longitude, savedPlace.label);
      });
      ui.cityResults.append(button);
    });
  } catch (error) {
    ui.cityStatus.textContent = error.message || 'Не удалось найти город. Попробуй ещё раз.';
  } finally {
    ui.citySearch.disabled = false;
  }
}

function activateDemoPreview() {
  const now = Math.floor(Date.now() / 1000);
  const hour = Math.floor(now / 3600) * 3600;
  const hourly = { time: [] };
  const keys = weatherVariables.split(',');
  keys.forEach(key => { hourly[key] = []; });
  const airByTime = new Map();
  function sample(time) {
    const h = new Date(time * 1000).getUTCHours();
    const wave = Math.sin((h - 8) / 24 * Math.PI * 2);
    const snow = Math.sin(time / 3600 / 7) > .8;
    const rain = !snow && Math.sin(time / 3600 / 5) > .35 ? .4 : 0;
    const temp = 7 + wave * 5 - (snow ? 6 : 0);
    return { time, temperature_2m: temp, apparent_temperature: temp - 2, precipitation: rain + (snow ? .3 : 0),
      rain, showers: 0, snowfall: snow ? .3 : 0, snow_depth: snow ? .025 : 0, soil_temperature_0cm: temp - 1,
      weather_code: snow ? 71 : rain ? 61 : 2, wind_speed_10m: 10 + (1 + wave) * 4,
      wind_gusts_10m: 18 + (1 + wave) * 5, wind_direction_10m: 230, relative_humidity_2m: 69,
      cloud_cover: rain || snow ? 90 : 35, uv_index: Math.max(0, wave * 3), is_day: h >= 6 && h < 19 ? 1 : 0 };
  }
  for (let n = -30; n <= 144; n++) {
    const t = hour + n * 3600, row = sample(t);
    hourly.time.push(t);
    keys.forEach(key => hourly[key].push(row[key] ?? null));
    airByTime.set(t, { european_aqi: 32, european_aqi_pm2_5: 32, european_aqi_pm10: 20,
      european_aqi_nitrogen_dioxide: 12, european_aqi_ozone: 18, european_aqi_sulphur_dioxide: 5,
      pm2_5: 11, pm10: 20, nitrogen_dioxide: 9, ozone: 34, sulphur_dioxide: 4 });
  }
  const timezone = 'UTC';
  const demoSunsets = [];
  const demoSunrises = [];
  for (let day = -2; day <= 7; day++) {
    const date = new Date(now * 1000);
    date.setUTCHours(19, 30, 0, 0);
    demoSunsets.push(date.getTime() / 1000 + day * 86400);
    demoSunrises.push(date.getTime() / 1000 + day * 86400 - 12 * 3600);
  }
  state.timeline = { hourly, timezone, nowIndex: 30, offset: 0,
    sunsets: WeatherTools.sunsetByDate({ sunset: demoSunsets }, timezone),
    sunrises: WeatherTools.sunriseByDate({ sunrise: demoSunrises }, timezone),
    localHourly: { ...hourly, time: hourly.time.map(t => WeatherTools.localStamp(t, timezone)) } };
  state.liveWeather = makeWeather(sample(now), state.timeline, 'Предпросмотр', true);
  state.air = { current: airByTime.get(hour), byTime: airByTime };
  ui.timeline.hidden = false;
  ui.timelineRange.min = '-24'; ui.timelineRange.max = '72';
  selectWeatherHour(0);
}

ui.locate.addEventListener('click', () => {
  requestLocation();
});
ui.geo.addEventListener('click', () => requestLocation());
let timelineFrame = 0, timelineDrag = null, timelineConfirmation = 0;
function clearTimelineConfirmation() {
  if (timelineConfirmation) clearTimeout(timelineConfirmation);
  timelineConfirmation = 0;
  ui.timelineNow.textContent = 'Сейчас';
  ui.timelineNow.setAttribute('aria-label', 'Вернуться к текущей погоде');
}
function queueTimelineHour() {
  clearTimelineConfirmation();
  if (timelineFrame) cancelAnimationFrame(timelineFrame);
  timelineFrame = requestAnimationFrame(() => {
    timelineFrame = 0;
    selectWeatherHour(Number(ui.timelineRange.value));
  });
}
function timelineTrackX(bounds, value, min, max) {
  const fraction = max > min ? (value - min) / (max - min) : 0;
  return bounds.left + 10 + Math.max(0, bounds.width - 20) * fraction;
}
function timelineOffsetAt(bounds, x, min, max) {
  const fraction = Math.max(0, Math.min(1, (x - bounds.left - 10) / Math.max(1, bounds.width - 20)));
  return Math.round(min + fraction * (max - min));
}
ui.timelineRange.addEventListener('input', queueTimelineHour);
ui.timelineRange.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || ui.timelineRange.disabled) return;
  event.preventDefault();
  const range = ui.timelineRange, bounds = range.getBoundingClientRect();
  const thumb = timelineTrackX(bounds, Number(range.value), Number(range.min), Number(range.max));
  if (Math.abs(event.clientX - thumb) > (event.pointerType === 'touch' ? 22 : 15)) return;
  timelineDrag = { id: event.pointerId, x: event.clientX, grab: event.clientX - thumb, moved: false };
  range.setPointerCapture(event.pointerId);
});
ui.timelineRange.addEventListener('pointermove', event => {
  if (!timelineDrag || timelineDrag.id !== event.pointerId) return;
  if (!timelineDrag.moved && Math.abs(event.clientX - timelineDrag.x) < 6) return;
  timelineDrag.moved = true;
  document.documentElement.classList.add('timeline-interacting');
  const range = ui.timelineRange;
  const value = timelineOffsetAt(range.getBoundingClientRect(), event.clientX - timelineDrag.grab,
    Number(range.min), Number(range.max));
  if (value !== Number(range.value)) { range.value = String(value); queueTimelineHour(); }
});
function finishTimelineDrag(event) {
  if (!timelineDrag || timelineDrag.id !== event.pointerId) return;
  timelineDrag = null;
  document.documentElement.classList.remove('timeline-interacting');
}
ui.timelineRange.addEventListener('pointerup', finishTimelineDrag);
ui.timelineRange.addEventListener('pointercancel', finishTimelineDrag);
ui.timelineRange.addEventListener('lostpointercapture', finishTimelineDrag);
ui.timelineRange.addEventListener('click', event => {
  if (event.detail > 0) event.preventDefault();
});
ui.timelineNow.addEventListener('click', () => {
  if (!timelineConfirmation) {
    ui.timelineNow.textContent = 'Подтвердить';
    ui.timelineNow.setAttribute('aria-label', 'Подтвердить возврат к текущей погоде');
    timelineConfirmation = setTimeout(clearTimelineConfirmation, 4000);
    return;
  }
  clearTimelineConfirmation();
  if (timelineFrame) cancelAnimationFrame(timelineFrame);
  timelineFrame = 0;
  selectWeatherHour(0);
});
ui.refresh.addEventListener('click', () => {
  try {
    const savedPlace = JSON.parse(localStorage.getItem('weather-street-manual-place') || 'null');
    if (savedPlace && Number.isFinite(savedPlace.latitude) && Number.isFinite(savedPlace.longitude)) {
      loadWeather(savedPlace.latitude, savedPlace.longitude, savedPlace.label || 'Выбранный город');
      return;
    }
  } catch (error) {
    localStorage.removeItem('weather-street-manual-place');
  }
  requestLocation();
});
ui.cityToggle.addEventListener('click', () => showCityForm(ui.cityForm.hidden));
ui.cityForm.addEventListener('submit', searchCity);
ui.modes.forEach((button) => button.addEventListener('click', () => {
  state.mode = button.dataset.mode;
  localStorage.setItem('weather-street-mode', state.mode);
  syncAndroidWeatherMonitor();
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
  try {
    state.landscape = window.WeatherStreetLandscape?.create(ui.avatarStage) || null;
    state.landscape?.setWeather({ isDay: 1, cloudCover: 35, localHour: 12 });
  } catch (error) {
    console.warn('Landscape unavailable', error);
  }
  try {
    state.avatarRenderer = window.WeatherStreetAvatar?.create(ui.avatarCanvas, ui.avatarFallback) || null;
  } catch (error) {
    ui.avatarCanvas.hidden = true;
    ui.avatarFallback.hidden = false;
  }
  try {
    await loadClothingTable();
    const preview = new URLSearchParams(location.search).get('preview') === '1';
    renderAvatarWardrobe([]);
    if (preview) {
      document.documentElement.classList.add('phone-preview');
      activateDemoPreview();
    } else {
      try {
        const savedPlace = JSON.parse(localStorage.getItem('weather-street-manual-place') || 'null');
        if (savedPlace && Number.isFinite(savedPlace.latitude) && Number.isFinite(savedPlace.longitude)) {
          await loadWeather(savedPlace.latitude, savedPlace.longitude, savedPlace.label || 'Выбранный город');
        } else {
          requestLocation(true);
        }
      } catch (error) {
        localStorage.removeItem('weather-street-manual-place');
      }
    }
  } catch (error) {
    ui.recommendationEmpty.textContent = error.message || 'Не удалось загрузить таблицу одежды.';
    showStatus('Таблица одежды не загрузилась. Перезагрузи приложение.', true);
  }
  if (!window.WeatherStreetNative && 'serviceWorker' in navigator && window.isSecureContext) {
    let updateReloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (updateReloaded) return;
      updateReloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('./service-worker.js?v=142', { updateViaCache: 'none' })
      .then((registration) => registration.update().catch(() => {}))
      .catch(() => {});
  }
}

function syncAndroidWeatherMonitor() {
  const monitor = window.WeatherStreetNative?.monitor;
  const place = state.weatherLocation;
  if (!monitor || !place) return Promise.resolve(false);
  return monitor.configure({ latitude: Number(place.latitude), longitude: Number(place.longitude), mode: state.mode })
    .then(() => true).catch(() => false);
}
function initAndroidNotificationInbox() {
  const inbox = window.WeatherStreetNative?.inbox;
  if (!inbox) return;
  const dialog = document.createElement('dialog'); dialog.className = 'notification-summary';
  const title = document.createElement('h3'); title.textContent = 'Сводка уведомления';
  const time = document.createElement('p'); time.className = 'update-status';
  const list = document.createElement('div');
  const close = document.createElement('button'); close.type = 'button'; close.className = 'quiet-button';
  close.textContent = 'Закрыть'; close.addEventListener('click', () => dialog.close());
  dialog.append(title, time, list, close); document.body.append(dialog);
  const names = { outfit: 'Комплект одежды', outfitSoon: 'Скоро понадобится одежда',
    rain: 'Дождь', snow: 'Снег', wind: 'Ветер', gust: 'Порывы ветра', cold: 'Похолодание',
    warm: 'Потепление', uv: 'Ультрафиолет', ice: 'Гололёд', storm: 'Гроза', air: 'Качество воздуха',
    returnRain: 'Дорога обратно', poolStart: 'Плавание', poolEnd: 'Бассейн',
    poolShift: 'Прогноз для бассейна', poolTomorrow: 'Плавание завтра' };
  const queue = [];
  function displayNext() {
    if (dialog.open || !queue.length) return;
    const summary = queue.shift();
    time.textContent = Number.isFinite(summary.time)
      ? new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(summary.time)) : '';
    list.replaceChildren();
    for (const item of summary.items) {
      const section = document.createElement('section'), heading = document.createElement('h4');
      heading.textContent = names[item.type] || 'Погода';
      const message = document.createElement('p'); message.textContent = item.message || '';
      section.append(heading, message);
      if (item.detail) {
        const detail = document.createElement('p'); detail.className = 'notification-detail';
        detail.textContent = item.detail; section.append(detail);
      }
      list.append(section);
    }
    dialog.showModal();
  }
  dialog.addEventListener('close', displayNext);
  let reading = false, repeat = false;
  async function take() {
    if (reading) { repeat = true; return; }
    reading = true;
    try {
      do {
        repeat = false;
        const result = await inbox.takeOpened();
        if (result.summary?.items?.length) { queue.push(result.summary); displayNext(); }
      } while (repeat);
    } catch {} finally { reading = false; }
  }
  inbox.addListener('opened', take).then(take).catch(() => {});
  window.addEventListener('focus', take);
  take();
}
function initAndroidUpdater() {
  const updater = window.WeatherStreetNative?.updater;
  if (!updater) return;
  const links = document.querySelector('.weather-links');
  const checkButton = document.createElement('button');
  checkButton.type = 'button'; checkButton.className = 'quiet-button'; checkButton.textContent = 'Проверить обновления';
  links.append(checkButton);
  const dialog = document.createElement('dialog'); dialog.className = 'update-dialog';
  const title = document.createElement('h3'), message = document.createElement('p');
  const notes = document.createElement('section'); notes.className = 'release-notes'; notes.hidden = true;
  const notesTitle = document.createElement('h4'); notesTitle.textContent = 'Что изменилось';
  const notesList = document.createElement('ul'); notes.append(notesTitle, notesList);
  const progress = document.createElement('progress'); progress.max = 100; progress.hidden = true;
  const progressText = document.createElement('p'); progressText.className = 'update-status';
  progressText.hidden = true; progressText.setAttribute('role', 'status');
  const actions = document.createElement('div'); actions.className = 'update-actions';
  const action = document.createElement('button'), later = document.createElement('button');
  action.type = later.type = 'button'; action.className = later.className = 'quiet-button';
  actions.append(action, later); dialog.append(title, message, notes, progress, progressText, actions); document.body.append(dialog);
  const status = document.createElement('span'); status.className = 'update-status'; status.setAttribute('role', 'status'); links.append(status);
  let release = null, busy = false, downloading = false, checking = false, waitingPermission = false, resuming = false, lastCheck = 0;
  function show() { if (!dialog.open) dialog.showModal(); }
  function showAction() { actions.prepend(action); action.hidden = false; }
  function ready() {
    title.textContent = 'Доступно обновление ' + release.versionName;
    message.textContent = 'Скачать и установить новую версию приложения?';
    const entries = Array.isArray(release.releaseNotes)
      ? release.releaseNotes.filter(note => typeof note === 'string' && note.trim()).slice(0, 12) : [];
    notesList.replaceChildren();
    for (const entry of entries) {
      const item = document.createElement('li'); item.textContent = entry; notesList.append(item);
    }
    notes.hidden = entries.length === 0;
    progress.hidden = progressText.hidden = true; action.hidden = false; action.disabled = false; action.textContent = 'Скачать и обновить';
    later.textContent = 'Позже'; action.dataset.mode = 'download';
  }
  function close() { if (!busy) { waitingPermission = false; dialog.close(); } }
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  later.addEventListener('click', () => {
    if (downloading) { later.disabled = true; message.textContent = 'Отменяю загрузку…'; updater.cancelDownload().catch(() => { later.disabled = false; }); }
    else if (busy) return;
    else close();
  });
  async function check(manual = false) {
    if (checking || busy || waitingPermission || dialog.open) return;
    checking = true; lastCheck = Date.now(); checkButton.disabled = true;
    if (manual) status.textContent = 'Проверяю…';
    try {
      const result = await updater.check();
      if (result.available) { release = result; status.textContent = ''; ready(); show(); }
      else if (manual) status.textContent = 'Установлена последняя версия.';
    } catch { if (manual) status.textContent = 'Не удалось проверить обновления. Попробуй позже.'; }
    finally { checking = false; checkButton.disabled = false; }
  }
  async function install() {
    const result = await updater.installUpdate();
    if (result.permissionRequired) {
      waitingPermission = true;
      showAction(); progress.hidden = progressText.hidden = notes.hidden = true;
      message.textContent = 'Разреши установку из приложения «Что надеть?» в настройках Android.';
      action.textContent = 'Продолжить установку'; action.dataset.mode = 'install'; later.textContent = 'Закрыть';
    } else {
      waitingPermission = false; dialog.close(); status.textContent = 'Открыт установщик Android.';
    }
  }
  action.addEventListener('click', async () => {
    if (busy) return;
    busy = true; action.disabled = true; later.disabled = false;
    try {
      if (action.dataset.mode === 'download') {
        downloading = true; action.hidden = true; action.remove();
        notes.hidden = true;
        message.textContent = 'Скачиваю APK…'; progress.hidden = progressText.hidden = false; progress.value = 0;
        progressText.textContent = '0%';
        later.textContent = 'Отменить';
        await updater.downloadUpdate();
        downloading = false; later.disabled = true;
        message.textContent = 'Открываю установщик…';
      }
      later.textContent = 'Закрыть';
      await install();
    } catch (error) {
      message.textContent = error?.message || 'Не удалось обновить приложение.';
      showAction(); progress.hidden = progressText.hidden = true;
      notes.hidden = notesList.children.length === 0;
      action.textContent = 'Повторить'; later.textContent = 'Закрыть';
    } finally { busy = downloading = false; action.disabled = false; later.disabled = false; }
  });
  updater.addListener('downloadProgress', data => {
    if (!downloading || !(data.total > 0)) return;
    const percent = Math.max(0, Math.min(100, data.downloaded * 100 / data.total));
    progress.value = percent;
    progressText.textContent = percent >= 100 ? 'Проверяю APK…' : Math.floor(percent) + '%';
  }).catch(() => {});
  async function resume() {
    if (document.hidden) return;
    if (waitingPermission && !busy && !resuming) {
      resuming = true;
      try {
        const permission = await updater.canInstall();
        if (permission.allowed) { busy = true; await install(); }
      } catch { message.textContent = 'Не удалось открыть установщик.'; }
      finally { busy = false; resuming = false; }
    } else if (Date.now() - lastCheck > 15 * 60 * 1000) check();
  }
  checkButton.addEventListener('click', () => check(true));
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('focus', resume);
  check();
}
function addAndroidNotificationSettings(native, after) {
  const details = document.createElement('details');
  details.className = 'notification-settings';
  const summary = document.createElement('summary'); summary.textContent = 'Настройки уведомлений';
  details.append(summary); after.after(details);
  const fields = document.createElement('div'); fields.className = 'notification-fields'; details.append(fields);
  const status = document.createElement('p'); status.className = 'status-message'; status.setAttribute('role', 'status');
  details.append(status);
  const labels = {
    outfit: 'Изменился комплект', outfitSoon: 'Скоро понадобится другой комплект',
    rain: 'Дождь', snow: 'Снег', wind: 'Сильный ветер', gust: 'Сильные порывы',
    cold: 'Похолодание', warm: 'Потепление', uv: 'Высокий УФ-индекс',
    ice: 'Гололёд', storm: 'Гроза', air: 'Плохое качество воздуха',
    returnRain: 'Дождь на обратную дорогу', poolStart: 'Скоро комфортно плавать',
    poolEnd: 'Заканчивается последний период плавания', poolShift: 'Изменился прогноз для бассейна',
    poolTomorrow: 'Плавание завтра', sunBedtime: 'Закат · время ложиться спать'
  };
  const controls = {}, types = {};
  function checkbox(parent, text, checked) {
    const label = document.createElement('label'), input = document.createElement('input');
    input.type = 'checkbox'; input.checked = checked;
    label.append(input, document.createTextNode(text)); parent.append(label); return input;
  }
  function timeField(parent, text, value) {
    const label = document.createElement('label'), input = document.createElement('input');
    input.type = 'time'; input.required = true; input.value = value;
    label.append(document.createTextNode(text), input); parent.append(label); return input;
  }
  function group(title) {
    const box = document.createElement('fieldset'), legend = document.createElement('legend');
    legend.textContent = title; box.append(legend); fields.append(box); return box;
  }
  let saving = Promise.resolve();
  function save() {
    const data = { types: Object.fromEntries(Object.entries(types).map(([k, v]) => [k, v.checked])),
      quiet: controls.quiet.checked, quietStart: controls.quietStart.value, quietEnd: controls.quietEnd.value,
      departure: controls.departure.value, returnTime: controls.returnTime.value, poolTomorrowTime: controls.poolTomorrowTime.value };
    if (![data.quietStart, data.quietEnd, data.departure, data.returnTime, data.poolTomorrowTime].every(Boolean)) return;
    saving = saving.catch(() => {}).then(() => native.monitor.setNotificationSettings(data))
      .then(() => { status.textContent = 'Сохранено.'; }).catch(() => { status.textContent = 'Не удалось сохранить настройки.'; });
  }
  native.monitor.getNotificationSettings().then(settings => {
    const quiet = group('Тихие часы');
    controls.quiet = checkbox(quiet, 'Не беспокоить', settings.quiet);
    controls.quietStart = timeField(quiet, 'С', settings.quietStart);
    controls.quietEnd = timeField(quiet, 'До', settings.quietEnd);
    const note = document.createElement('small'); note.textContent = 'По времени телефона. В тихие часы уведомления пропускаются.'; quiet.append(note);
    const commute = group('Поездки');
    controls.departure = timeField(commute, 'Выход из дома', settings.departure);
    controls.returnTime = timeField(commute, 'Обратная дорога', settings.returnTime);
    const weather = group('Погода и одежда'), pool = group('Бассейн');
    const sun = group('Рассвет и сон');
    const alarmNote = document.createElement('small');
    const alarmButton = document.createElement('button'); alarmButton.type = 'button';
    alarmButton.className = 'quiet-button'; alarmButton.textContent = 'Разрешить точное время';
    sun.append(alarmNote, alarmButton);
    const refreshAlarmAccess = () => native.monitor.getExactAlarmAccess().then(({ allowed }) => {
      alarmNote.textContent = allowed ? 'Уведомление планируется на время заката.'
        : 'Без разрешения Android может задержать уведомление о закате.';
      alarmButton.hidden = allowed;
    }).catch(() => { alarmButton.hidden = true; });
    alarmButton.addEventListener('click', () => native.monitor.openExactAlarmSettings().catch(() => {
      alarmNote.textContent = 'Не удалось открыть настройки точного времени.';
    }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshAlarmAccess(); });
    refreshAlarmAccess();
    controls.poolTomorrowTime = timeField(pool, 'Плавание завтра · время', settings.poolTomorrowTime);
    const poolNote = document.createElement('small'); poolNote.textContent = 'По времени выбранного города.'; pool.append(poolNote);
    for (const [key, label] of Object.entries(labels)) {
      types[key] = checkbox(key === 'sunBedtime' ? sun : key.startsWith('pool') ? pool : weather, label, settings.types[key] !== false);
    }
    fields.addEventListener('change', save);
  }).catch(() => { status.textContent = 'Не удалось загрузить настройки.'; });
}
function initAndroidWeatherMonitor() {
  const native = window.WeatherStreetNative;
  if (!native) return;
  const links = document.querySelector('.weather-links');
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'quiet-button';
  button.textContent = 'Уведомления о погоде';
  button.setAttribute('aria-pressed', 'false');
  const status = document.createElement('p');
  status.className = 'status-message'; status.setAttribute('role', 'status');
  links.append(button); links.after(status);
  addAndroidNotificationSettings(native, status);
  let enabled = false;
  function render() {
    button.textContent = enabled ? 'Уведомления включены' : 'Уведомления о погоде';
    button.setAttribute('aria-pressed', String(enabled));
  }
  native.monitor.getState().then(result => { enabled = result.enabled; render(); }).catch(() => {});
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (!enabled) {
        if (!await syncAndroidWeatherMonitor()) { status.textContent = 'Сначала выбери город или местоположение.'; return; }
        const permission = await native.notifications.requestPermissions();
        if (permission.display !== 'granted') { status.textContent = 'Разреши уведомления в настройках Android.'; return; }
      }
      await native.monitor.setEnabled({ enabled: !enabled });
      enabled = !enabled; render();
      status.textContent = enabled ? 'Будем проверять погоду для выбранного места в фоне.' : 'Уведомления выключены.';
    } catch { status.textContent = 'Не удалось изменить настройку уведомлений.'; }
    finally { button.disabled = false; }
  });
}
initAndroidWeatherMonitor();
initAndroidNotificationInbox();
initAndroidUpdater();
startApp();

