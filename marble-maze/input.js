/*
  input.js - the one place that reads keys.

  The family arcade stick shows up as a USB keyboard, so everything here
  reads KeyboardEvent.code. The game never reads key events itself. It asks:
    input.isHeld('choose')      is that action held right now?
    input.wasPressed('choose')  was it pressed this frame? (true for one frame)
    input.nav                   one-step menu moves, with hold-to-repeat

  Bounce filter: the stick's switches chatter. When a key changes, further
  changes of that same key are ignored for 40 ms. After 40 ms the key's real
  state is checked again, and accepted only if it is still different.
*/
(function (root) {
  'use strict';

  var BOUNCE_MS = 40;
  var REPEAT_FIRST = 0.40; // seconds before a held stick repeats in menus
  var REPEAT_NEXT = 0.13;  // seconds between repeats after that
  var STORAGE_KEY = 'bellaMarbleMaze.controls.v1';

  // The arcade stick, and the keyboard key each part sends.
  var STICK = {
    arrows: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
    // Rows read left to right, as the player sees them.
    topRow: [
      { code: 'KeyX', color: 'red' },
      { code: 'KeyC', color: 'blue' },
      { code: 'KeyB', color: 'teal' },
      { code: 'KeyV', color: 'yellow' }
    ],
    bottomRow: [
      { code: 'Space', color: 'red' },
      { code: 'KeyZ', color: 'blue' },
      { code: 'Digit2', color: 'teal' },
      { code: 'Digit1', color: 'yellow' }
    ],
    white: [
      { code: 'Enter', name: 'Player' },
      { code: 'Escape', name: 'Coin' }
    ]
  };

  var STICK_CODES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'Space', 'KeyZ', 'Digit2', 'Digit1', 'KeyX', 'KeyC', 'KeyB', 'KeyV',
    'Enter', 'Escape'];

  // House rules. Escape is fixed and is not in this list on purpose.
  var DEFAULT_BINDINGS = {
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    choose: 'Space',
    back: 'KeyZ',
    pause: 'Enter'
  };

  function keyLabel(code) {
    if (!code) return '?';
    var names = {
      Space: 'Space', Enter: 'Enter', Escape: 'Esc',
      ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192',
      ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
      AltLeft: 'Alt', AltRight: 'Alt', Tab: 'Tab', Backspace: 'Back'
    };
    if (names[code]) return names[code];
    if (code.indexOf('Key') === 0) return code.slice(3);
    if (code.indexOf('Digit') === 0) return code.slice(5);
    if (code.indexOf('Numpad') === 0) return 'Num ' + code.slice(6);
    return code;
  }

  function safeStorage() {
    try {
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch (e) { /* storage blocked, keep going */ }
    return null;
  }

  function copy(obj) {
    var out = {};
    for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k)) out[k] = obj[k];
    return out;
  }

  function createInput(opts) {
    opts = opts || {};
    var now = opts.now || function () { return (typeof performance !== 'undefined' ? performance : Date).now(); };
    var setT = opts.setTimeout || function (f, ms) { return setTimeout(f, ms); };
    var clearT = opts.clearTimeout || function (id) { clearTimeout(id); };
    var storage = opts.storage !== undefined ? opts.storage : safeStorage();

    var raw = {};        // last state the browser told us, per key
    var stable = {};     // state after the bounce filter, per key
    var lockUntil = {};  // ignore changes of this key until this time
    var timers = {};
    var pending = {};    // presses since the last frame
    var justPressed = {};
    var pressLog = [];
    var frameLog = [];
    var pressCount = {};
    var repeatLeft = {};
    var bindings = loadBindings();

    var api = {
      BOUNCE_MS: BOUNCE_MS,
      nav: { dx: 0, dy: 0 }
    };

    function loadBindings() {
      var b = copy(DEFAULT_BINDINGS);
      if (!storage) return b;
      try {
        var saved = JSON.parse(storage.getItem(STORAGE_KEY) || 'null');
        if (saved && typeof saved === 'object') {
          for (var k in DEFAULT_BINDINGS) {
            if (typeof saved[k] === 'string' && saved[k] && saved[k] !== 'Escape') b[k] = saved[k];
          }
        }
      } catch (e) { /* bad save, use defaults */ }
      return b;
    }

    function saveBindings() {
      if (!storage) return;
      try { storage.setItem(STORAGE_KEY, JSON.stringify(bindings)); } catch (e) { /* ignore */ }
    }

    function accept(code, down) {
      stable[code] = down;
      lockUntil[code] = now() + BOUNCE_MS;
      if (down) {
        pending[code] = (pending[code] || 0) + 1;
        pressCount[code] = (pressCount[code] || 0) + 1;
        pressLog.push(code);
      }
      if (timers[code]) clearT(timers[code]);
      timers[code] = setT(function () {
        timers[code] = null;
        // Only accept a new state if it is still true after the wait.
        if (!!raw[code] !== !!stable[code]) accept(code, !!raw[code]);
      }, BOUNCE_MS);
    }

    function handle(code, down, isRepeat) {
      if (!code || isRepeat) return; // ignore the browser's auto repeat
      raw[code] = down;
      if (lockUntil[code] && now() < lockUntil[code]) return; // still bouncing
      if (!!stable[code] !== down) accept(code, down);
    }

    function isGameCode(code) {
      if (STICK_CODES.indexOf(code) !== -1) return true;
      for (var k in bindings) if (bindings[k] === code) return true;
      return false;
    }

    function releaseAll() {
      for (var code in timers) if (timers[code]) { clearT(timers[code]); timers[code] = null; }
      raw = {};
      stable = {};
      lockUntil = {};
      repeatLeft = {};
    }

    api.keydown = function (e) {
      if (isGameCode(e.code) && e.preventDefault) e.preventDefault();
      handle(e.code, true, e.repeat);
    };
    api.keyup = function (e) {
      if (isGameCode(e.code) && e.preventDefault) e.preventDefault();
      handle(e.code, false, false);
    };

    api.attach = function (win, doc) {
      win.addEventListener('keydown', api.keydown, true);
      win.addEventListener('keyup', api.keyup, true);
      win.addEventListener('blur', releaseAll);
      if (doc) {
        doc.addEventListener('visibilitychange', function () {
          if (doc.hidden || doc.visibilityState === 'hidden') releaseAll();
        });
      }
    };

    api.releaseAll = releaseAll;

    // Call once at the start of every game frame.
    api.update = function (dt) {
      justPressed = pending;
      pending = {};
      frameLog = pressLog;
      pressLog = [];

      var nav = { dx: 0, dy: 0 };
      var dirs = [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]];
      for (var i = 0; i < dirs.length; i++) {
        var name = dirs[i][0];
        var code = bindings[name];
        var fire = false;
        if (justPressed[code]) {
          fire = true;
          repeatLeft[name] = REPEAT_FIRST;
        } else if (stable[code]) {
          repeatLeft[name] = (repeatLeft[name] === undefined ? REPEAT_FIRST : repeatLeft[name]) - (dt || 0);
          if (repeatLeft[name] <= 0) {
            fire = true;
            repeatLeft[name] = REPEAT_NEXT;
          }
        } else {
          delete repeatLeft[name];
        }
        if (fire) { nav.dx += dirs[i][1]; nav.dy += dirs[i][2]; }
      }
      api.nav = nav;
    };

    function codeFor(action) {
      return action === 'escape' ? 'Escape' : bindings[action];
    }

    api.isHeld = function (action) { return !!stable[codeFor(action)]; };
    api.wasPressed = function (action) { return !!justPressed[codeFor(action)]; };
    api.isCodeHeld = function (code) { return !!stable[code]; };
    api.codeWasPressed = function (code) { return !!justPressed[code]; };
    api.frameCodes = function () { return frameLog.slice(); };
    api.pressCount = function (code) { return pressCount[code] || 0; };
    api.resetCounts = function () { pressCount = {}; };
    api.anyPressed = function () { return frameLog.length > 0; };

    api.getBindings = function () { return copy(bindings); };
    api.codeForAction = codeFor;
    api.actionsForCode = function (code) {
      var out = [];
      if (code === 'Escape') out.push('escape');
      for (var k in bindings) if (bindings[k] === code) out.push(k);
      return out;
    };

    // Give an action a new key. Escape can never be moved or taken.
    api.setBinding = function (action, code) {
      if (action === 'escape' || code === 'Escape' || !code) return false;
      if (!Object.prototype.hasOwnProperty.call(DEFAULT_BINDINGS, action)) return false;
      var old = bindings[action];
      for (var k in bindings) {
        if (k !== action && bindings[k] === code) bindings[k] = old; // swap
      }
      bindings[action] = code;
      saveBindings();
      return true;
    };

    api.resetBindings = function () {
      bindings = copy(DEFAULT_BINDINGS);
      saveBindings();
    };

    return api;
  }

  var BellaInput = {
    createInput: createInput,
    DEFAULT_BINDINGS: DEFAULT_BINDINGS,
    STICK: STICK,
    STICK_CODES: STICK_CODES,
    BOUNCE_MS: BOUNCE_MS,
    keyLabel: keyLabel
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = BellaInput;
  else root.BellaInput = BellaInput;
})(typeof window !== 'undefined' ? window : this);
