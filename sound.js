/*
  sound.js - cheerful sounds made right in the browser.
  No sound files to download. Nothing loaded from other websites.
*/
var Sound = (function () {
  'use strict';
  var ctx = null;
  var master = null;
  var lastBump = 0;

  function unlock() {
    try {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.35;
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { ctx = null; }
  }

  function tone(freq, dur, type, vol, delay, slideTo) {
    if (!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  return {
    unlock: unlock,
    blip: function () { tone(660, 0.06, 'triangle', 0.18); },
    choose: function () { tone(523, 0.08, 'triangle', 0.3); tone(784, 0.14, 'triangle', 0.3, 0.07); },
    back: function () { tone(440, 0.08, 'triangle', 0.22); tone(330, 0.12, 'triangle', 0.2, 0.06); },
    bump: function (speed) {
      if (!ctx) return;
      var now = ctx.currentTime;
      if (now - lastBump < 0.06) return;
      lastBump = now;
      tone(160 + Math.min(speed, 6) * 30, 0.07, 'sine', Math.min(0.35, 0.06 * speed));
    },
    star: function () { tone(988, 0.1, 'sine', 0.3); tone(1319, 0.22, 'sine', 0.28, 0.08); },
    locked: function () { tone(260, 0.12, 'square', 0.1); tone(200, 0.16, 'square', 0.1, 0.1); },
    fall: function () { tone(700, 0.55, 'sine', 0.3, 0, 110); },
    win: function () {
      var notes = [523, 659, 784, 1047, 784, 1047];
      for (var i = 0; i < notes.length; i++) tone(notes[i], 0.18, 'triangle', 0.3, i * 0.11);
    },
    tick: function () { tone(1200, 0.03, 'square', 0.05); }
  };
})();
