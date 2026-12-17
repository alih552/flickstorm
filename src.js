/*
  Where a visitor came from, passed on to the game.

  The landing page has no statistics of its own. The browser game counts where a player came from by
  the ?src= value of its address (letters, digits, - and _, at most 16). The buttons on this page
  carry their own value (site, about, end, ...), so a visitor who arrives at
    https://alih552.github.io/flickstorm/?src=reddit
  would be counted as "site". This script hands the visitor's own value to every "Play in browser"
  link instead, so play/?src=site becomes play/?src=reddit.

  Read in this order: src, utm_source, ref. A value counts only if it appears once and, in lower
  case, is 1 to 16 of a-z 0-9 - _. Anything else is ignored and the links stay as they are.
  No cookies, no storage, no network requests. Only links to play/ are touched.
*/
(function () {
  'use strict';
  if (typeof URLSearchParams !== 'function' || typeof URL !== 'function') return;
  var query = new URLSearchParams(window.location.search);
  var names = ['src', 'utm_source', 'ref'], value = null;
  for (var i = 0; i < names.length && value === null; i++) {
    var all = query.getAll(names[i]);
    if (all.length === 1 && /^[a-z0-9_-]{1,16}$/.test(all[0].toLowerCase())) value = all[0].toLowerCase();
  }
  if (value === null) return;
  var links = document.querySelectorAll('a[href*="play/"]');
  for (var j = 0; j < links.length; j++) {
    try {
      var u = new URL(links[j].getAttribute('href'), window.location.href);
      if (u.origin !== window.location.origin || !/\/play\/$/.test(u.pathname)) continue;
      u.searchParams.set('src', value);
      links[j].href = u.href;
    } catch (e) { /* leave this link as it is */ }
  }
})();
