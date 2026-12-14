/*
  Gameplay loop on the landing pages (the <video id="loop"> element).

  The video is silent and is not downloaded with the page (preload="none").
  This script starts it only when all of these are true:
    - the visitor has not asked their device for reduced motion,
    - the browser is not in data saver mode,
    - the video is on screen.
  It pauses when the video is scrolled away, and it never restarts a video
  the visitor paused by hand. The video keeps its own controls, so it can
  always be paused or played. Without this script the page shows the poster
  picture with a play button.

  No cookies, no storage, no network requests of its own.
*/
(function () {
  'use strict';

  var video = document.getElementById('loop');
  if (!video || typeof video.play !== 'function') return;
  if (typeof IntersectionObserver !== 'function' || typeof window.matchMedia !== 'function') return;

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var net = navigator.connection;
  if (calm.matches || (net && net.saveData)) return;

  var onScreen = false;   // the video is in view right now
  var byHand = false;     // the visitor pressed pause: leave it alone
  var ours = false;       // the next pause event comes from this script

  function start() {
    if (!onScreen || byHand || calm.matches || !video.paused) return;
    var p = video.play();
    if (p && typeof p.catch === 'function') p.catch(function () {});   // autoplay refused: the poster stays
  }
  function stop() {
    if (video.paused) return;
    ours = true;
    video.pause();
  }

  video.addEventListener('pause', function () {
    if (ours) ours = false; else byHand = true;
  });
  video.addEventListener('play', function () { byHand = false; });

  new IntersectionObserver(function (entries) {
    onScreen = entries[entries.length - 1].isIntersecting;
    if (onScreen) start(); else stop();
  }, { threshold: 0.4 }).observe(video);

  // The setting can change while the page is open.
  if (typeof calm.addEventListener === 'function') {
    calm.addEventListener('change', function () { if (calm.matches) stop(); else start(); });
  }
})();
