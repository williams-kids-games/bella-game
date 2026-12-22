/*
  Bella's Marble Maze
  Tilt the maze to roll your marble to the flag.
  Bella's ideas: pick boy or girl, pick a marble color, then Race, Hit or Free Play.
*/
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var input = BellaInput.createInput();
  input.attach(window, document);
  var keyLabel = BellaInput.keyLabel;

  var FONT = '"Arial Rounded MT Bold", "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
  var W = 0, H = 0, DPR = 1, U = 1;

  // ---------- Bella's marble colors ----------
  var COLORS = {
    boy: [
      { name: 'Sky Blue', c: '#5ec8ff' },
      { name: 'Ocean Blue', c: '#1e88e5' },
      { name: 'Navy Blue', c: '#2340b8' },
      { name: 'Emerald', c: '#1fc274' },
      { name: 'Forest Green', c: '#17864a' },
      { name: 'Gold', c: '#f5b301' }
    ],
    girl: [
      { name: 'Yellow', c: '#ffe14d' },
      { name: 'Blue', c: '#6fb8ff' },
      { name: 'Purple', c: '#9b59f5' },
      { name: 'Pink', c: '#ff8cc6' },
      { name: 'Fuchsia', c: '#e8169c' }
    ]
  };

  var MODES = [
    { id: 'race', name: 'Race', emoji: '\uD83C\uDFC1', words: 'Beat the clock!' },
    { id: 'hit', name: 'Hit', emoji: '\u2B50', words: 'Hit all the stars!' },
    { id: 'free', name: 'Free Play', emoji: '\uD83C\uDF88', words: 'Roll anywhere!' },
    { id: 'practice', name: 'Practice', emoji: '\uD83E\uDDEA', words: 'Test any maze!' }
  ];
  var MODE_COLORS = ['#ff7b54', '#ffcf3f', '#5be3a0', '#7fb2ff'];

  // Bella: "Every time I finish that level, I want it to become a horse game.
  // Then a dog game, and a dolphin game."
  var THEMES = [
    { name: 'Marble', hero: null, treat: null, one: 'star', many: 'stars',
      floor: ['#f6e3b4', '#e8c98a'], wall: ['#8a4f2a', '#b06a3b'], dot: 'rgba(160,110,50,0.15)', hole: ['#000', '#1d1030'] },
    { name: 'Horse', hero: '\uD83D\uDC0E', treat: '\uD83E\uDD55', one: 'carrot', many: 'carrots',
      floor: ['#b9e88f', '#8fcf6a'], wall: ['#7a5230', '#f4efe4'], dot: 'rgba(40,120,40,0.25)', hole: ['#3b2412', '#5c3b1e'] },
    { name: 'Dog', hero: '\uD83D\uDC15', treat: '\uD83E\uDDB4', one: 'bone', many: 'bones',
      floor: ['#e3f5c9', '#c3e6a2'], wall: ['#1f6b2e', '#36a04a'], dot: 'rgba(60,120,40,0.2)', hole: ['#2a1a0c', '#4a3018'] },
    { name: 'Dolphin', hero: '\uD83D\uDC2C', treat: '\uD83D\uDC1F', one: 'fish', many: 'fish',
      floor: ['#8fdcff', '#3a9fe0'], wall: ['#e0625a', '#ff9a8a'], dot: 'rgba(255,255,255,0.35)', hole: ['#04163a', '#0b2d66'] },
    // Bella: "a unicorn, and the unicorn can do rainbows"
    { name: 'Unicorn', hero: '\uD83E\uDD84', treat: '\u2728', one: 'sparkle', many: 'sparkles', rainbow: true,
      floor: ['#f3e1ff', '#d9c2ff'], wall: ['#b79cf0', '#ffffff'], dot: 'rgba(255,255,255,0.6)', hole: ['#2b1450', '#4a2a80'] },
    // Bella: "a kitty. The kitty's eating kitty food"
    { name: 'Kitty', hero: '\uD83D\uDC08', treat: '\uD83E\uDD6B', one: 'kitty food', many: 'kitty food',
      floor: ['#ffe9d1', '#f5cfa6'], wall: ['#e2728f', '#ffb3c6'], dot: 'rgba(200,120,80,0.2)', hole: ['#3a1a10', '#5a2c1c'] }
  ];
  function theme() { return game.mode === 'free' ? THEMES[0] : THEMES[game.level % THEMES.length]; }
  function themeOf(level) { return THEMES[level % THEMES.length]; }

  // Bella: "easy, medium, hard, extra hard"
  var DIFFS = [
    { name: 'Easy', emoji: '\uD83D\uDE42', words: 'No holes. Slow.', color: '#5be3a0', speed: 0, holes: -1 },
    { name: 'Medium', emoji: '\uD83D\uDE03', words: 'Some holes.', color: '#ffcf3f', speed: 1, holes: 0 },
    { name: 'Hard', emoji: '\uD83D\uDE2C', words: 'More holes. Fast!', color: '#ff9a3c', speed: 2.5, holes: 1 },
    { name: 'Extra Hard', emoji: '\uD83D\uDD25', words: 'So many holes!', color: '#ff4f6b', speed: 4, holes: 2 }
  ];

  var ACTION_WORDS = { choose: 'Go!', back: 'Back', pause: 'Pause', up: 'Tilt', down: 'Tilt', left: 'Tilt', right: 'Tilt', escape: 'Back' };
  var COLOR_HEX = { red: '#ff3b3b', blue: '#2f7bff', teal: '#19c3b5', yellow: '#ffd21f' };

  // ---------- Saved stuff (only in this browser) ----------
  var SAVE_KEY = 'bellaMarbleMaze.save.v1';
  var save = { gender: null, color: 0, best: {} };
  try {
    var s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (s && typeof s === 'object') {
      if (s.gender === 'boy' || s.gender === 'girl') save.gender = s.gender;
      if (typeof s.color === 'number') save.color = s.color;
      if (s.best && typeof s.best === 'object') save.best = s.best;
    }
  } catch (e) { /* no saving, that's ok */ }
  function writeSave() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* ignore */ }
  }

  // ---------- Screen size ----------
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    U = Math.min(W, H) / 100;
  }
  window.addEventListener('resize', resize);
  resize();

  // Keep the keys coming to the game, even inside another page.
  function grabFocus() {
    try { window.focus(); } catch (e) { /* ignore */ }
    try { canvas.focus({ preventScroll: true }); } catch (e) { canvas.focus(); }
  }
  window.addEventListener('load', grabFocus);
  window.addEventListener('mousedown', grabFocus);
  window.addEventListener('keydown', function () { Sound.unlock(); }, true);
  grabFocus();

  // ---------- Little helpers ----------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
  }
  function rrect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(str, x, y, size, color, align, weight) {
    ctx.font = (weight || 'bold') + ' ' + Math.round(size) + 'px ' + FONT;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color || '#fff';
    ctx.fillText(str, x, y);
  }
  function outlinedText(str, x, y, size, color) {
    ctx.font = 'bold ' + Math.round(size) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size * 0.18;
    ctx.strokeStyle = 'rgba(40,20,80,0.9)';
    ctx.strokeText(str, x, y);
    ctx.fillStyle = color || '#fff';
    ctx.fillText(str, x, y);
  }
  function marbleColor() {
    var list = COLORS[save.gender || 'girl'];
    return list[clamp(save.color, 0, list.length - 1)].c;
  }

  function drawMarble(x, y, r, color, spin) {
    ctx.save();
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.25, y + r * 0.35, r * 0.95, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    // body
    var g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, shade(color, 0.65));
    g.addColorStop(0.45, color);
    g.addColorStop(1, shade(color, -0.45));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // a pretty swirl inside
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    var a = spin || 0;
    ctx.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    ctx.quadraticCurveTo(x, y, x + Math.cos(a + Math.PI) * r * 0.8, y + Math.sin(a + Math.PI) * r * 0.8);
    ctx.stroke();
    ctx.restore();
    // shine
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.28, r * 0.18, -0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1); }

  // The player: the marble, or the horse, dog or dolphin riding on a glow of your color.
  function drawHero(x, y, r, spin, face) {
    var th = theme();
    if (!th.hero) { drawMarble(x, y, r, marbleColor(), spin); return; }
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = marbleColor();
    ctx.beginPath(); ctx.arc(x, y, r * 1.15, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.lineWidth = r * 0.18;
    ctx.strokeStyle = marbleColor();
    ctx.stroke();
    ctx.translate(x, y);
    ctx.scale(face > 0 ? -1 : 1, 1);  // the emoji faces left; flip it when going right
    text(th.hero, 0, r * 0.05, r * 2.9);
    ctx.restore();
  }

  function drawStar(x, y, r, color, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var rad = i % 2 === 0 ? r : r * 0.45;
      var a = -Math.PI / 2 + i * Math.PI / 5;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fillStyle = color || '#ffd21f';
    ctx.fill();
    ctx.lineWidth = r * 0.15;
    ctx.strokeStyle = '#e39a00';
    ctx.stroke();
    ctx.restore();
  }

  function background(t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#3a2a78');
    g.addColorStop(1, '#1c5f7a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // floating bubbles
    for (var i = 0; i < 14; i++) {
      var bx = ((i * 137) % 100) / 100 * W;
      var by = (((i * 61) % 100) / 100 * H - t * (10 + i % 5 * 6)) % (H + 80);
      if (by < -40) by += H + 80;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.arc(bx, by, 10 + (i % 4) * 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ---------- Touch and click ----------
  var hitboxes = [];
  function addHit(x, y, w, h, fn) { hitboxes.push({ x: x, y: y, w: w, h: h, fn: fn }); }
  var pointer = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
  function pos(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  canvas.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    grabFocus();
    Sound.unlock();
    var p = pos(e);
    for (var i = hitboxes.length - 1; i >= 0; i--) {
      var hb = hitboxes[i];
      if (p.x >= hb.x && p.x <= hb.x + hb.w && p.y >= hb.y && p.y <= hb.y + hb.h) { hb.fn(); return; }
    }
    if (state === 'play') {
      pointer.active = true;
      pointer.id = e.pointerId;
      pointer.ox = pointer.x = p.x;
      pointer.oy = pointer.y = p.y;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    } else if (state === 'howto') {
      startLevel(game.level);
    }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (pointer.active && e.pointerId === pointer.id) {
      var p = pos(e);
      pointer.x = p.x;
      pointer.y = p.y;
    }
  });
  function endPointer(e) { if (e.pointerId === pointer.id) pointer.active = false; }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // ---------- Screens ----------
  var state = 'title';
  var menuIndex = 0;
  var stateTime = 0;
  var howtoBack = 'mode';
  var controlsBack = 'title';
  var captureAction = null;
  var escHold = 0;
  var toast = null;

  function go(next, index) {
    state = next;
    menuIndex = index || 0;
    stateTime = 0;
    escHold = 0;
    pointer.active = false;
  }
  function toastMsg(str) { toast = { text: str, t: 1.8 }; }

  // Moves the menu with the stick. Returns true if it moved.
  function menuMove(count, cols) {
    var n = input.nav;
    if (!n.dx && !n.dy) return false;
    var i = clamp(menuIndex + n.dx + n.dy * cols, 0, count - 1);
    if (i !== menuIndex) { menuIndex = i; Sound.blip(); return true; }
    return false;
  }
  function backPressed() { return input.wasPressed('back') || input.wasPressed('escape'); }

  // ---------- The game ----------
  var game = {
    mode: 'race', level: 0, map: null, time: 0,
    stars: [], holes: [], particles: [], confetti: [],
    tilt: { x: 0, y: 0 }, newBest: false, lockCool: 0, points: 0, diff: 1
  };
  var marble = { x: 0, y: 0, vx: 0, vy: 0, spin: 0, falling: 0 };
  var R = 0.3;   // marble size in tiles: medium, not big

  // Free Play: one big open room. No walls inside, no holes, no flag.
  // Bella: "I just want to get the hang of going side to side."
  var FREE_ROWS = (function () {
    var rows = [], w = 45, h = 29;  // bigger than the screen
    for (var y = 0; y < h; y++) {
      var r = '';
      for (var x = 0; x < w; x++) r += (x === 0 || y === 0 || x === w - 1 || y === h - 1) ? '#' : (x === 22 && y === 14 ? 'S' : '.');
      rows.push(r);
    }
    return rows;
  })();

  function parseLevel(i) {
    var rows = game.mode === 'free' ? FREE_ROWS : LEVELS[i].rows;
    var map = { w: rows[0].length, h: rows.length, rows: rows, start: null, goal: null, stars: [], holes: [] };
    for (var y = 0; y < rows.length; y++) {
      for (var x = 0; x < rows[y].length; x++) {
        var c = rows[y][x];
        if (c === 'S') map.start = { x: x + 0.5, y: y + 0.5 };
        if (c === 'G') map.goal = { x: x + 0.5, y: y + 0.5 };
        if (c === '*') map.stars.push({ x: x + 0.5, y: y + 0.5 });
        if (c === 'O') map.holes.push({ x: x + 0.5, y: y + 0.5 });
      }
    }
    return map;
  }
  function solid(tx, ty) {
    var m = game.map;
    if (tx < 0 || ty < 0 || tx >= m.w || ty >= m.h) return true;
    return m.rows[ty][tx] === '#';
  }

  function startLevel(i) {
    game.level = i;
    game.map = parseLevel(i);
    game.time = 0;
    game.tilt = { x: 0, y: 0 };
    game.particles = [];
    game.confetti = [];
    game.newBest = false;
    game.stars = game.map.stars.map(function (s) { return { x: s.x, y: s.y, hit: false, pop: 0 }; });
    if (game.mode === 'free') game.stars = [];  // Bella: no stars, just a big field
    game.holes = holesFor(game.level, game.diff);
    resetMarble();
    Sound.choose();
    go('play');
    var th = theme();
    if (th.hero && game.mode !== 'free') toastMsg(th.hero + ' ' + th.name + ' game! Get the ' + th.many + '!');
  }
  // Holes depend on how hard you picked, and get more every maze.
  // They are never put where they would block the flag or a star.
  function holesFor(level, diff) {
    if (game.mode === 'free' || DIFFS[diff].holes < 0) return [];
    var m = game.map;
    var holes = m.holes.slice();
    var extra = [0, 1 + Math.floor(level / 2), 2 + level, 3 + Math.round(level * 1.5)][diff];
    if (!extra) return holes;
    var seed = level * 97 + diff * 13 + 7;
    function rand() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var spots = [];
    for (var y = 1; y < m.h - 1; y++) for (var x = 1; x < m.w - 1; x++) {
      if (m.rows[y][x] !== '.') continue;
      if (Math.abs(x + 0.5 - m.start.x) + Math.abs(y + 0.5 - m.start.y) < 3) continue;
      if (Math.abs(x + 0.5 - m.goal.x) + Math.abs(y + 0.5 - m.goal.y) < 2) continue;
      spots.push({ x: x + 0.5, y: y + 0.5 });
    }
    for (var i = spots.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)); var t = spots[i]; spots[i] = spots[j]; spots[j] = t; }
    for (var k = 0; k < spots.length && extra > 0; k++) {
      holes.push(spots[k]);
      if (canReachAll(holes)) extra--; else holes.pop();
    }
    return holes;
  }
  function canReachAll(holes) {
    var m = game.map;
    var blocked = {};
    for (var i = 0; i < holes.length; i++) blocked[Math.floor(holes[i].x) + ',' + Math.floor(holes[i].y)] = true;
    var sx = Math.floor(m.start.x), sy = Math.floor(m.start.y);
    var seen = {}; seen[sx + ',' + sy] = true;
    var q = [[sx, sy]];
    while (q.length) {
      var p = q.shift();
      var d = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var j = 0; j < 4; j++) {
        var nx = p[0] + d[j][0], ny = p[1] + d[j][1], key = nx + ',' + ny;
        if (seen[key] || blocked[key] || solid(nx, ny)) continue;
        seen[key] = true;
        q.push([nx, ny]);
      }
    }
    var need = m.stars.concat([m.goal]);
    for (var n = 0; n < need.length; n++) if (!seen[Math.floor(need[n].x) + ',' + Math.floor(need[n].y)]) return false;
    return true;
  }
  function freeStar() {
    var m = game.map;
    for (var tries = 0; tries < 50; tries++) {
      var x = 1.5 + Math.floor(Math.random() * (m.w - 2)), y = 1.5 + Math.floor(Math.random() * (m.h - 2));
      if (Math.abs(x - marble.x) + Math.abs(y - marble.y) > 4) return { x: x, y: y, hit: false, pop: 0 };
    }
    return { x: 1.5, y: 1.5, hit: false, pop: 0 };
  }
  function resetMarble() {
    marble.x = game.map.start.x;
    marble.y = game.map.start.y;
    marble.vx = marble.vy = 0;
    marble.falling = 0;
    game.trail = [];
  }
  var POINTS_PER_STAR = 10;
  var POINTS_PER_SPEED = 40;  // every 40 points, it gets a little harder
  var MAX_HARD = 8;
  // How hard it is right now: your pick, plus which maze, plus your points.
  function hardness() {
    if (game.mode === 'free') return 0;
    var h = DIFFS[game.diff].speed + game.level * 0.4 + Math.floor(game.points / POINTS_PER_SPEED) * 0.5;
    return Math.min(MAX_HARD, h);
  }
  function speedNumber() { return Math.floor(hardness()) + 1; }
  function starsLeft() {
    var n = 0;
    for (var i = 0; i < game.stars.length; i++) if (!game.stars[i].hit) n++;
    return n;
  }
  function burst(x, y, color, count) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2, sp = 1 + Math.random() * 3;
      game.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6 + Math.random() * 0.4, color: color });
    }
  }

  function updatePlay(dt) {
    if (input.wasPressed('pause') || input.wasPressed('escape')) { Sound.back(); go('pause'); return; }

    if (game.mode === 'race' && marble.falling === 0) game.time += dt;
    if (game.lockCool > 0) game.lockCool -= dt;

    // Which way is the maze tilted? Stick, or a finger on the screen.
    var tx = (input.isHeld('right') ? 1 : 0) - (input.isHeld('left') ? 1 : 0);
    var ty = (input.isHeld('down') ? 1 : 0) - (input.isHeld('up') ? 1 : 0);
    if (pointer.active) {
      var dx = (pointer.x - pointer.ox) / (U * 10);
      var dy = (pointer.y - pointer.oy) / (U * 10);
      var len = Math.sqrt(dx * dx + dy * dy);
      if (len > 1) { dx /= len; dy /= len; }
      if (len > 0.12) { tx = dx; ty = dy; }
    }
    if (tx && ty && !pointer.active) { tx *= 0.7071; ty *= 0.7071; }
    // Ease the tilt in and out so it doesn't feel jerky.
    var ease = Math.min(1, dt * 7);
    game.tilt.x += (tx - game.tilt.x) * ease;
    game.tilt.y += (ty - game.tilt.y) * ease;

    // Falling in a hole
    if (marble.falling > 0) {
      marble.falling += dt * 2;
      if (marble.falling >= 1) { resetMarble(); toastMsg('Oops! Try again!'); }
      updateParticles(dt);
      return;
    }

    // Bella: "the higher the points, the harder it gets."
    var hard = hardness();
    var ACCEL = 9 + hard * 1.6;     // how strong the tilt pulls
    var DRAG = 1.9 - hard * 0.18;   // how fast it slows down (less = slippery)
    var MAX = 5.5 + hard * 0.7;     // top speed, tiles per second
    marble.vx += game.tilt.x * ACCEL * dt;
    marble.vy += game.tilt.y * ACCEL * dt;
    var damp = Math.exp(-DRAG * dt);
    marble.vx *= damp;
    marble.vy *= damp;
    var sp = Math.sqrt(marble.vx * marble.vx + marble.vy * marble.vy);
    if (sp > MAX) { marble.vx *= MAX / sp; marble.vy *= MAX / sp; }

    var steps = Math.max(1, Math.ceil(sp * dt / 0.1));
    for (var s = 0; s < steps; s++) {
      marble.x += marble.vx * dt / steps;
      marble.y += marble.vy * dt / steps;
      collide();
    }
    marble.spin += sp * dt * 2.2;
    if (marble.vx > 0.3) marble.face = 1; else if (marble.vx < -0.3) marble.face = -1;
    // The unicorn leaves a rainbow behind it.
    if (theme().rainbow) {
      var tr = game.trail, lastP = tr[tr.length - 1];
      if (!lastP || Math.abs(lastP.x - marble.x) + Math.abs(lastP.y - marble.y) > 0.08) tr.push({ x: marble.x, y: marble.y });
      if (tr.length > 60) tr.shift();
    }

    // Stars
    for (var i = 0; i < game.stars.length; i++) {
      var st = game.stars[i];
      if (st.hit) { st.pop += dt; continue; }
      var ddx = st.x - marble.x, ddy = st.y - marble.y;
      if (ddx * ddx + ddy * ddy < 0.5 * 0.5) {
        st.hit = true;
        Sound.star();
        burst(st.x, st.y, '#ffd21f', 16);
        var before = speedNumber();
        game.points += POINTS_PER_STAR;
        game.pointPop = 0.6;
        if (game.mode === 'free') {
          toastMsg('+' + POINTS_PER_STAR + '!');
          game.stars.push(freeStar());
        } else if (speedNumber() > before) {
          toastMsg('\u26A1 Harder! Speed ' + speedNumber() + '!');
          Sound.win();
        } else {
          var left = starsLeft();
          toastMsg(left ? '+' + POINTS_PER_STAR + '!  ' + left + ' more!' : 'All ' + theme().many + '! Go to the flag!');
        }
      }
    }

    // Holes
    for (var h = 0; h < game.holes.length; h++) {
      var ho = game.holes[h];
      var hx = ho.x - marble.x, hy = ho.y - marble.y;
      if (hx * hx + hy * hy < 0.3 * 0.3) {
        marble.falling = 0.001;
        marble.x = ho.x; marble.y = ho.y;
        marble.vx = marble.vy = 0;
        Sound.fall();
      }
    }

    // Goal
    var g = game.map.goal;
    var gx = g ? g.x - marble.x : 99, gy = g ? g.y - marble.y : 99;
    if (gx * gx + gy * gy < 0.42 * 0.42) {
      if (starsLeft() > 0) {
        if (game.lockCool <= 0) {
          Sound.locked();
          toastMsg('Get every ' + theme().one + ' first!');
          game.lockCool = 1.5;
        }
      } else {
        winLevel();
        return;
      }
    }

    updateParticles(dt);
  }

  function collide() {
    var minX = Math.floor(marble.x - R), maxX = Math.floor(marble.x + R);
    var minY = Math.floor(marble.y - R), maxY = Math.floor(marble.y + R);
    for (var ty = minY; ty <= maxY; ty++) {
      for (var tx = minX; tx <= maxX; tx++) {
        if (!solid(tx, ty)) continue;
        var cx = clamp(marble.x, tx, tx + 1);
        var cy = clamp(marble.y, ty, ty + 1);
        var dx = marble.x - cx, dy = marble.y - cy;
        var d2 = dx * dx + dy * dy;
        if (d2 >= R * R) continue;
        var d = Math.sqrt(d2);
        var nx, ny;
        if (d < 1e-6) { nx = 0; ny = -1; d = 0; } else { nx = dx / d; ny = dy / d; }
        marble.x += nx * (R - d);
        marble.y += ny * (R - d);
        var vn = marble.vx * nx + marble.vy * ny;
        if (vn < 0) {
          if (-vn > 1.2) Sound.bump(-vn);
          marble.vx -= 1.35 * vn * nx;
          marble.vy -= 1.35 * vn * ny;
        }
      }
    }
  }

  function updateParticles(dt) {
    var list = game.particles;
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.92; p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) list.splice(i, 1);
    }
  }

  function winLevel() {
    Sound.win();
    if (game.mode === 'race') {
      var key = 'race-' + game.level + '-' + game.diff;
      var best = save.best[key];
      if (!best || game.time < best) { save.best[key] = Math.round(game.time * 10) / 10; game.newBest = true; writeSave(); }
      else game.newBest = false;
    }
    var colors = ['#ff5c8a', '#ffd21f', '#4dd2ff', '#7cff6b', '#b06bff', marbleColor()];
    game.confetti = [];
    for (var i = 0; i < 120; i++) {
      game.confetti.push({
        x: Math.random() * W, y: -Math.random() * H * 0.6,
        vy: 80 + Math.random() * 160, vx: -40 + Math.random() * 80,
        r: 4 + Math.random() * 6, rot: Math.random() * 6, color: colors[i % colors.length]
      });
    }
    go('win');
  }

  // ---------- Update all screens ----------
  function update(dt) {
    stateTime += dt;
    if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }

    switch (state) {
      case 'title':
        menuMove(2, 1);
        if (input.wasPressed('choose')) {
          Sound.choose();
          if (menuIndex === 0) go('gender', save.gender === 'boy' ? 0 : save.gender === 'girl' ? 1 : 0);
          else { controlsBack = 'title'; go('controls'); }
        } else if (input.wasPressed('escape')) {
          // Arcade exit rule: Escape on the title screen goes back to the Williams Arcade.
          try { window.parent.postMessage({ type: 'williams-arcade:exit' }, '*'); } catch (e) { /* not in the arcade */ }
        }
        break;

      case 'gender':
        menuMove(2, 2);
        if (input.wasPressed('choose')) pickGender(menuIndex);
        else if (backPressed()) { Sound.back(); go('title'); }
        break;

      case 'color':
        var list = COLORS[save.gender];
        menuMove(list.length, 3);
        if (input.wasPressed('choose')) pickColor(menuIndex);
        else if (backPressed()) { Sound.back(); go('gender', save.gender === 'boy' ? 0 : 1); }
        break;

      case 'mode':
        menuMove(MODES.length, MODES.length);
        if (input.wasPressed('choose')) pickMode(menuIndex);
        else if (backPressed()) { Sound.back(); go('color', save.color); }
        break;

      case 'diff':
        menuMove(DIFFS.length, DIFFS.length);
        if (input.wasPressed('choose')) pickDiff(menuIndex);
        else if (backPressed()) { Sound.back(); diffBack(); }
        break;

      case 'pick':
        menuMove(LEVELS.length, 4);
        if (input.wasPressed('choose')) pickMaze(menuIndex);
        else if (backPressed()) { Sound.back(); go('mode', MODES.indexOf(currentMode())); }
        break;

      case 'howto':
        if (input.wasPressed('choose') || input.wasPressed('pause')) startLevel(game.level);
        else if (backPressed()) { Sound.back(); go(howtoBack, howtoBack === 'pause' ? 1 : howtoBack === 'mode' ? MODES.indexOf(currentMode()) : game.diff); }
        break;

      case 'play':
        updatePlay(dt);
        break;

      case 'pause':
        menuMove(4, 1);
        if (input.wasPressed('choose')) pauseChoice(menuIndex);
        else if (backPressed() || input.wasPressed('pause')) { Sound.choose(); go('play'); }
        break;

      case 'win':
        updateConfetti(dt);
        menuMove(2, 1);
        if (input.wasPressed('choose') || input.wasPressed('pause')) winChoice(menuIndex);
        else if (backPressed()) { Sound.back(); go('mode', MODES.indexOf(currentMode())); }
        break;

      case 'controls':
        menuMove(4, 1);
        if (input.wasPressed('choose')) controlsChoice(menuIndex);
        else if (backPressed()) { Sound.back(); leaveControls(); }
        break;

      case 'ctest':
        // Buttons here only light up. Hold Escape to go back.
        if (input.isCodeHeld('Escape')) {
          escHold += dt;
          if (escHold >= 1) { Sound.back(); go('controls', 0); }
        } else escHold = 0;
        break;

      case 'cchange':
        menuMove(4, 1);
        if (input.wasPressed('choose')) changeChoice(menuIndex);
        else if (backPressed()) { Sound.back(); go('controls', 1); }
        break;

      case 'ccapture':
        var codes = input.frameCodes();
        if (codes.length) {
          var code = codes[0];
          if (code === 'Escape') { Sound.back(); go('cchange', CHANGE_ACTIONS.indexOf(captureAction)); }
          else {
            input.setBinding(captureAction, code);
            Sound.choose();
            toastMsg(ACTION_WORDS[captureAction] + ' is now ' + keyLabel(code) + '!');
            go('cchange', CHANGE_ACTIONS.indexOf(captureAction));
          }
        }
        break;
    }
  }

  function currentMode() {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].id === game.mode) return MODES[i];
    return MODES[0];
  }
  function pickGender(i) {
    Sound.choose();
    var g = i === 0 ? 'boy' : 'girl';
    if (save.gender !== g) save.color = 0;
    save.gender = g;
    writeSave();
    go('color', clamp(save.color, 0, COLORS[g].length - 1));
  }
  function pickColor(i) {
    Sound.choose();
    save.color = i;
    writeSave();
    go('mode', MODES.indexOf(currentMode()));
  }
  function pickMode(i) {
    Sound.choose();
    game.mode = MODES[i].id;
    game.level = 0;
    game.points = 0;
    if (game.mode === 'practice') go('pick', 0);
    else if (game.mode === 'free') { game.diff = 0; howtoBack = 'mode'; go('howto'); }
    else go('diff', game.diff);
  }
  function pickMaze(i) {
    Sound.choose();
    game.level = i;
    game.points = 0;
    go('diff', game.diff);
  }
  function diffBack() {
    if (game.mode === 'practice') go('pick', game.level);
    else go('mode', MODES.indexOf(currentMode()));
  }
  function pickDiff(i) {
    Sound.choose();
    game.diff = i;
    howtoBack = 'diff';
    go('howto');
  }
  function pauseChoice(i) {
    Sound.choose();
    if (i === 0) go('play');
    else if (i === 1) { howtoBack = 'pause'; go('howto'); }
    else if (i === 2) { controlsBack = 'pause'; go('controls'); }
    else go('title');
  }
  function winChoice(i) {
    Sound.choose();
    if (game.mode === 'practice') {
      if (i === 0) startLevel(game.level);
      else go('pick', game.level);
    } else if (i === 0) {
      var next = game.level + 1 < LEVELS.length ? game.level + 1 : 0;
      if (next === 0) game.points = 0;
      startLevel(next);
    } else go('mode', MODES.indexOf(currentMode()));
  }
  function leaveControls() {
    if (controlsBack === 'pause') go('pause', 2);
    else go('title', 1);
  }
  function controlsChoice(i) {
    Sound.choose();
    if (i === 0) { input.resetCounts(); go('ctest'); }
    else if (i === 1) go('cchange');
    else if (i === 2) { input.resetBindings(); toastMsg('Back to normal!'); }
    else leaveControls();
  }
  var CHANGE_ACTIONS = ['choose', 'back', 'pause'];
  function changeChoice(i) {
    if (i < CHANGE_ACTIONS.length) {
      Sound.choose();
      captureAction = CHANGE_ACTIONS[i];
      go('ccapture');
    } else { Sound.back(); go('controls', 1); }
  }

  function updateConfetti(dt) {
    for (var i = 0; i < game.confetti.length; i++) {
      var c = game.confetti[i];
      c.y += c.vy * dt; c.x += c.vx * dt + Math.sin(stateTime * 3 + i) * 20 * dt;
      c.rot += dt * 4;
      if (c.y > H + 20) { c.y = -20; c.x = Math.random() * W; }
    }
  }

  // ---------- Drawing ----------
  function draw(t) {
    hitboxes = [];
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    background(t);

    switch (state) {
      case 'title': drawTitle(t); break;
      case 'gender': drawGender(t); break;
      case 'color': drawColor(t); break;
      case 'mode': drawMode(t); break;
      case 'diff': drawDiff(t); break;
      case 'pick': drawPick(t); break;
      case 'howto': drawBoard(t); drawHowTo(t); break;
      case 'play': drawBoard(t); drawHud(); drawTouchStick(); break;
      case 'pause': drawBoard(t); drawHud(); drawPause(t); break;
      case 'win': drawBoard(t); drawWin(t); break;
      case 'controls': drawControlsMenu(t); break;
      case 'ctest': drawControlsTest(t); break;
      case 'cchange': drawChange(t); break;
      case 'ccapture': drawCapture(t); break;
    }

    if (toast) {
      var a = Math.min(1, toast.t * 3);
      ctx.globalAlpha = a;
      var tw = Math.min(W * 0.9, U * 70);
      rrect(W / 2 - tw / 2, H - U * 16, tw, U * 10, U * 5);
      ctx.fillStyle = 'rgba(30,15,70,0.85)';
      ctx.fill();
      text(toast.text, W / 2, H - U * 11, U * 5, '#fff');
      ctx.globalAlpha = 1;
    }
  }

  function bigButton(x, y, w, h, label, selected, t, fn, color) {
    var bob = selected ? Math.sin(t * 6) * U * 0.6 : 0;
    ctx.save();
    if (selected) { ctx.shadowColor = 'rgba(255,230,120,0.9)'; ctx.shadowBlur = U * 4; }
    rrect(x, y + bob, w, h, Math.min(h / 2, U * 5));
    ctx.fillStyle = selected ? (color || '#ffcf3f') : 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = U * 0.6;
    ctx.strokeStyle = selected ? '#fff' : 'rgba(255,255,255,0.4)';
    rrect(x, y + bob, w, h, Math.min(h / 2, U * 5));
    ctx.stroke();
    text(label, x + w / 2, y + h / 2 + bob, Math.min(h * 0.45, U * 7), selected ? '#3a1d6e' : '#fff');
    addHit(x, y, w, h, fn);
  }

  function hint(str) {
    text(str, W / 2, H - U * 4, U * 3.2, 'rgba(255,255,255,0.75)', 'center', 'normal');
  }

  function drawTitle(t) {
    outlinedText("Bella's", W / 2, H * 0.17, U * 9, '#ffd6f2');
    outlinedText('Marble Maze', W / 2, H * 0.29, U * 13, '#fff');
    // a parade of marbles
    var all = COLORS.boy.concat(COLORS.girl);
    for (var i = 0; i < all.length; i++) {
      var x = W / 2 + (i - (all.length - 1) / 2) * U * 7;
      var y = H * 0.42 + Math.sin(t * 3 + i * 0.7) * U * 1.5;
      drawMarble(x, y, U * 2.6, all[i].c, t * 2 + i);
    }
    var bw = Math.min(W * 0.6, U * 60), bh = U * 12;
    bigButton(W / 2 - bw / 2, H * 0.53, bw, bh, '\u25B6 Play', menuIndex === 0, t, function () { menuIndex = 0; Sound.choose(); go('gender', save.gender === 'girl' ? 1 : 0); });
    bigButton(W / 2 - bw / 2, H * 0.53 + bh * 1.35, bw, bh, '\uD83C\uDFAE Controls', menuIndex === 1, t, function () { Sound.choose(); controlsBack = 'title'; go('controls'); });
    hint('Stick to pick.  ' + keyLabel(input.codeForAction('choose')) + ' to go!');
  }

  function drawGender(t) {
    outlinedText('Are you a boy or a girl?', W / 2, H * 0.15, U * 7.5);
    var cw = Math.min(W * 0.38, U * 48), ch = Math.min(H * 0.55, U * 55);
    var gap = U * 6;
    var opts = [
      { label: 'Boy', color: '#4fb3ff', marbles: COLORS.boy },
      { label: 'Girl', color: '#ff8cc6', marbles: COLORS.girl }
    ];
    for (var i = 0; i < 2; i++) {
      var x = W / 2 + (i === 0 ? -cw - gap / 2 : gap / 2);
      var y = H * 0.27;
      var sel = menuIndex === i;
      var bob = sel ? Math.sin(t * 6) * U * 0.8 : 0;
      ctx.save();
      if (sel) { ctx.shadowColor = '#fff'; ctx.shadowBlur = U * 5; }
      rrect(x, y + bob, cw, ch, U * 6);
      ctx.fillStyle = sel ? opts[i].color : 'rgba(255,255,255,0.15)';
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = U * 0.8;
      ctx.strokeStyle = sel ? '#fff' : 'rgba(255,255,255,0.4)';
      rrect(x, y + bob, cw, ch, U * 6);
      ctx.stroke();
      text(opts[i].label, x + cw / 2, y + ch * 0.22 + bob, U * 10, '#fff');
      var ms = opts[i].marbles;
      for (var m = 0; m < ms.length; m++) {
        var mx = x + cw / 2 + (m - (ms.length - 1) / 2) * Math.min(U * 7, cw / (ms.length + 0.5));
        drawMarble(mx, y + ch * 0.62 + bob + Math.sin(t * 4 + m) * U, Math.min(U * 2.8, cw / (ms.length * 2.6)), ms[m].c, t + m);
      }
      (function (idx) { addHit(x, y, cw, ch, function () { menuIndex = idx; pickGender(idx); }); })(i);
    }
    hint('Stick to pick.  ' + keyLabel(input.codeForAction('choose')) + ' to go!  ' + keyLabel(input.codeForAction('back')) + ' or Esc to go back.');
    backButton(function () { Sound.back(); go('title'); });
  }

  function backButton(fn) {
    var s = U * 10;
    rrect(U * 3, U * 3, s * 1.6, s * 0.8, U * 3);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fill();
    text('\u2190 Back', U * 3 + s * 0.8, U * 3 + s * 0.4, U * 3.6, '#fff');
    addHit(U * 3, U * 3, s * 1.6, s * 0.8, fn);
  }

  function drawColor(t) {
    var list = COLORS[save.gender];
    outlinedText('Pick your marble!', W / 2, H * 0.13, U * 8);
    var cols = 3;
    var rows = Math.ceil(list.length / cols);
    var cell = Math.min(W * 0.8 / cols, H * 0.62 / rows, U * 34);
    var top = H * 0.24;
    for (var i = 0; i < list.length; i++) {
      var r = Math.floor(i / cols), c = i % cols;
      var inRow = Math.min(cols, list.length - r * cols);
      var x = W / 2 + (c - (inRow - 1) / 2) * cell;
      var y = top + r * cell + cell / 2;
      var sel = menuIndex === i;
      if (sel) {
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.beginPath();
        ctx.arc(x, y - cell * 0.06, cell * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = U * 0.8;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      }
      var rad = cell * (sel ? 0.25 : 0.2) + (sel ? Math.sin(t * 6) * U * 0.4 : 0);
      drawMarble(x, y - cell * 0.06, rad, list[i].c, t * (sel ? 3 : 0.5) + i);
      text(list[i].name, x, y + cell * 0.36, Math.min(U * 4.2, cell * 0.13), sel ? '#fff' : 'rgba(255,255,255,0.7)');
      (function (idx) { addHit(x - cell / 2, y - cell / 2, cell, cell, function () { menuIndex = idx; pickColor(idx); }); })(i);
    }
    hint('Stick to pick.  ' + keyLabel(input.codeForAction('choose')) + ' to go!');
    backButton(function () { Sound.back(); go('gender', save.gender === 'boy' ? 0 : 1); });
  }

  // A row (or rows) of big cards to pick from.
  function drawCards(items, cols, onPick, top) {
    var rows = Math.ceil(items.length / cols);
    var gap = Math.min(U * 3, W * 0.02);
    var cw = Math.min((W * 0.94 - gap * (cols - 1)) / cols, U * 40);
    var ch = Math.min((H * (rows > 1 ? 0.62 : 0.52) - gap * (rows - 1)) / rows, U * 50);
    for (var i = 0; i < items.length; i++) {
      var r = Math.floor(i / cols), c = i % cols;
      var x = W / 2 + (c - (cols - 1) / 2) * (cw + gap) - cw / 2;
      var y = top + r * (ch + gap);
      var it = items[i];
      var sel = menuIndex === i;
      var bob = sel ? Math.sin(stateTime * 6) * U * 0.8 : 0;
      ctx.save();
      if (sel) { ctx.shadowColor = '#fff'; ctx.shadowBlur = U * 5; }
      rrect(x, y + bob, cw, ch, U * 5);
      ctx.fillStyle = sel ? it.color : 'rgba(255,255,255,0.15)';
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = U * 0.8;
      ctx.strokeStyle = sel ? '#fff' : 'rgba(255,255,255,0.4)';
      rrect(x, y + bob, cw, ch, U * 5);
      ctx.stroke();
      var small = !it.words;
      text(it.emoji, x + cw / 2, y + ch * (small ? 0.38 : 0.3) + bob, Math.min(U * 14, cw * 0.38, ch * 0.4), '#fff');
      text(it.name, x + cw / 2, y + ch * (small ? 0.78 : 0.62) + bob, Math.min(U * 6.5, cw * 0.16, ch * 0.2), sel ? '#3a1d6e' : '#fff');
      if (it.words) text(it.words, x + cw / 2, y + ch * 0.8 + bob, Math.min(U * 3.6, cw * 0.09), sel ? '#3a1d6e' : 'rgba(255,255,255,0.8)');
      (function (idx) { addHit(x, y, cw, ch, function () { menuIndex = idx; onPick(idx); }); })(i);
    }
  }

  function drawMode(t) {
    outlinedText('How do you want to play?', W / 2, H * 0.14, U * 7.5);
    drawCards(MODES.map(function (m, i) { return { emoji: m.emoji, name: m.name, words: m.words, color: MODE_COLORS[i] }; }), MODES.length, pickMode, H * 0.28);
    hint('Stick to pick.  ' + keyLabel(input.codeForAction('choose')) + ' to go!');
    backButton(function () { Sound.back(); go('color', save.color); });
  }

  function drawDiff(t) {
    outlinedText('How hard?', W / 2, H * 0.14, U * 8);
    drawCards(DIFFS, DIFFS.length, pickDiff, H * 0.28);
    hint('Every maze gets a little harder!');
    backButton(function () { Sound.back(); diffBack(); });
  }

  function drawPick(t) {
    outlinedText('\uD83E\uDDEA Pick a maze to test', W / 2, H * 0.12, U * 7);
    var items = LEVELS.map(function (L, i) {
      return { emoji: String(i + 1), name: L.name, color: ['#5be3a0', '#7fd8ff', '#ffcf3f', '#ff9a3c', '#ff7bb0', '#b98bff', '#ff4f6b', '#4fd1c5'][i % 8] };
    });
    drawCards(items, 4, pickMaze, H * 0.22);
    hint('Stick to pick.  ' + keyLabel(input.codeForAction('choose')) + ' to go!');
    backButton(function () { Sound.back(); go('mode', MODES.indexOf(currentMode())); });
  }

  // The board fits the screen, below the top bar.
  function boardLayout() {
    var m = game.map;
    var top = U * 11;
    var availW = W * 0.96, availH = H - top - U * 3;
    if (game.mode === 'free') {
      // The field is bigger than the screen. The camera follows the marble.
      var ft = Math.min(availW / 21, availH / 13);
      var fw = ft * m.w, fh = ft * m.h;
      var cx = W / 2 - marble.x * ft, cy = top + availH / 2 - marble.y * ft;
      cx = clamp(cx, W - fw - W * 0.02, W * 0.02);
      cy = clamp(cy, top + availH - fh, top);
      return { tile: ft, x: cx, y: cy, w: fw, h: fh, free: true, view: [W * 0.02, top, W * 0.96, availH] };
    }
    var tile = Math.min(availW / m.w, availH / m.h);
    var bw = tile * m.w, bh = tile * m.h;
    return { tile: tile, x: (W - bw) / 2, y: top + (availH - bh) / 2, w: bw, h: bh };
  }

  function drawBoard(t) {
    if (!game.map) return;
    var m = game.map;
    var L = boardLayout();
    var T = L.tile;
    // The maze leans the way you tilt it.
    var ox = game.tilt.x * U * 0.8, oy = game.tilt.y * U * 0.8;
    ctx.save();
    if (L.view) {
      rrect(L.view[0], L.view[1], L.view[2], L.view[3], U * 3);
      ctx.clip();
    }
    // board shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rrect(L.x - ox * 2 + U, L.y - oy * 2 + U * 1.5, L.w, L.h, T * 0.4);
    ctx.fill();
    ctx.translate(ox, oy);
    // floor
    var fg = ctx.createLinearGradient(L.x, L.y, L.x + L.w, L.y + L.h);
    var TH = theme();
    fg.addColorStop(0, L.free ? '#8fd96b' : TH.floor[0]);
    fg.addColorStop(1, L.free ? '#5fbf4f' : TH.floor[1]);
    ctx.fillStyle = fg;
    rrect(L.x, L.y, L.w, L.h, T * 0.4);
    ctx.fill();
    if (L.free) {
      // a big grassy field with little flowers
      var flowers = ['#fff', '#ffe14d', '#ff8cc6', '#b98bff'];
      for (var fy = 1; fy < m.h - 1; fy++) for (var fx = 1; fx < m.w - 1; fx++) {
        var hv = (fx * 374761393 + fy * 668265263) | 0;
        hv = Math.imul(hv ^ (hv >>> 13), 1274126177);
        var hsh = ((hv ^ (hv >>> 16)) >>> 0) % 17;
        var px0 = L.x + (fx + 0.5) * T, py0 = L.y + (fy + 0.5) * T;
        if (px0 < -T || px0 > W + T || py0 < -T || py0 > H + T) continue;
        if (hsh < 3) {
          ctx.fillStyle = flowers[hsh];
          ctx.beginPath(); ctx.arc(px0 + (hsh - 1) * T * 0.2, py0, T * 0.09, 0, Math.PI * 2); ctx.fill();
        } else if (hsh < 8) {
          ctx.strokeStyle = 'rgba(40,120,40,0.35)';
          ctx.lineWidth = T * 0.05;
          ctx.beginPath(); ctx.moveTo(px0, py0 + T * 0.1); ctx.lineTo(px0 - T * 0.06, py0 - T * 0.1);
          ctx.moveTo(px0, py0 + T * 0.1); ctx.lineTo(px0 + T * 0.06, py0 - T * 0.12); ctx.stroke();
        }
      }
    } else {
      // faint floor dots
      ctx.fillStyle = TH.dot;
      for (var yy = 0; yy < m.h; yy++) for (var xx = 0; xx < m.w; xx++) {
        if (m.rows[yy][xx] !== '#') { ctx.beginPath(); ctx.arc(L.x + (xx + 0.5) * T, L.y + (yy + 0.5) * T, T * 0.05, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    // walls
    for (var y = 0; y < m.h; y++) {
      for (var x = 0; x < m.w; x++) {
        if (m.rows[y][x] !== '#') continue;
        var px = L.x + x * T, py = L.y + y * T;
        ctx.fillStyle = TH.wall[0];
        ctx.fillRect(px - 0.5, py - 0.5, T + 1, T + 1);
        ctx.fillStyle = TH.wall[1];
        if (TH.name === 'Horse') {
          // white fence rails on a wooden post
          ctx.fillRect(px, py + T * 0.2, T, T * 0.16);
          ctx.fillRect(px, py + T * 0.6, T, T * 0.16);
        } else if (TH.name === 'Dog') {
          // a bushy hedge
          ctx.beginPath(); ctx.arc(px + T * 0.3, py + T * 0.35, T * 0.28, 0, Math.PI * 2); ctx.arc(px + T * 0.7, py + T * 0.6, T * 0.28, 0, Math.PI * 2); ctx.fill();
        } else if (TH.name === 'Unicorn') {
          // fluffy clouds
          ctx.beginPath(); ctx.arc(px + T * 0.3, py + T * 0.55, T * 0.26, 0, Math.PI * 2); ctx.arc(px + T * 0.6, py + T * 0.4, T * 0.3, 0, Math.PI * 2); ctx.arc(px + T * 0.75, py + T * 0.65, T * 0.22, 0, Math.PI * 2); ctx.fill();
        } else if (TH.name === 'Kitty') {
          // soft pink pillows
          rrect(px + T * 0.08, py + T * 0.08, T * 0.84, T * 0.84, T * 0.3); ctx.fill();
        } else if (TH.name === 'Dolphin') {
          // pink coral rocks
          ctx.beginPath(); ctx.arc(px + T * 0.5, py + T * 0.5, T * 0.36, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillRect(px + T * 0.08, py + T * 0.06, T * 0.84, T * 0.7);
        }
      }
    }
    // start pad
    var s = m.start;
    ctx.fillStyle = 'rgba(60,200,120,0.35)';
    ctx.beginPath(); ctx.arc(L.x + s.x * T, L.y + s.y * T, T * 0.42, 0, Math.PI * 2); ctx.fill();
    // holes
    for (var h = 0; h < game.holes.length; h++) {
      var ho = game.holes[h];
      var hg = ctx.createRadialGradient(L.x + ho.x * T, L.y + ho.y * T, T * 0.05, L.x + ho.x * T, L.y + ho.y * T, T * 0.4);
      hg.addColorStop(0, TH.hole[0]);
      hg.addColorStop(0.75, TH.hole[1]);
      hg.addColorStop(1, 'rgba(60,30,20,0.6)');
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(L.x + ho.x * T, L.y + ho.y * T, T * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    // goal flag
    var g = m.goal;
    if (g) {
    var open = starsLeft() === 0;
    var gxp = L.x + g.x * T, gyp = L.y + g.y * T;
    var pulse = open ? 1 + Math.sin(t * 5) * 0.08 : 1;
    var fc = marbleColor();  // Bella: the flag is the same color as your marble
    ctx.globalAlpha = open ? 0.4 : 0.25;
    ctx.fillStyle = open ? fc : '#888';
    ctx.beginPath(); ctx.arc(gxp, gyp, T * 0.45 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = open ? shade(fc, -0.2) : '#888';
    ctx.lineWidth = T * 0.08;
    ctx.stroke();
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = T * 0.07;
    ctx.beginPath(); ctx.moveTo(gxp - T * 0.12, gyp + T * 0.3); ctx.lineTo(gxp - T * 0.12, gyp - T * 0.35); ctx.stroke();
    ctx.fillStyle = open ? fc : shade(fc, 0.5);
    ctx.beginPath();
    var wave = Math.sin(t * 6) * T * 0.04;
    ctx.moveTo(gxp - T * 0.12, gyp - T * 0.35);
    ctx.lineTo(gxp + T * 0.28, gyp - T * 0.22 + wave);
    ctx.lineTo(gxp - T * 0.12, gyp - T * 0.08);
    ctx.fill();
    if (!open) text('\uD83D\uDD12', gxp + T * 0.15, gyp + T * 0.15, T * 0.3);
    }
    // stars
    for (var i = 0; i < game.stars.length; i++) {
      var st = game.stars[i];
      if (st.hit) {
        if (st.pop < 0.35) {
          ctx.globalAlpha = 1 - st.pop / 0.35;
          drawStar(L.x + st.x * T, L.y + st.y * T, T * (0.3 + st.pop * 1.5), '#fff6a0', t * 4);
          ctx.globalAlpha = 1;
        }
        continue;
      }
      if (TH.treat) text(TH.treat, L.x + st.x * T, L.y + st.y * T + Math.sin(t * 3 + i) * T * 0.05, T * 0.62);
      else drawStar(L.x + st.x * T, L.y + st.y * T + Math.sin(t * 3 + i) * T * 0.04, T * 0.3, '#ffd21f', Math.sin(t * 2 + i) * 0.3);
    }
    // particles
    for (var p = 0; p < game.particles.length; p++) {
      var pa = game.particles[p];
      ctx.globalAlpha = Math.max(0, pa.life);
      ctx.fillStyle = pa.color;
      ctx.beginPath(); ctx.arc(L.x + pa.x * T, L.y + pa.y * T, T * 0.07, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // rainbow trail (unicorn)
    if (TH.rainbow && game.trail && game.trail.length > 1) {
      var bands = ['#ff4d4d', '#ff9f1c', '#ffe14d', '#4cd964', '#4da6ff', '#9b59f5'];
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var bi = 0; bi < bands.length; bi++) {
        var off = (bi - 2.5) * T * 0.07;
        ctx.strokeStyle = bands[bi];
        ctx.lineWidth = T * 0.08;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        for (var ti = 0; ti < game.trail.length; ti++) {
          var tp = game.trail[ti];
          var tx2 = L.x + tp.x * T, ty2 = L.y + tp.y * T + off;
          if (ti === 0) ctx.moveTo(tx2, ty2); else ctx.lineTo(tx2, ty2);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // marble
    var scale = marble.falling > 0 ? Math.max(0, 1 - marble.falling) : 1;
    if (scale > 0) drawHero(L.x + marble.x * T, L.y + marble.y * T, R * T * scale, marble.spin, marble.face || -1);
    ctx.restore();
  }

  function fmtTime(s) { return s.toFixed(1) + 's'; }

  function drawHud() {
    var y = U * 5.5;
    var mode = currentMode();
    text(mode.emoji + ' ' + (game.mode === 'free' ? 'Free Play' : LEVELS[game.level].name + '   \u26A1 Speed ' + speedNumber()), U * 4, y, U * 4.2, '#fff', 'left');
    if (game.pointPop > 0) game.pointPop -= 1 / 60;
    var pop = 1 + Math.max(0, game.pointPop || 0) * 0.6;
    if (game.mode !== 'free') text('\u2B50 ' + game.points + ' points', W / 2, y, U * 4.8 * pop, '#ffe14d');
    if (game.mode === 'race') {
      var best = save.best['race-' + game.level + '-' + game.diff];
      text(cap(theme().many) + ' ' + (game.stars.length - starsLeft()) + '/' + game.stars.length + '   \u23F1 ' + fmtTime(game.time) + (best ? '  Best ' + fmtTime(best) : ''), W - U * 16, y, U * 3.8, '#fff', 'right');
    } else if (game.mode !== 'free') {
      var total = game.stars.length;
      text(cap(theme().many) + ' ' + (total - starsLeft()) + ' / ' + total, W - U * 16, y, U * 4.2, '#fff', 'right');
    }
    // pause button for touch
    var s = U * 8;
    var bx = W - s - U * 3, by = y - s / 2;
    rrect(bx, by, s, s, U * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(bx + s * 0.3, by + s * 0.25, s * 0.13, s * 0.5);
    ctx.fillRect(bx + s * 0.57, by + s * 0.25, s * 0.13, s * 0.5);
    if (state === 'play') addHit(bx, by, s, s, function () { Sound.back(); go('pause'); });
  }

  function drawTouchStick() {
    if (!pointer.active) return;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = U * 0.6;
    ctx.beginPath(); ctx.arc(pointer.ox, pointer.oy, U * 10, 0, Math.PI * 2); ctx.stroke();
    var dx = pointer.x - pointer.ox, dy = pointer.y - pointer.oy;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len > U * 10) { dx = dx / len * U * 10; dy = dy / len * U * 10; }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(pointer.ox + dx, pointer.oy + dy, U * 4, 0, Math.PI * 2); ctx.fill();
  }

  function card(w, h) {
    var x = (W - w) / 2, y = (H - h) / 2;
    ctx.fillStyle = 'rgba(20,10,50,0.55)';
    ctx.fillRect(0, 0, W, H);
    rrect(x, y, w, h, U * 5);
    ctx.fillStyle = '#fff8ec';
    ctx.fill();
    ctx.lineWidth = U * 1;
    ctx.strokeStyle = '#ffcf3f';
    ctx.stroke();
    return { x: x, y: y, w: w, h: h };
  }

  function circleButton(x, y, r, colorName, lit, dim) {
    var hex = colorName === 'white' ? '#f4f4f4' : COLOR_HEX[colorName];
    ctx.save();
    if (dim) ctx.globalAlpha = 0.28;
    if (lit) { ctx.shadowColor = hex; ctx.shadowBlur = r * 1.5; }
    var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, shade(hex, lit ? 0.7 : 0.35));
    g.addColorStop(1, lit ? shade(hex, 0.1) : shade(hex, -0.3));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, lit ? r * 1.08 : r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = r * 0.12;
    ctx.strokeStyle = lit ? '#fff' : 'rgba(0,0,0,0.35)';
    ctx.stroke();
    ctx.restore();
  }

  function arrowIcon(x, y, size, color) {
    ctx.fillStyle = color || '#3a1d6e';
    var dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    for (var i = 0; i < 4; i++) {
      var dx = dirs[i][0], dy = dirs[i][1];
      var cx = x + dx * size * 0.6, cy = y + dy * size * 0.6;
      ctx.beginPath();
      ctx.moveTo(cx + dx * size * 0.35, cy + dy * size * 0.35);
      ctx.lineTo(cx - dy * size * 0.3 - dx * size * 0.1, cy + dx * size * 0.3 - dy * size * 0.1);
      ctx.lineTo(cx + dy * size * 0.3 - dx * size * 0.1, cy - dx * size * 0.3 - dy * size * 0.1);
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(x, y, size * 0.22, 0, Math.PI * 2); ctx.fill();
  }

  // Which color button sends this key? (for the How to play card)
  function buttonFor(code) {
    var rows = BellaInput.STICK.bottomRow.concat(BellaInput.STICK.topRow);
    for (var i = 0; i < rows.length; i++) if (rows[i].code === code) return rows[i].color;
    if (code === 'Enter' || code === 'Escape') return 'white';
    return 'white';
  }

  function drawHowTo(t) {
    var c = card(Math.min(W * 0.92, U * 120), Math.min(H * 0.9, U * 92));
    var mode = currentMode();
    text('How to play', c.x + c.w / 2, c.y + c.h * 0.09, U * 7, '#3a1d6e');
    var th = theme();
    var goal = game.mode === 'race' ? 'Get every ' + th.one + '. Then race to the flag!' :
      'Get all the ' + th.many + '. Then go to the flag!';
    if (th.hero) goal = th.hero + ' ' + th.name + ' game! ' + goal;
    if (game.mode === 'free') goal = 'A big field! Roll anywhere and practice!';
    else goal += '  (' + DIFFS[game.diff].name + ')';
    text(mode.emoji + ' ' + goal, c.x + c.w / 2, c.y + c.h * 0.19, U * 4.4, '#e0457b');
    var rowH = c.h * 0.105;
    var lx = c.x + c.w * 0.18, tx = c.x + c.w * 0.3;
    var y0 = c.y + c.h * 0.31;
    var r = Math.min(rowH * 0.36, U * 4.5);
    // stick
    arrowIcon(lx, y0, r * 1.6);
    text('Tilt the maze! Roll the marble.', tx, y0, U * 4.4, '#3a1d6e', 'left');
    var rows = [
      { code: input.codeForAction('choose'), words: 'Go! (pick and start)' },
      { code: input.codeForAction('back'), words: 'Back' },
      { code: input.codeForAction('pause'), words: 'Pause' },
      { code: 'Escape', words: 'Back or pause' }
    ];
    for (var i = 0; i < rows.length; i++) {
      var y = y0 + rowH * (i + 1);
      circleButton(lx, y, r, buttonFor(rows[i].code), false, false);
      text(keyLabel(rows[i].code), lx, y + r * 1.45, U * 2.6, '#6a5a8a', 'center', 'normal');
      text(rows[i].words, tx, y, U * 4.4, '#3a1d6e', 'left');
    }
    text('\uD83D\uDC46 On iPad: drag your finger to tilt!', c.x + c.w / 2, y0 + rowH * 5.1, U * 3.8, '#3a1d6e');
    var pulse = 1 + Math.sin(t * 5) * 0.04;
    text('Press ' + keyLabel(input.codeForAction('choose')) + ' or tap to start!', c.x + c.w / 2, c.y + c.h * 0.93, U * 4.6 * pulse, '#e0457b');
  }

  function drawPause(t) {
    var c = card(Math.min(W * 0.8, U * 80), Math.min(H * 0.85, U * 80));
    text('Paused', c.x + c.w / 2, c.y + c.h * 0.12, U * 8, '#3a1d6e');
    var items = ['\u25B6 Keep playing', '\u2753 How to play', '\uD83C\uDFAE Controls', '\uD83C\uDFE0 Menu'];
    var bw = c.w * 0.8, bh = c.h * 0.15;
    for (var i = 0; i < items.length; i++) {
      (function (idx) {
        bigButton(c.x + (c.w - bw) / 2, c.y + c.h * 0.24 + i * bh * 1.22, bw, bh, items[idx], menuIndex === idx, t, function () { menuIndex = idx; pauseChoice(idx); }, '#ffcf3f');
      })(i);
    }
    // unselected buttons need dark text on the light card
    for (var j = 0; j < items.length; j++) {
      if (j === menuIndex) continue;
      var by = c.y + c.h * 0.24 + j * bh * 1.22;
      rrect(c.x + (c.w - bw) / 2, by, bw, bh, Math.min(bh / 2, U * 5));
      ctx.fillStyle = '#e9def7';
      ctx.fill();
      text(items[j], c.x + c.w / 2, by + bh / 2, Math.min(bh * 0.45, U * 7), '#3a1d6e');
    }
  }

  function drawWin(t) {
    // confetti
    for (var i = 0; i < game.confetti.length; i++) {
      var p = game.confetti[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r);
      ctx.restore();
    }
    var c = card(Math.min(W * 0.85, U * 95), Math.min(H * 0.8, U * 78));
    var practice = game.mode === 'practice';
    var last = !practice && game.level + 1 >= LEVELS.length;
    var bounce = Math.abs(Math.sin(t * 4)) * U * 1.5;
    text(last ? 'You beat every maze! \uD83C\uDFC6' : 'You did it! \uD83C\uDF89', c.x + c.w / 2, c.y + c.h * 0.16 - bounce, U * 8, '#e0457b');
    drawHero(c.x + c.w / 2, c.y + c.h * 0.36, U * 6, t * 3, 1);
    if (game.mode === 'race') {
      text('Time: ' + fmtTime(game.time) + (game.newBest ? '  \u2B50 Best!' : ''), c.x + c.w / 2, c.y + c.h * 0.51, U * 5, '#3a1d6e');
    } else {
      text('You got every ' + theme().one + '!', c.x + c.w / 2, c.y + c.h * 0.51, U * 5, '#3a1d6e');
    }
    if (!practice && !last) {
      var nt = themeOf(game.level + 1);
      text('Next: ' + (nt.hero || '\uD83D\uDD35') + ' ' + nt.name + ' game!', c.x + c.w / 2, c.y + c.h * 0.92, U * 4, '#6a5a8a');
    }
    text('\u2B50 ' + game.points + ' points   \u26A1 Speed ' + speedNumber(), c.x + c.w / 2, c.y + c.h * 0.62, U * 4.2, '#e0457b');
    var items = practice ? ['\uD83D\uDD01 Try again', '\uD83E\uDDEA Pick a maze'] : [last ? '\uD83D\uDD01 Play again' : '\u27A1 Next maze', '\uD83C\uDFE0 Menu'];
    var bw = c.w * 0.38, bh = c.h * 0.16;
    for (var j = 0; j < 2; j++) {
      (function (idx) {
        var bx = c.x + c.w / 2 + (idx === 0 ? -bw - U * 2 : U * 2);
        var by = c.y + c.h * 0.7;
        var sel = menuIndex === idx;
        rrect(bx, by, bw, bh, U * 4);
        ctx.fillStyle = sel ? '#ffcf3f' : '#e9def7';
        ctx.fill();
        if (sel) { ctx.lineWidth = U * 0.7; ctx.strokeStyle = '#e0457b'; ctx.stroke(); }
        text(items[idx], bx + bw / 2, by + bh / 2, Math.min(bh * 0.4, U * 5), '#3a1d6e');
        addHit(bx, by, bw, bh, function () { menuIndex = idx; winChoice(idx); });
      })(j);
    }
  }

  // ---------- Controls screens ----------
  function drawControlsMenu(t) {
    outlinedText('\uD83C\uDFAE Controls', W / 2, H * 0.14, U * 9);
    var items = ['Test the buttons', 'Change a button', 'Reset to normal', '\u2190 Back'];
    var bw = Math.min(W * 0.7, U * 70), bh = U * 11;
    for (var i = 0; i < items.length; i++) {
      (function (idx) {
        bigButton(W / 2 - bw / 2, H * 0.26 + idx * bh * 1.3, bw, bh, items[idx], menuIndex === idx, t, function () { menuIndex = idx; controlsChoice(idx); });
      })(i);
    }
    hint('Stick to pick.  ' + keyLabel(input.codeForAction('choose')) + ' to go!  Esc to go back.');
  }

  function stickLabel(code) {
    var acts = input.actionsForCode(code);
    if (!acts.length) return null;
    return ACTION_WORDS[acts[0]];
  }

  // Draws the whole arcade stick. Buttons light up while held.
  function drawStick(x, y, w, h, showCounts) {
    rrect(x, y, w, h, U * 4);
    ctx.fillStyle = '#1b1b2b';
    ctx.fill();
    ctx.lineWidth = U * 0.5;
    ctx.strokeStyle = '#555';
    ctx.stroke();

    var unit = Math.min(w / 20, h / 9);
    // joystick
    var jx = x + unit * 4.4, jy = y + h * 0.52;
    var up = input.isCodeHeld('ArrowUp'), dn = input.isCodeHeld('ArrowDown');
    var lf = input.isCodeHeld('ArrowLeft'), rt = input.isCodeHeld('ArrowRight');
    ctx.fillStyle = '#333';
    ctx.beginPath(); ctx.arc(jx, jy, unit * 2.1, 0, Math.PI * 2); ctx.fill();
    var arrows = [['ArrowUp', 0, -1, up], ['ArrowDown', 0, 1, dn], ['ArrowLeft', -1, 0, lf], ['ArrowRight', 1, 0, rt]];
    for (var a = 0; a < 4; a++) {
      var ar = arrows[a];
      var ax = jx + ar[1] * unit * 2.9, ay = jy + ar[2] * unit * 2.9;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(Math.atan2(ar[2], ar[1]));
      ctx.fillStyle = ar[3] ? '#ffe14d' : '#666';
      if (ar[3]) { ctx.shadowColor = '#ffe14d'; ctx.shadowBlur = unit; }
      ctx.beginPath();
      ctx.moveTo(unit * 0.6, 0); ctx.lineTo(-unit * 0.35, -unit * 0.55); ctx.lineTo(-unit * 0.35, unit * 0.55);
      ctx.fill();
      ctx.restore();
      if (showCounts) text(String(input.pressCount(ar[0])), ax + (ar[2] ? unit * 1.0 : ar[1] * unit * 1.0), ay, unit * 0.6, '#ffe14d');
    }
    var kx = jx + ((rt ? 1 : 0) - (lf ? 1 : 0)) * unit * 0.8;
    var ky = jy + ((dn ? 1 : 0) - (up ? 1 : 0)) * unit * 0.8;
    ctx.strokeStyle = '#888';
    ctx.lineWidth = unit * 0.45;
    ctx.beginPath(); ctx.moveTo(jx, jy); ctx.lineTo(kx, ky); ctx.stroke();
    drawMarble(kx, ky, unit * 1.0, '#e0245e', 0);
    text('Stick: Tilt', x + unit * 0.6, y + unit * 0.7, unit * 0.6, '#ddd', 'left');

    // buttons
    var gap = unit * 2.5, r = unit * 0.9, bx0 = x + w - unit * 9.6;
    var topY = y + h * 0.47, botY = y + h * 0.78;
    var rowsDef = [[BellaInput.STICK.topRow, topY], [BellaInput.STICK.bottomRow, botY]];
    for (var rr = 0; rr < 2; rr++) {
      var row = rowsDef[rr][0], ry = rowsDef[rr][1];
      for (var i = 0; i < row.length; i++) {
        var bx = bx0 + i * gap + (rr === 0 ? unit * 0.4 : 0);
        var label = stickLabel(row[i].code);
        var held = input.isCodeHeld(row[i].code);
        circleButton(bx, ry, r, row[i].color, held, !label && !held);
        text(keyLabel(row[i].code), bx, ry, unit * 0.5, '#fff', 'center', 'normal');
        text(label || '-', bx, ry + r * 1.5, unit * 0.55, label ? '#fff' : '#777');
        if (showCounts) countBadge(bx + r * 0.95, ry - r * 0.9, input.pressCount(row[i].code), unit);
      }
    }
    // white buttons, above the top row
    var whites = BellaInput.STICK.white;
    for (var wi = 0; wi < whites.length; wi++) {
      var wx = bx0 + gap * (1.3 + wi * 1.6), wy = y + h * 0.15;
      var wl = stickLabel(whites[wi].code);
      var wh = input.isCodeHeld(whites[wi].code);
      circleButton(wx, wy, r * 0.7, 'white', wh, !wl && !wh);
      text(keyLabel(whites[wi].code), wx, wy, unit * 0.42, '#333', 'center', 'normal');
      text(whites[wi].name + ': ' + (wl || '-'), wx, wy + r * 1.25, unit * 0.48, '#fff');
      if (showCounts) countBadge(wx + r * 0.75, wy - r * 0.6, input.pressCount(whites[wi].code), unit);
    }
  }

  function countBadge(x, y, n, unit) {
    ctx.fillStyle = n ? '#ffe14d' : 'rgba(255,255,255,0.2)';
    ctx.beginPath(); ctx.arc(x, y, unit * 0.42, 0, Math.PI * 2); ctx.fill();
    text(String(n), x, y, unit * 0.45, n ? '#3a1d6e' : '#ccc');
  }

  function offStickNote(y) {
    // Keys that aren't on the stick (from a regular keyboard)
    var b = input.getBindings();
    var notes = [];
    for (var k in b) {
      if (BellaInput.STICK_CODES.indexOf(b[k]) === -1) notes.push(ACTION_WORDS[k] + ' = ' + keyLabel(b[k]));
    }
    if (notes.length) text('Keyboard: ' + notes.join('   '), W / 2, y, U * 3.4, '#fff');
  }

  function drawControlsTest(t) {
    outlinedText('Test the buttons', W / 2, H * 0.09, U * 7);
    var sw = Math.min(W * 0.94, (H * 0.7) * 16 / 9), sh = sw * 9 / 16;
    drawStick((W - sw) / 2, H * 0.16, sw, sh, true);
    text('Press buttons. They light up and count!', W / 2, H * 0.16 + sh + U * 4, U * 3.8, '#fff');
    offStickNote(H * 0.16 + sh + U * 9);
    var holdTxt = escHold > 0 ? 'Keep holding... ' + Math.ceil((1 - escHold) * 10) / 10 : 'Hold Esc (white Coin) to go back';
    text(holdTxt, W / 2, H - U * 5, U * 3.8, '#ffe14d');
    backButton(function () { Sound.back(); go('controls', 0); });
  }

  function drawChange(t) {
    outlinedText('Change a button', W / 2, H * 0.08, U * 7);
    var sw = Math.min(W * 0.6, (H * 0.42) * 16 / 9), sh = sw * 9 / 16;
    drawStick((W - sw) / 2, H * 0.14, sw, sh, false);
    var items = CHANGE_ACTIONS.map(function (a) { return ACTION_WORDS[a] + '  (' + keyLabel(input.codeForAction(a)) + ')'; });
    items.push('\u2190 Done');
    var bw = Math.min(W * 0.6, U * 60), bh = Math.min(U * 8.5, H * 0.075);
    var top = H * 0.14 + sh + U * 4;
    for (var i = 0; i < items.length; i++) {
      (function (idx) {
        bigButton(W / 2 - bw / 2, top + idx * bh * 1.25, bw, bh, items[idx], menuIndex === idx, t, function () { menuIndex = idx; changeChoice(idx); });
      })(i);
    }
    offStickNote(H - U * 9);
    hint('Pick a job. Then press the button you want for it.');
  }

  function drawCapture(t) {
    drawChange(t);
    hitboxes = [];
    var c = card(Math.min(W * 0.8, U * 80), Math.min(H * 0.5, U * 45));
    text('Press a button for', c.x + c.w / 2, c.y + c.h * 0.25, U * 5, '#3a1d6e');
    var pulse = 1 + Math.sin(t * 6) * 0.06;
    text(ACTION_WORDS[captureAction], c.x + c.w / 2, c.y + c.h * 0.5, U * 10 * pulse, '#e0457b');
    text('Esc to stop', c.x + c.w / 2, c.y + c.h * 0.8, U * 3.6, '#6a5a8a');
    addHit(0, 0, W, H, function () { Sound.back(); go('cchange', CHANGE_ACTIONS.indexOf(captureAction)); });
  }

  // ---------- Main loop ----------
  var last = 0;
  function frame(ms) {
    var tsec = ms / 1000;
    var dt = last ? Math.min(0.05, tsec - last) : 0.016;
    last = tsec;
    input.update(dt);
    update(dt);
    draw(tsec);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // For automated checks only.
  window.__marble = { game: game, marble: marble, getState: function () { return state; }, startLevel: startLevel, go: go };
})();
