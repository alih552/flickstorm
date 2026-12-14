/*
  Daily Rift share banner. This is the only script on the site.

  The game shares links like
    https://alih552.github.io/flickstorm/?rift=2026-12-15&h=Nova&w=14&s=12345
  (rift = date, h = hero name, w = wave reached, s = score).

  If all four values are present and pass the checks below, the banner at the
  top of index.html is filled in and shown. Otherwise nothing happens and the
  page stays the normal landing page.

  Values from the address are never trusted: each one must match a strict
  pattern, and they are written with textContent only (never as HTML).
  No cookies, no storage, no network requests.
*/
(function () {
  'use strict';

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  var FIRST_RIFT = Date.UTC(2026, 11, 1);   // no rift is older than December 2026
  var DAY = 24 * 60 * 60 * 1000;

  var box = document.getElementById('rift');
  if (!box || typeof URLSearchParams !== 'function') return;

  var query = new URLSearchParams(window.location.search);

  // A value counts only if the parameter appears exactly once.
  function one(name) {
    var all = query.getAll(name);
    return all.length === 1 ? all[0] : null;
  }

  var rift = one('rift'), hero = one('h'), wave = one('w'), score = one('s');
  if (rift === null || hero === null || wave === null || score === null) return;

  // Date: YYYY-MM-DD, a real calendar day, not before the first rift and not in the future
  // (two days of slack for time zones and wrong clocks).
  var m = /^(20[0-9]{2})-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.exec(rift);
  if (!m) return;
  var year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
  var time = Date.UTC(year, month - 1, day);
  var check = new Date(time);
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return;
  if (time < FIRST_RIFT || time > Date.now() + 2 * DAY) return;

  // Hero name: letters only, 1 to 12 of them.
  if (!/^[A-Za-z]{1,12}$/.test(hero)) return;

  // Wave: 1 to 999. Score: 0 to 999,999,999. Digits only, no leading zeros, no signs.
  if (!/^[1-9][0-9]{0,2}$/.test(wave)) return;
  if (!/^(0|[1-9][0-9]{0,8})$/.test(score)) return;

  function put(id, text) {
    var el = document.getElementById(id);
    if (!el) return false;
    el.textContent = text;
    return true;
  }

  var ok = put('rift-hero', hero) &&
    put('rift-wave', wave) &&
    put('rift-date', day + ' ' + MONTHS[month - 1] + ' ' + year) &&
    put('rift-score', score.replace(/\B(?=([0-9]{3})+$)/g, ','));

  if (ok) box.hidden = false;
})();
