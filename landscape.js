// An illustrated landscape. Weather is drawn behind the avatar in screen space.
window.WeatherStreetLandscape = {
  create(stage) {
    const scene = document.createElement('div');
    scene.className = 'landscape';
    scene.setAttribute('aria-hidden', 'true');
    let seed = 8147;
    function random() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    let forest = '', nearTrees = '', grasses = '', flowers = '';
    function pine(x, y, h, color) {
      return '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + (h / 30).toFixed(3) + ')"><path fill="#544c3d" d="M-1 0h2v-12h-2z"/><path fill="' + color + '" d="M0-30l-7 12 4-2-7 11 6-2-6 7Q0-1 10-5l-6-7 6 3-7-12 4 3z"/></g>';
    }
    for (let i = 0; i < 160; i++) {
      const x = random() * 1060 - 30;
      const y = 625 + Math.sin(x / 135) * 18 + random() * 20;
      forest += pine(x, y, 12 + random() * 26, ['#42675c', '#507466', '#385b53'][i % 3]);
    }
    for (let i = 0; i < 35; i++) {
      const side = random() < 0.5;
      const x = side ? random() * 145 - 25 : 880 + random() * 150;
      nearTrees += pine(x, 725 + random() * 60, 32 + random() * 74, ['#355849', '#476b50', '#526e50'][i % 3]);
    }
    for (let i = 0; i < 900; i++) {
      const x = random() * 1040 - 20, y = 760 + random() * 350;
      const h = (4 + random() * 14) * (0.4 + (y - 750) / 400);
      const c = ['#718850', '#9caa60', '#526d43', '#b1af68'][i % 4];
      grasses += '<path d="M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'q-1 -' + h.toFixed(1) + ' -5 -' + (h * 1.3).toFixed(1) + 'm5 ' + (h * 1.3).toFixed(1) + 'q2 -' + h.toFixed(1) + ' 7 -' + (h * 1.15).toFixed(1) + '" stroke="' + c + '" stroke-width="1.4" fill="none"/>';
      if (i % 13 === 0) {
        const fc = ['#e9d598', '#bd9ac0', '#efe5ce', '#db9d83'][i % 4];
        flowers += '<g transform="translate(' + x.toFixed(1) + ' ' + (y - h).toFixed(1) + ')"><path d="M0 0v' + h.toFixed(1) + '" stroke="#597147"/><circle r="3.5" fill="' + fc + '"/><circle r="1.2" fill="#84683e"/></g>';
      }
    }
    scene.innerHTML = '<svg class="landscape-art" viewBox="0 0 1000 1100" preserveAspectRatio="xMidYMid slice">' +
      '<defs>' +
      '<linearGradient id="sky" x2="0" y2="1"><stop id="skyTop" stop-color="#568aa9"/><stop id="skyMid" offset=".67" stop-color="#b4d2cf"/><stop id="skyHorizon" offset="1" stop-color="#f3d5aa"/></linearGradient>' +
      '<linearGradient id="farHill" x2=".3" y2="1"><stop stop-color="#829e9b"/><stop offset="1" stop-color="#567a72"/></linearGradient>' +
      '<linearGradient id="meadow" x2=".35" y2="1"><stop stop-color="#a3ac6c"/><stop offset=".42" stop-color="#809654"/><stop offset="1" stop-color="#536c40"/></linearGradient>' +
      '<linearGradient id="snowField" x2=".15" y2="1"><stop stop-color="#e8f1ef"/><stop offset=".55" stop-color="#c8d9d9"/><stop offset="1" stop-color="#aebfc1"/></linearGradient>' +
      '<radialGradient id="sunGlow"><stop stop-color="#fff5c8" stop-opacity=".8"/><stop offset="1" stop-color="#fff1bd" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="cloudShade" x2="0" y2="1"><stop stop-color="#fff6e1"/><stop offset="1" stop-color="#a8c1c3"/></linearGradient>' +
      '<linearGradient id="overcastSky" x2=".15" y2="1"><stop stop-color="#748590"/><stop offset=".5" stop-color="#9ba9ad"/><stop offset="1" stop-color="#b9c3c0"/></linearGradient>' +
      '<linearGradient id="fogVeil" x2="0" y2="1"><stop stop-color="#dce5e3" stop-opacity=".1"/><stop offset=".38" stop-color="#e0e8e5" stop-opacity=".82"/><stop offset=".75" stop-color="#dce5e3" stop-opacity=".55"/><stop offset="1" stop-color="#dce5e3" stop-opacity=".15"/></linearGradient>' +
      '<path id="fieldShape" d="M-20 757Q110 693 260 731T510 748Q670 700 790 727T1020 700V1120H-20Z"/>' +
      '</defs>' +
      '<rect width="1000" height="1100" fill="url(#sky)"/>' +
      '<g id="sunGroup"><circle r="115" fill="url(#sunGlow)"/><circle r="30" fill="#fff0b9"/></g>' +
      '<g id="moonGroup" visibility="hidden"><circle r="24" fill="#dce6ed"/><circle cx="10" cy="-5" r="21" fill="#869bb5"/></g>' +
      '<g id="overcastGroup" opacity="0"><rect width="1000" height="555" fill="url(#overcastSky)"/>' +
      '<g fill="none" stroke="#c4cecb" stroke-linecap="round" opacity=".34">' +
      '<path d="M-70 83Q70 25 210 82T490 70T780 61T1080 80" stroke-width="33"/>' +
      '<path d="M-80 200Q55 145 210 188T480 174T750 185T1090 152" stroke-width="45"/>' +
      '<path d="M-60 325Q100 278 260 316T560 304T850 290T1080 310" stroke-width="38"/>' +
      '<path d="M-80 428Q80 390 260 416T570 409T850 395T1080 420" stroke-width="22"/></g></g>' +
      '<g id="cloudGroup" fill="url(#cloudShade)"><g id="cloudShapes">' +
      '<path d="M-55 230q22-25 55-18 16-45 66-31 29-42 68-14 35 0 45 30 38-4 54 21 22 4 31 17-117 16-319-5z"/>' +
      '<path d="M586 320q22-18 43-14 22-38 58-23 30-40 72-10 28 3 35 26 34-6 59 16-106 17-267 5z"/>' +
      '<path d="M237 120q20-18 42-13 16-27 48-17 25-28 58-9 28 0 42 23 24-2 39 15-91 13-229 1z"/></g><use href="#cloudShapes" x="-1000"/><use href="#cloudShapes" x="1000"/></g>' +
      '<path d="M-30 550L55 478 98 492 162 419 206 464 275 397 337 466 385 444 467 518 532 456 585 475 656 404 714 458 769 437 845 500 922 430 1030 506V650H-30Z" fill="url(#farHill)"/>' +
      '<path d="M121 468l41-49 44 45-39-20-15 13-13-7zM237 436l38-39 42 48-36-23-16 12-10-5zM613 449l43-45 48 47-43-22-19 13-12-6zM882 475l40-45 51 49-50-26-16 13z" fill="#cbd4c6" opacity=".7"/>' +
      '<path d="M-20 569Q90 509 186 543T385 551Q510 495 625 536T820 521Q910 494 1020 537V690H-20Z" fill="#72938a"/>' +
      '<path d="M-20 609Q90 576 184 598T370 593Q510 556 650 604T850 583Q930 567 1020 593V710H-20Z" fill="#608273"/>' +
      '<g>' + forest + '</g>' +
      '<path d="M-20 666Q110 622 245 657T460 668Q610 619 756 652T1020 636V815H-20Z" fill="#879665"/>' +
      '<path d="M-20 701Q150 654 295 690T540 689Q710 650 850 678T1020 660V845H-20Z" fill="#9da56b"/>' +
      '<g>' + nearTrees + '</g>' +
      '<use href="#fieldShape" fill="url(#meadow)"/>' +
      '<path d="M-20 884Q140 828 285 839T558 862Q747 810 1020 853V1120H-20Z" fill="#75884c" opacity=".66"/>' +
      '<g opacity=".85">' + grasses + flowers + '</g>' +
      '<g id="snowGround" opacity="0"><path d="M-20 666Q110 622 245 657T460 668Q610 619 756 652T1020 636V815H-20Z" fill="#cbd9d5"/><path d="M-20 701Q150 654 295 690T540 689Q710 650 850 678T1020 660V845H-20Z" fill="#dbe6e0"/><use href="#fieldShape" fill="url(#snowField)"/><path d="M-20 884Q140 828 285 839T558 862Q747 810 1020 853V1120H-20Z" fill="#d4e1df" opacity=".7"/></g>' +
      '<g id="fogGroup" opacity="0"><rect width="1000" height="1100" fill="url(#fogVeil)"/>' +
      '<path d="M-50 600Q140 550 340 603T720 590T1050 570M-40 730Q180 690 390 729T790 710T1040 720" fill="none" stroke="#e4ebe8" stroke-width="26" opacity=".32"/></g>' +
      '</svg><canvas class="landscape-weather"></canvas>';
    stage.prepend(scene);
    const svg = scene.querySelector('svg');
    const canvas = scene.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    const find = id => svg.querySelector('#' + id);
    const sky = ['skyTop', 'skyMid', 'skyHorizon'].map(find);
    const sun = find('sunGroup'), moon = find('moonGroup'), clouds = find('cloudGroup'), snowGround = find('snowGround');
    const overcast = find('overcastGroup');
    const fog = find('fogGroup');
    let weather = {}, width = 1, height = 1, particles = [], visible = true, last = 0, frameId = 0, elapsed = 0, cloudOffset = 0;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    function resize() {
      const w = Math.max(1, scene.clientWidth), h = Math.max(1, scene.clientHeight);
      if (w === width && h === height) return;
      width = w; height = h;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.3);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particles = [];
      draw(0);
    }
    function setWeather(next) {
      weather = next || {};
      const day = weather.isDay !== 0;
      const cloud = Math.max(0, Math.min(100, weather.cloudCover ?? 35));
      const storm = [95, 96, 99].includes(weather.code);
      const palette = !day ? ['#162742', '#526881', '#a8a8a0'] :
        storm ? ['#485b68', '#87999a', '#c3bdb0'] :
        cloud > 75 ? ['#788e9b', '#b1c4c4', '#dfd3b7'] : ['#5288a7', '#a7c8ce', '#f0d6ad'];
      sky.forEach((stop, i) => stop.setAttribute('stop-color', palette[i]));
      const hour = Number.isFinite(weather.localHour) ? weather.localHour : 12;
      const x = 500 + (hour - 12) * 34;
      const y = 475 - Math.max(0, Math.sin((hour - 6) / 12 * Math.PI)) * 305;
      sun.setAttribute('transform', 'translate(' + Math.max(90, Math.min(910, x)) + ' ' + y + ')');
      sun.setAttribute('visibility', day ? 'visible' : 'hidden');
      moon.setAttribute('transform', 'translate(' + Math.max(90, Math.min(910, x)) + ' 220)');
      moon.setAttribute('visibility', day ? 'hidden' : 'visible');
      const cover = Math.max(0, Math.min(1, (cloud - 60) / 40));
      clouds.setAttribute('opacity', String(Math.max(0.08, cloud / 100) * (1 - cover)));
      overcast.setAttribute('opacity', String(cover));
      sun.style.opacity = String(Math.min(1, .72 + (weather.uv || 0) * .035) * (1 - cover));
      moon.style.opacity = String(1 - cover);
      snowGround.setAttribute('opacity', weather.snowDepth > 0.005 || weather.snowing ? '0.98' : '0');
      scene.classList.toggle('is-night', !day);
      scene.classList.toggle('is-fog', [45, 48].includes(weather.code));
      fog.setAttribute('opacity', weather.code === 48 ? '.95' : weather.code === 45 ? '.85' : '0');
      scene.style.setProperty('--uv-glow', String(Math.min(0.2, Math.max(0, (weather.uv || 0) / 70))));
      particles = [];
      draw(0);
    }
    function draw(dt) {
      ctx.clearRect(0, 0, width, height);
      const wind = Math.max(0, weather.windKmh || 0);
      const bearing = (weather.windDirection || 0) * Math.PI / 180;
      // East is screen-right; a small north component suggests depth.
      const drift = (-Math.sin(bearing) + Math.cos(bearing) * .22) * wind;
      const rain = weather.rain || ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(weather.code) ? .1 : 0);
      const snow = weather.snowing || false;
      const count = Math.min(230, Math.round((rain > 0 ? 30 + rain * 45 : 0) + (snow ? 75 : 0) + Math.min(45, wind * 1.4)));
      while (particles.length < count) particles.push({ x: random() * width, y: random() * height, phase: random() });
      particles.length = count;
      for (const p of particles) {
        let vx, vy;
        if (rain > 0 || snow) {
          vx = drift * (snow ? 1.7 : 2.8) + (snow ? Math.sin(elapsed + p.phase * 8) * 9 : 0);
          vy = snow ? 24 + p.phase * 24 : 360 + p.phase * 180;
        } else {
          vx = -Math.sin(bearing) * wind * 5;
          vy = Math.cos(bearing) * wind * 1.1;
        }
        p.x += vx * dt; p.y += vy * dt;
        if (p.x < -30) p.x = width + 20;
        if (p.x > width + 30) p.x = -20;
        if (p.y < -30) p.y = height + 10;
        if (p.y > height + 30) p.y = -20;
        if (snow) {
          ctx.fillStyle = 'rgba(245,250,255,.85)';
          ctx.beginPath(); ctx.arc(p.x, p.y, 1.2 + p.phase * 2.2, 0, Math.PI * 2); ctx.fill();
        } else if (rain > 0) {
          ctx.strokeStyle = 'rgba(215,235,247,.58)'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + vx * .035, p.y + vy * .035); ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(235,246,233,.32)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + vx * .14, p.y - 3, p.x + vx * .28, p.y + vy * .28); ctx.stroke();
        }
      }
      const driftCloud = Math.max(-30, Math.min(30, drift * .6));
      if (!reduced.matches && driftCloud) {
        cloudOffset = (cloudOffset + driftCloud * dt + 1000) % 1000;
        clouds.setAttribute('transform', 'translate(' + cloudOffset.toFixed(1) + ' 0)');
      }
    }
    function animate(time) {
      frameId = 0;
      if (!visible || document.hidden || reduced.matches) { last = 0; return; }
      if (last && time - last < 33) {
        frameId = requestAnimationFrame(animate);
        return;
      }
      const dt = last ? Math.min(.08, (time - last) / 1000) : 0;
      last = time; elapsed += dt; draw(dt);
      frameId = requestAnimationFrame(animate);
    }
    function resume() {
      if (!frameId && visible && !document.hidden && !reduced.matches) frameId = requestAnimationFrame(animate);
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(scene);
    else window.addEventListener('resize', resize);
    if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting; if (visible) resume();
    }).observe(scene);
    document.addEventListener('visibilitychange', resume);
    reduced.addEventListener?.('change', resume);
    resize(); resume();
    return { setWeather };
  },
};
