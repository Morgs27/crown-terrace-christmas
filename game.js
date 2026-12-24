/* The rack is the tree. Break it, and the balls hang themselves up as Christmas lights. */
(() => {
  const $ = (s) => document.querySelector(s);
  const gift = window.GIFT;

  // ---- Page content from links.js ----
  $('#words').append(...gift.message.map((t) => Object.assign(document.createElement('p'), { textContent: t.replace('One-Eighty', 'One-\u2060Eighty') })));
  const setLink = (el, url, closed) => {
    if (url) return void (el.href = url);
    el.removeAttribute('href');
    el.setAttribute('aria-disabled', 'true');
    el.textContent = closed;
  };
  setLink($('#website'), gift.website, 'Not open just yet');
  setLink($('#app'), gift.app, 'Coming soon');
  if (!gift.app) $('#blurb').textContent = 'Both bars in your pocket. It’s next on the list.';
  $('#expo').hidden = !(gift.app && gift.appNeedsExpoGo);
  if (/android/i.test(navigator.userAgent))
    $('#store').href = 'https://play.google.com/store/apps/details?id=host.exp.exponent';

  // ---- Set-up ----
  const canvas = $('#table');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL = ['#f6f2e6', '#f7b917', '#1c4fc4', '#e0241f', '#6b2fa0', '#f2731c', '#0f9a52', '#8f1d2c', '#17181b'];
  const RACK = [[1], [9, 2], [10, 8, 3], [11, 7, 14, 4], [5, 13, 15, 6, 12]];
  // Jingle Bells, whole: [semitones above C, beats]. Each of the first fifteen notes lights a ball.
  const HALF = [[4, 1], [4, 1], [4, 2], [4, 1], [4, 1], [4, 2], [4, 1], [7, 1], [0, 1.5], [2, 0.5], [4, 4],
    [5, 1], [5, 1], [5, 1.5], [5, 0.5], [5, 1], [4, 1], [4, 1], [4, 0.5], [4, 0.5]];
  const CHORUS = [...HALF, [4, 1], [2, 1], [2, 1], [4, 1], [2, 2], [7, 2],
    ...HALF, [7, 1], [7, 1], [5, 1], [2, 1], [0, 4]];
  const VERSE = [[-5, 1], [4, 1], [2, 1], [0, 1], [-5, 3], [-5, 0.5], [-5, 0.5], [-5, 1], [4, 1], [2, 1], [0, 1], [-3, 4],
    [-3, 1], [5, 1], [4, 1], [2, 1], [-1, 4], [7, 1], [7, 1], [5, 1], [2, 1], [4, 4],
    [-5, 1], [4, 1], [2, 1], [0, 1], [-5, 4], [-5, 1], [4, 1], [2, 1], [0, 1], [-3, 3], [-3, 1],
    [-3, 1], [5, 1], [4, 1], [2, 1], [7, 1], [7, 1], [7, 1], [7, 1], [9, 1], [7, 1], [5, 1], [2, 1], [0, 2], [7, 2]];
  const SONG = [...CHORUS, ...VERSE, ...CHORUS];
  // One chord a bar: root (semitones above C) and quality.
  const C = [0, 4, 7], F = [5, 9, 12], G = [7, 11, 14], D7 = [2, 6, 9];
  const BARS = [[C, C, C, C, F, C, D7, G, C, C, C, C, F, C, G, C], [C, C, C, F, F, G, G, C, C, C, C, F, F, G, G, C]];
  const CHORDS = [...BARS[0], ...BARS[1], ...BARS[0]];
  const BEAT = 0.27;

  let W, H, D, r, rail, state = 'aim', since = 0, table, balls, cue, sprites, shade, glow, pockets;
  let hungAt = 0, played = 0, taps = 0, drag = null, frameA = 1, tableA = 1, touched = false, opened = false;

  const layer = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * D); c.height = Math.ceil(h * D);
    const g = c.getContext('2d'); g.scale(D, D); draw(g); return c;
  };
  const circle = (g, x, y, q) => { g.beginPath(); g.arc(x, y, q, 0, 7); };

  function ballSprite(n) {
    return layer(2 * r + 2, 2 * r + 2, (g) => {
      const c = r + 1;
      circle(g, c, c, r); g.clip();
      g.fillStyle = n > 8 ? COL[0] : COL[n]; g.fillRect(0, 0, 3 * r, 3 * r);
      if (n > 8) { g.fillStyle = COL[n - 8]; g.fillRect(0, c - r * 0.62, 3 * r, r * 1.24); }
      if (!n) return;
      g.fillStyle = COL[0]; circle(g, c, c, r * 0.48); g.fill();
      g.fillStyle = '#17181b'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${r * 0.62}px Archivo, Arial, sans-serif`; g.fillText(n, c, c + r * 0.04);
    });
  }

  function drawTable(g) {
    const wood = g.createLinearGradient(0, 0, W, H);
    wood.addColorStop(0, '#7a3d1f'); wood.addColorStop(0.5, '#54260f'); wood.addColorStop(1, '#3a1709');
    g.fillStyle = wood; g.fillRect(0, 0, W, H);
    const cloth = g.createRadialGradient(W / 2, H * 0.32, 20, W / 2, H * 0.4, Math.max(W, H) * 0.72);
    cloth.addColorStop(0, '#159a50'); cloth.addColorStop(0.42, '#0a6a38'); cloth.addColorStop(1, '#032b1a');
    g.fillStyle = '#04241a'; g.fillRect(rail - 4, rail - 4, W - 2 * rail + 8, H - 2 * rail + 8);
    g.fillStyle = cloth; g.fillRect(rail, rail, W - 2 * rail, H - 2 * rail);
    // brass sights
    g.fillStyle = '#e3c27a';
    const sight = (x, y) => { g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-2, -2, 4, 4); g.restore(); };
    for (const f of [0.25, 0.5, 0.75]) { sight(W * f, rail / 2 - 1); sight(W * f, H - rail / 2 + 1); }
    for (const f of [0.17, 0.33, 0.67, 0.83]) { sight(rail / 2 - 1, H * f); sight(W - rail / 2 + 1, H * f); }
    for (const p of pockets) {
      g.fillStyle = '#b98427'; circle(g, p.x, p.y, r * 1.32); g.fill();
      g.fillStyle = '#080605'; circle(g, p.x, p.y, r * 1.14); g.fill();
    }
    // star
    const x = W / 2, sy = table.star, R = r * 1.55;
    const halo = g.createRadialGradient(x, sy, 0, x, sy, R * 3.4);
    halo.addColorStop(0, 'rgba(255,226,140,.6)'); halo.addColorStop(1, 'rgba(255,226,140,0)');
    g.fillStyle = halo; g.fillRect(x - R * 4, sy - R * 4, R * 8, R * 8);
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, b = a + Math.PI / 5;
      const ra = i % 2 ? R * 0.44 : R, rb = i % 2 ? R : R * 0.44;
      g.fillStyle = i % 2 ? '#c08c2c' : '#ffe08a';
      g.beginPath(); g.moveTo(x, sy); g.lineTo(x + ra * Math.cos(a), sy + ra * Math.sin(a));
      g.lineTo(x + rb * Math.cos(b), sy + rb * Math.sin(b)); g.fill();
    }
  }

  // The wooden triangle that holds the rack: the outline of the tree, with snow on its shoulders.
  function drawFrame(g) {
    const x = W / 2, top = table.apex - r * 2.75, bot = table.base + r * 1.45, half = r * 6.75;
    const tri = () => {
      g.beginPath(); g.moveTo(x, bot); g.arcTo(x + half, bot, x, top, r * 1.15);
      g.arcTo(x, top, x - half, bot, r * 1.15); g.arcTo(x - half, bot, x, bot, r * 1.15); g.closePath();
    };
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = r * 0.62; g.save(); g.translate(3, 5); tri(); g.stroke(); g.restore();
    g.strokeStyle = '#8a4a22'; g.lineWidth = r * 0.6; tri(); g.stroke();
    g.strokeStyle = '#c98a4b'; g.lineWidth = r * 0.16; tri(); g.stroke();
    // the trunk is a cube of cue chalk
    const t = r * 1.05, ty = table.base + r * 2.05;
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x - t + 3, ty + 4, 2 * t, 2 * t);
    g.fillStyle = '#c4007a'; g.fillRect(x - t, ty, 2 * t, 2 * t);
    g.fillStyle = '#f8029a'; g.fillRect(x - t + 3, ty + 3, 2 * t - 6, 2 * t - 6);
    g.fillStyle = '#d9017f'; circle(g, x, ty + t, t * 0.52); g.fill();
    // snow: one soft drift along each shoulder, thicker in the middle
    for (const s of [-1, 1]) {
      g.fillStyle = s < 0 ? '#fff' : '#e6eff0'; g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const f = 0.12 + i * 0.0135, h = Math.sin((i / 60) * Math.PI) ** 0.5;
        const q = r * h * (0.24 + 0.07 * Math.sin(i * 0.41 + s * 2) + 0.05 * Math.sin(i * 0.17 + s));
        g.lineTo(x + s * (half * f * 0.985 + r * 0.1 + q * 0.9), top + (bot - top) * f - r * 0.12 - q);
      }
      for (let i = 60; i >= 0; i--) {
        const f = 0.12 + i * 0.0135, q = r * (0.1 + 0.05 * Math.sin(i * 0.33 + s));
        g.lineTo(x + s * (half * f * 0.985 - q * 0.5), top + (bot - top) * f + q);
      }
      g.fill();
    }
  }

  function layout() {
    W = innerWidth; H = document.querySelector('#stage').clientHeight; D = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * D; canvas.height = H * D; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    r = Math.min(W * 0.054, H * 0.031); rail = Math.max(14, r * 0.95);
    table = { star: rail + H * 0.065 + r, apex: 0, base: 0 };
    table.apex = table.star + r * 4.5; table.base = table.apex + 4 * r * 1.74;
    const e = r * 0.25;
    pockets = [[rail - e, rail - e], [W - rail + e, rail - e], [rail - e * 2, H / 2], [W - rail + e * 2, H / 2],
      [rail - e, H - rail + e], [W - rail + e, H - rail + e]].map(([x, y]) => ({ x, y }));
    sprites = Array.from({ length: 16 }, (_, n) => ballSprite(n));
    shade = layer(2 * r + 2, 2 * r + 2, (g) => {
      const c = r + 1; circle(g, c, c, r); g.clip();
      let s = g.createRadialGradient(c - r * 0.3, c - r * 0.35, r * 0.2, c, c, r * 1.05);
      s.addColorStop(0, 'rgba(255,255,255,.16)'); s.addColorStop(0.55, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.5)');
      g.fillStyle = s; g.fillRect(0, 0, 3 * r, 3 * r);
      g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.ellipse(c - r * 0.36, c - r * 0.46, r * 0.22, r * 0.13, -0.6, 0, 7); g.fill();
    });
    glow = layer(100, 100, (g) => {
      const s = g.createRadialGradient(50, 50, 4, 50, 50, 50);
      s.addColorStop(0, 'rgba(255,224,150,.85)'); s.addColorStop(0.4, 'rgba(255,205,110,.28)'); s.addColorStop(1, 'rgba(255,200,100,0)');
      g.fillStyle = s; g.fillRect(0, 0, 100, 100);
    });
    table.art = layer(W, H, drawTable); table.frame = layer(W, H, drawFrame);
    const d = document.documentElement.style, prompt = table.base + r * 5.2;
    d.setProperty('--prompt', prompt + 'px');
    table.cue = Math.max(H * 0.75, prompt + $('.prompt').offsetHeight + r * 1.7); d.setProperty('--hang', hang(0).max + 'px');
    if (state === 'aim' || !balls) setRack();
    else if (state === 'break') hangUp();
  }

  function setRack() {
    balls = RACK.flatMap((row, i) => row.map((n, k) => ({
      n, x: W / 2 + (k - i / 2) * 2.01 * r, y: table.apex + i * 1.742 * r, vx: 0, vy: 0, a: 0, s: 1,
    })));
    cue = { n: 0, x: W / 2, y: Math.min(table.cue, H - rail - r * 2.5), vx: 0, vy: 0, a: 0, s: 1 };
  }

  // Where ball i (0–14) hangs: three swags of five.
  function hang(i) {
    const q = Math.max(9.5, Math.min(W / 37, 19)), y0 = q * 1.5, sag = q * 2.4;
    const t = ((i % 5) + 0.5) / 5, x = (W / 3) * (Math.floor(i / 5) + t);
    return { x, y: y0 + sag * 4 * t * (1 - t) + q, q, y0, sag, max: y0 + sag + q * 2.4 };
  }

  // ---- Sound: a click for every collision, then a music box plays the whole song ----
  let audio, lastClick = 0, songStart = 0, times = [], heard = false;
  // iPhones and iPads only allow sound after a real tap. Pulling the white back doesn't count, so they chalk the cue first.
  const needsTap = !still && !!window.CSS?.supports('-webkit-touch-callout', 'none');
  const wake = () => {
    if (!audio) {
      try { navigator.audioSession.type = 'playback'; } catch {} // or an iPhone on silent plays nothing
      audio = new (window.AudioContext || window.webkitAudioContext)();
      audio.addEventListener('statechange', firstSound);
    }
    if (audio.state !== 'running') audio.resume();
  };
  function firstSound() {
    if (heard || audio.state !== 'running') return;
    heard = true;
    $('.hear')?.setAttribute('hidden', '');
    if (state === 'hang' || state === 'done') songStart = audio.currentTime - (performance.now() - hungAt) / 1000; // join in, in time with the lights
    else if (state === 'aim' && needsTap) { $('.prompt p').textContent = pull; for (const t of [0, 0.13, 0.26]) sleigh(audio.currentTime + t, 0.16); }
  }
  const pull = $('.prompt p').textContent;
  if (needsTap) {
    $('.prompt p').textContent = 'Tap to chalk your cue.';
    document.addEventListener('touchend', wake);
  }
  function tone(freq, vol, len, type = 'sine', at = audio?.currentTime) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(audio.destination); o.start(at); o.stop(at + len);
  }
  const click = (v) => {
    const now = performance.now();
    if (now - lastClick < 12 || audio?.state !== 'running') return;
    lastClick = now;
    tone(1900 + Math.random() * 500, Math.min(0.22, v / 5000), 0.045, 'triangle');
  };
  const pitch = (semi) => 783.99 * 2 ** (semi / 12); // G major, music-box register
  const bell = (semi, at, vol = 0.15) => { const f = pitch(semi); tone(f, vol, 1.3, 'sine', at); tone(f * 2.76, vol * 0.22, 0.5, 'sine', at); tone(f * 5.4, vol * 0.08, 0.2, 'sine', at); };
  let shaker;
  function sleigh(at, vol) {
    if (!shaker) {
      shaker = audio.createBuffer(1, audio.sampleRate * 0.09, audio.sampleRate);
      const d = shaker.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    }
    const n = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    n.buffer = shaker; f.type = 'highpass'; f.frequency.value = 6500; g.gain.value = vol;
    n.connect(f).connect(g).connect(audio.destination); n.start(at);
  }
  // Written a bar ahead of the clock, so it stays in time however busy the phone is.
  let queue = [];
  function writeSong(lead) {
    let b = 0;
    times = SONG.map(([, len]) => { const t = lead + b * BEAT; b += len; return t; });
    queue = SONG.map(([semi], i) => ({ t: times[i], play: (at) => bell(semi, at) }));
    CHORDS.forEach((chord, bar) => {
      const at = (beat) => lead + (bar * 4 + beat) * BEAT;
      queue.push({ t: at(0), play: (x) => tone(pitch(chord[0] - 24), 0.1, 0.9, 'triangle', x) });
      queue.push({ t: at(2), play: (x) => tone(pitch(chord[2] - 24), 0.07, 0.7, 'triangle', x) });
      for (const beat of [1, 3]) queue.push({ t: at(beat), play: (x) => chord.forEach((n) => tone(pitch(n - 12), 0.028, 0.45, 'sine', x)) });
      if (bar > 3) for (const beat of [0, 1, 2, 3]) queue.push({ t: at(beat), play: (x) => sleigh(x, beat % 2 ? 0.1 : 0.06) });
    });
    queue.sort((p, q) => p.t - q.t);
  }
  setInterval(() => {
    if (!audio || !queue.length || document.hidden) return;
    while (queue.length && queue[0].t < audio.currentTime - songStart + 0.6) {
      const n = queue.shift(), at = songStart + n.t;
      if (at > audio.currentTime - 0.05) n.play(Math.max(at, audio.currentTime));
    }
  }, 100);
  document.addEventListener('visibilitychange', () => { if (audio) document.hidden ? audio.suspend() : audio.resume(); });

  // ---- Play ----
  function shoot(angle, power) {
    if (state !== 'aim') return;
    wake(); state = 'break'; since = 0; drag = null;
    const v = H * (1.9 + 2.1 * power);
    cue.vx = Math.sin(angle) * v; cue.vy = -Math.cos(angle) * v;
    tone(240, 0.25, 0.09, 'triangle');
    navigator.vibrate?.(20);
    if (needsTap && !heard) $('.hear')?.removeAttribute('hidden');
    document.body.classList.add('shot'); stage.removeAttribute('role'); stage.removeAttribute('tabindex');
  }

  function step(dt) {
    const all = [cue, ...balls];
    for (const b of all) {
      if (b.gone) { b.s = Math.max(0, b.s - dt * 7); continue; }
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += (b.vx / r) * dt * 0.6;
      const v = Math.hypot(b.vx, b.vy), k = v ? Math.max(0, v - (v * 0.55 + 60) * dt) / v : 0;
      b.vx *= k; b.vy *= k;
      if (pockets.some((p) => Math.hypot(p.x - b.x, p.y - b.y) < r * 1.62)) { b.gone = true; if (audio?.state === 'running') tone(110, 0.16, 0.16); continue; }
      const lo = rail + r, hx = W - rail - r, hy = H - rail - r;
      if (b.x < lo) { b.x = lo; b.vx = Math.abs(b.vx) * 0.8; } else if (b.x > hx) { b.x = hx; b.vx = -Math.abs(b.vx) * 0.8; }
      if (b.y < lo) { b.y = lo; b.vy = Math.abs(b.vy) * 0.8; } else if (b.y > hy) { b.y = hy; b.vy = -Math.abs(b.vy) * 0.8; }
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (a.gone || b.gone) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (!d || d >= 2 * r) continue;
      const nx = dx / d, ny = dy / d, o = (2 * r - d) / 2;
      a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const m = rel * 0.97; a.vx -= m * nx; a.vy -= m * ny; b.vx += m * nx; b.vy += m * ny;
      if (rel > 60) click(rel);
    }
  }

  function hangUp() {
    state = 'hang'; since = 0; hungAt = performance.now();
    writeSong(0.7);
    if (audio) songStart = audio.currentTime;
    balls.sort((a, b) => a.n - b.n).forEach((b, i) =>
      Object.assign(b, { x0: b.x, y0: b.y, s0: b.s, a0: b.a % (2 * Math.PI), land: times[i], lit: false }));
    table.end = times[14] + 0.5;
    played = 15;
  }

  function open(focus) {
    if (opened) return;
    opened = true;
    document.body.classList.add('open');
    if (focus) $('#message').focus({ preventScroll: true });
  }

  function straightToMessage() {
    hangUp(); queue = [];
    balls.forEach((b) => { b.land = 0; b.lit = true; });
    tableA = 0; frameA = 0; cue.s = 0; state = 'done';
    document.body.classList.add('shot'); open(false);
    requestAnimationFrame(draw);
  }

  // ---- Draw ----
  const flakes = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), q: 0.8 + Math.random() * 2, p: Math.random() * 7 }));
  function put(b, x, y, q, flat) {
    const s = (q / r) * (2 * r + 2);
    if (q < 0.5) return;
    if (!flat) { ctx.fillStyle = 'rgba(0,0,0,.3)'; circle(ctx, x + q * 0.2, y + q * 0.3, q); ctx.fill(); }
    ctx.save(); ctx.translate(x, y); ctx.rotate(b.a);
    ctx.drawImage(sprites[b.n], -s / 2, -s / 2, s, s); ctx.restore();
    ctx.drawImage(shade, x - s / 2, y - s / 2, s, s);
  }

  function draw(now = 0) {
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.clearRect(0, 0, W, H);
    if (tableA > 0) { ctx.globalAlpha = tableA; ctx.drawImage(table.art, 0, 0, W, H); ctx.globalAlpha = 1; }

    if (state === 'aim') {
      const idle = touched ? 0 : (1 - Math.cos(now / 520)) * 0.5;
      const a = drag ? drag.a : 0, pull = r * (1.5 + (drag ? drag.p * 5 : idle * 1.6));
      ctx.save(); ctx.translate(cue.x, cue.y); ctx.rotate(a);
      if (drag) {
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.setLineDash([2, 9]); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -r * 1.6); ctx.lineTo(0, table.base - cue.y + r * 2); ctx.stroke(); ctx.setLineDash([]);
      }
      const L = H, stick = (x, c0, c1) => {
        ctx.fillStyle = c0; ctx.beginPath(); ctx.moveTo(x - r * 0.17, pull); ctx.lineTo(x + r * 0.17, pull); ctx.lineTo(x + r * 0.42, pull + L); ctx.lineTo(x - r * 0.42, pull + L); ctx.fill();
        if (c1) { ctx.fillStyle = c1; ctx.fillRect(x - r * 0.17, pull, r * 0.34, r * 0.3); ctx.fillStyle = '#fff'; ctx.fillRect(x - r * 0.18, pull + r * 0.3, r * 0.36, r * 0.4); }
      };
      stick(5, 'rgba(0,0,0,.25)'); stick(0, '#dda760', '#f8029a');
      ctx.restore();
    }
    if (frameA > 0 && tableA > 0) {
      const k = 1 + (1 - frameA) * 0.18;
      ctx.save(); ctx.globalAlpha = frameA; ctx.translate(W / 2, table.apex); ctx.scale(k, k); ctx.translate(-W / 2, -table.apex);
      ctx.drawImage(table.frame, 0, 0, W, H); ctx.restore();
    }

    if (state === 'hang' || state === 'done') {
      const g = hang(0), wire = state === 'done' ? 1 : Math.min(1, since / 0.8);
      ctx.strokeStyle = '#c9a04a'; ctx.lineWidth = 1.6; ctx.globalAlpha = wire; ctx.beginPath(); ctx.moveTo(0, g.y0);
      for (let s = 0; s < 3; s++) ctx.quadraticCurveTo((W / 3) * (s + 0.5), g.y0 + g.sag * 2, (W / 3) * (s + 1), g.y0);
      ctx.stroke(); ctx.globalAlpha = 1;
      if (cue.s > 0) put(cue, cue.x, cue.y, r * cue.s);
      balls.forEach((b, i) => {
        const h = hang(i), t = state === 'done' ? 1 : Math.max(0, Math.min(1, (since - b.land + 0.5) / 0.5));
        const e = t < 1 ? 1 - Math.pow(1 - t, 3) : 1;
        const sway = still || !b.lit ? 0 : Math.sin(now / 900 + i * 0.7) * 1.4;
        b.hx = b.x0 + (h.x + sway - b.x0) * e; b.hy = b.y0 + (h.y - b.y0) * e;
        const q = r * b.s0 + (h.q - r * b.s0) * e; b.a = b.a0 * (1 - e);
        if (b.lit) {
          const z = q * (4.6 + (b.pop || 0) * 3); b.pop = Math.max(0, (b.pop || 0) - 0.04);
          ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = still ? 0.8 : 0.72 + 0.2 * Math.sin(now / 640 + i * 1.7);
          ctx.drawImage(glow, b.hx - z / 2, b.hy - z / 2, z, z); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        }
        put(b, b.hx, b.hy, q, b.lit);
      });
    } else {
      for (const b of balls) put(b, b.x, b.y, r * b.s);
      put(cue, cue.x, cue.y, r * cue.s);
    }

    if (!still) {
      ctx.fillStyle = '#fff';
      for (const f of flakes) {
        ctx.globalAlpha = (0.25 + f.q * 0.2) * (0.45 + 0.55 * tableA);
        circle(ctx, ((f.x + Math.sin(now / 2600 + f.p) * 0.02) % 1) * W, ((f.y + (now / 1000) * 0.016 * (0.5 + f.q)) % 1) * H, f.q); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  let last = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.033, (now - last) / 1000 || 0); last = now;
    if (state === 'done' && scrollY > H) return;
    since = state === 'hang' || state === 'done' ? (now - hungAt) / 1000 : since + dt;
    if (state !== 'aim' || drag) frameA = Math.max(0, frameA - dt * 3.2);
    else frameA = Math.min(1, frameA + dt * 4);
    if (state === 'break') {
      for (let i = 0; i < 10; i++) step(dt / 10);
      const moving = [cue, ...balls].some((b) => !b.gone && Math.hypot(b.vx, b.vy) > 14);
      if (since > 3 || (since > 1 && !moving)) hangUp();
    } else if (state === 'hang') {
      tableA = Math.max(0, tableA - dt * 0.8); cue.s = Math.max(0, cue.s - dt * 3);
      balls.forEach((b, i) => { if (!b.lit && since >= b.land) { b.lit = true; b.pop = 1; } });
      if (since > table.end) { open(true); state = 'done'; }
    }
    // the lights keep time with the rest of the song
    if (state === 'done' && !heard && since > times.at(-1)) $('.hear')?.setAttribute('hidden', '');
    if (state === 'done') while (played < times.length && since >= times[played]) balls[played++ % 15].pop = 1;
    draw(now);
  }

  // ---- Input ----
  const stage = $('#stage');
  const aim = (e) => {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    // Always up the table, near enough to the middle that nobody misses their own present.
    drag.a = Math.max(-0.3, Math.min(0.3, Math.atan2(-dx, Math.max(dy, 24))));
    drag.p = Math.min(1, Math.max(0, dy) / (H * 0.17)); drag.far = dy;
  };
  stage.addEventListener('pointerdown', (e) => {
    if (state !== 'aim' || e.button) return;
    wake(); touched = true; drag = { x: e.clientX, y: e.clientY, a: 0, p: 0, far: 0 };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', (e) => drag && aim(e));
  stage.addEventListener('pointerup', () => { if (!drag) return; if (drag.far > 18) return shoot(drag.a, drag.p); drag = null; touched = false; if (++taps > 2) shoot(0, 0.7); });
  stage.addEventListener('pointercancel', () => { drag = null; });
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shoot(0.05, 0.85); }
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'done') return;
    const i = balls.findIndex((b, k) => Math.hypot(b.hx - e.clientX, b.hy - e.clientY - scrollY) < hang(k).q * 1.5);
    if (i >= 0) { wake(); balls[i].pop = 1; bell(SONG[i][0]); if (still) draw(); }
  });
  let lastW = 0;
  addEventListener('resize', () => { // ignore the address bar sliding away
    if (innerWidth === lastW && state !== 'aim') return;
    lastW = innerWidth; layout(); if (still) draw();
  });
  const start = () => { lastW = innerWidth; layout(); if (still) straightToMessage(); else requestAnimationFrame(tick); };
  document.fonts.load('700 20px Archivo').then(start, start);
})();
