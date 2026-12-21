/*
  Tests for input.js. Run with:   node tests/input.test.js
  Or open tests/input-test.html in a browser.
  They use a fake clock, so "1 ms apart" really is 1 ms apart.
*/
(function () {
  'use strict';
  var BellaInput = (typeof require !== 'undefined' && typeof window === 'undefined')
    ? require('../input.js') : window.BellaInput;

  var results = [];

  function makeWorld() {
    var t = 0;
    var timers = [];
    var nextId = 1;
    var store = {};
    var listeners = {};
    var docListeners = {};
    var doc = {
      hidden: false, visibilityState: 'visible',
      addEventListener: function (type, f) { (docListeners[type] = docListeners[type] || []).push(f); }
    };
    var win = {
      addEventListener: function (type, f) { (listeners[type] = listeners[type] || []).push(f); }
    };
    var input = BellaInput.createInput({
      now: function () { return t; },
      setTimeout: function (f, ms) { var id = nextId++; timers.push({ id: id, at: t + ms, f: f }); return id; },
      clearTimeout: function (id) { timers = timers.filter(function (x) { return x.id !== id; }); },
      storage: {
        getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
        setItem: function (k, v) { store[k] = String(v); }
      }
    });
    input.attach(win, doc);

    function advance(ms) {
      var end = t + ms;
      for (;;) {
        timers.sort(function (a, b) { return a.at - b.at; });
        var next = timers[0];
        if (!next || next.at > end) break;
        timers.shift();
        t = next.at;
        next.f();
      }
      t = end;
    }
    function fire(type, code, repeat) {
      var prevented = false;
      var e = { code: code, repeat: !!repeat, preventDefault: function () { prevented = true; } };
      (listeners[type] || []).forEach(function (f) { f(e); });
      return prevented;
    }
    return {
      input: input,
      store: store,
      advance: advance,
      down: function (code, repeat) { return fire('keydown', code, repeat); },
      up: function (code) { return fire('keyup', code); },
      blur: function () { (listeners.blur || []).forEach(function (f) { f({}); }); },
      hide: function () {
        doc.hidden = true; doc.visibilityState = 'hidden';
        (docListeners.visibilitychange || []).forEach(function (f) { f({}); });
      }
    };
  }

  function test(name, fn) {
    try { fn(); results.push({ name: name, ok: true }); }
    catch (e) { results.push({ name: name, ok: false, err: e.message }); }
  }
  function eq(a, b, msg) {
    if (a !== b) throw new Error((msg || 'value') + ': expected ' + b + ', got ' + a);
  }

  test('one clean tap counts as exactly one press', function () {
    var w = makeWorld();
    w.down('Space'); w.advance(80); w.up('Space'); w.advance(80);
    eq(w.input.pressCount('Space'), 1, 'presses');
    eq(w.input.isCodeHeld('Space'), false, 'held after release');
  });

  test('bouncy press (press, release, press 1-2 ms apart) counts as one', function () {
    var w = makeWorld();
    w.down('Space'); w.advance(1); w.up('Space'); w.advance(1); w.down('Space');
    w.advance(1); w.up('Space'); w.advance(1); w.down('Space');
    w.advance(60);
    eq(w.input.pressCount('Space'), 1, 'presses');
    eq(w.input.isCodeHeld('Space'), true, 'still held');
  });

  test('bouncy release counts as one release, and no extra press', function () {
    var w = makeWorld();
    w.down('KeyZ'); w.advance(100);
    w.up('KeyZ'); w.advance(1); w.down('KeyZ'); w.advance(1); w.up('KeyZ'); w.advance(2);
    w.advance(60);
    eq(w.input.pressCount('KeyZ'), 1, 'presses');
    eq(w.input.isCodeHeld('KeyZ'), false, 'released');
  });

  test('a very short tap with chatter still counts as one press', function () {
    var w = makeWorld();
    w.down('Space'); w.advance(5); w.up('Space'); w.advance(1); w.down('Space');
    w.advance(1); w.up('Space');
    w.advance(100);
    eq(w.input.pressCount('Space'), 1, 'presses');
    eq(w.input.isCodeHeld('Space'), false, 'released');
  });

  test('ten real taps count as ten', function () {
    var w = makeWorld();
    for (var i = 0; i < 10; i++) {
      w.down('Digit1'); w.advance(1); w.up('Digit1'); w.advance(1); w.down('Digit1');
      w.advance(70); w.up('Digit1'); w.advance(70);
    }
    eq(w.input.pressCount('Digit1'), 10, 'presses');
  });

  test('browser auto-repeat is ignored', function () {
    var w = makeWorld();
    w.down('ArrowLeft'); w.advance(300);
    for (var i = 0; i < 5; i++) { w.down('ArrowLeft', true); w.advance(30); }
    eq(w.input.pressCount('ArrowLeft'), 1, 'presses');
  });

  test('"just pressed" is true for exactly one frame', function () {
    var w = makeWorld();
    w.down('Space'); w.advance(5);
    w.input.update(0.016);
    eq(w.input.wasPressed('choose'), true, 'frame 1');
    w.input.update(0.016);
    eq(w.input.wasPressed('choose'), false, 'frame 2');
    eq(w.input.isHeld('choose'), true, 'still held');
  });

  test('blur releases every key', function () {
    var w = makeWorld();
    w.down('ArrowUp'); w.down('Space'); w.advance(50);
    w.blur();
    eq(w.input.isCodeHeld('ArrowUp'), false, 'ArrowUp');
    eq(w.input.isCodeHeld('Space'), false, 'Space');
  });

  test('hiding the tab releases every key', function () {
    var w = makeWorld();
    w.down('ArrowRight'); w.advance(50);
    w.hide();
    eq(w.input.isCodeHeld('ArrowRight'), false, 'ArrowRight');
  });

  test('a diagonal reads as two arrows', function () {
    var w = makeWorld();
    w.down('ArrowUp'); w.down('ArrowLeft'); w.advance(50);
    w.input.update(0.016);
    eq(w.input.isHeld('up'), true, 'up');
    eq(w.input.isHeld('left'), true, 'left');
    eq(w.input.nav.dx, -1, 'nav dx');
    eq(w.input.nav.dy, -1, 'nav dy');
  });

  test('game keys do not scroll the page', function () {
    var w = makeWorld();
    eq(w.down('Space'), true, 'Space');
    eq(w.down('ArrowDown'), true, 'ArrowDown');
    eq(w.down('KeyQ'), false, 'KeyQ (not a game key)');
  });

  test('menus: one tap moves one spot, holding repeats after a pause', function () {
    var w = makeWorld();
    var moves = 0;
    w.down('ArrowRight'); w.advance(5);
    for (var f = 0; f < 60; f++) { // one second at 60 fps
      w.input.update(1 / 60);
      moves += w.input.nav.dx;
      w.advance(1000 / 60);
    }
    // 1 right away, then repeats after 0.4 s, every 0.13 s => 1 + 1 + 4 = 6ish
    if (moves < 5 || moves > 7) throw new Error('moves: got ' + moves);
    var w2 = makeWorld();
    var moves2 = 0;
    w2.down('ArrowRight'); w2.advance(80); w2.up('ArrowRight');
    for (var g = 0; g < 60; g++) { w2.input.update(1 / 60); moves2 += w2.input.nav.dx; w2.advance(16); }
    eq(moves2, 1, 'single tap');
  });

  test('Escape can never be given a new job or taken', function () {
    var w = makeWorld();
    eq(w.input.setBinding('choose', 'Escape'), false, 'give Escape to choose');
    eq(w.input.setBinding('escape', 'KeyQ'), false, 'move escape');
    eq(w.input.codeForAction('escape'), 'Escape', 'escape still Escape');
  });

  test('changing a button saves, and "Reset to normal" puts it back', function () {
    var w = makeWorld();
    eq(w.input.setBinding('choose', 'KeyX'), true, 'set');
    eq(w.input.codeForAction('choose'), 'KeyX', 'choose now KeyX');
    var saved = JSON.parse(w.store['bellaMarbleMaze.controls.v1']);
    eq(saved.choose, 'KeyX', 'saved');
    w.input.resetBindings();
    eq(w.input.codeForAction('choose'), 'Space', 'reset');
  });

  test('taking a key from another action swaps them', function () {
    var w = makeWorld();
    w.input.setBinding('choose', 'KeyZ');
    eq(w.input.codeForAction('choose'), 'KeyZ', 'choose');
    eq(w.input.codeForAction('back'), 'Space', 'back got old key');
  });

  var failed = results.filter(function (r) { return !r.ok; });
  var lines = results.map(function (r) { return (r.ok ? 'PASS ' : 'FAIL ') + r.name + (r.ok ? '' : '  -> ' + r.err); });
  lines.push(failed.length ? (failed.length + ' FAILED') : ('All ' + results.length + ' tests passed'));

  if (typeof window === 'undefined') {
    console.log(lines.join('\n'));
    if (failed.length) process.exit(1);
  } else {
    var out = document.getElementById('out');
    if (out) out.textContent = lines.join('\n');
    document.body.style.background = failed.length ? '#ffd6d6' : '#d6ffd9';
  }
})();
