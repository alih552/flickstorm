/*
  One link for every device: https://alih552.github.io/flickstorm/get/?src=wa
  Android goes to Google Play, iPhone and iPad go to the App Store, anything else goes to the landing page.
  The ?src= value (1-16 of a-z 0-9 - _) is kept: Play gets it as utm_source in its referrer, the landing page and
  the browser game get it as src. No cookies, no storage, no network requests of its own.
  If the redirect doesn't happen, the page shows all three buttons.
*/
(function () {
  'use strict';
  var src = '';
  try {
    var all = new URLSearchParams(location.search).getAll('src');
    if (all.length === 1 && /^[a-z0-9_-]{1,16}$/.test(all[0].toLowerCase())) src = all[0].toLowerCase();
  } catch (e) { /* no src */ }
  var play = 'https://play.google.com/store/apps/details?id=com.flickstorm.game' +
    (src ? '&referrer=' + encodeURIComponent('utm_source=' + src + '&utm_medium=link') : '');
  var ios = 'https://apps.apple.com/app/id6847053475';
  var web = '../play/' + (src ? '?src=' + src : '');
  var land = '../' + (src ? '?src=' + src : '');
  document.getElementById('play').href = play;
  document.getElementById('web').href = web;
  var ua = navigator.userAgent || '';
  var iPadOS = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  var target = /Android/i.test(ua) ? play : (/iPhone|iPad|iPod/.test(ua) || iPadOS) ? ios : land;
  location.replace(target);
})();
