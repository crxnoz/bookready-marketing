/* The Daylight homepage: the demo video with its five parts, and the pause button on the moving rows. */
(function () {
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var slow = navigator.connection && navigator.connection.saveData;

  function icon(btn, paused) {
    btn.querySelector('[data-i-pause]').toggleAttribute('hidden', paused);
    btn.querySelector('[data-i-play]').toggleAttribute('hidden', !paused);
  }

  var box = document.querySelector('[data-demo]');
  if (box) {
    var v = box.querySelector('video'), pp = box.querySelector('[data-pp]');
    var tabs = [].slice.call(document.querySelectorAll('[data-ch]'));
    var starts = tabs.map(function (b) { return +b.getAttribute('data-ch'); });
    var held = !!(calm || slow), ticking = false;
    var paint = function () { icon(pp, v.paused); pp.setAttribute('aria-label', v.paused ? 'Play the video' : 'Pause the video'); };
    var play = function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    var tick = function () {
      var t = v.currentTime, end = v.duration || 38, at = 0;
      starts.forEach(function (s, i) { if (t >= s) at = i; });
      v.style.setProperty('--x', tabs[at].getAttribute('data-x') + '%');
      tabs.forEach(function (b, i) {
        b.setAttribute('aria-pressed', i === at ? 'true' : 'false');
        var part = i < at ? 1 : i > at ? 0 : Math.min(1, (t - starts[i]) / ((starts[i + 1] || end) - starts[i]));
        b.querySelector('i').style.transform = 'scaleX(' + part + ')';
      });
      if (v.paused) { ticking = false; return; }
      requestAnimationFrame(tick);
    };
    var run = function () { if (!ticking) { ticking = true; requestAnimationFrame(tick); } };
    pp.addEventListener('click', function () { held = !v.paused; if (v.paused) play(); else v.pause(); });
    v.addEventListener('play', function () { paint(); run(); });
    v.addEventListener('pause', paint);
    v.addEventListener('seeked', run);
    tabs.forEach(function (b, i) { b.addEventListener('click', function () { v.currentTime = starts[i] + 0.05; held = false; play(); }); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { if (e[0].isIntersecting) { if (!held) play(); } else v.pause(); }, { threshold: 0.2 }).observe(box);
    } else if (!held) play();
    paint();
  }

  var lanes = document.querySelector('[data-lanes]');
  if (lanes) {
    var hold = lanes.querySelector('[data-hold]');
    // Every site in the rows loads as the section gets close, so none drifts in blank.
    var wake = function () { [].forEach.call(lanes.querySelectorAll('img'), function (i) { i.loading = 'eager'; }); };
    if ('IntersectionObserver' in window) { var near = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { wake(); near.disconnect(); } }, { rootMargin: '700px 0px' }); near.observe(lanes); } else wake();
    hold.addEventListener('click', function () {
      var on = lanes.classList.toggle('is-held');
      icon(hold, on);
      hold.setAttribute('aria-label', on ? 'Move the rows again' : 'Pause the moving rows');
    });
  }

  // The two menus in the header: hover with a mouse, tap or Enter otherwise.
  var card = document.querySelector('[data-nav]');
  if (card) {
    var btns = [].slice.call(card.querySelectorAll('[data-pop]')), shut, touch = false;
    var pop = function (b) { return document.getElementById(b.getAttribute('data-pop')); };
    var show = function (b) { clearTimeout(shut); btns.forEach(function (x) { x.setAttribute('aria-expanded', x === b ? 'true' : 'false'); pop(x).hidden = x !== b; }); };
    var open = function () { return btns.filter(function (b) { return !pop(b).hidden; })[0]; };
    card.addEventListener('pointerdown', function (e) { touch = e.pointerType !== 'mouse'; });
    card.addEventListener('pointerenter', function (e) { clearTimeout(shut); if (e.pointerType === 'mouse') card.querySelectorAll('.d-pop img').forEach(function (i) { i.loading = 'eager'; }); });
    card.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') shut = setTimeout(show, 220); });
    btns.forEach(function (b) {
      b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') show(b); });
      // With a mouse the menu is already open from the hover, so a click keeps it.
      b.addEventListener('click', function (e) { show(open() === b && (touch || !e.detail) ? null : b); });
    });
    card.querySelectorAll('.d-nav__links > a').forEach(function (a) { a.addEventListener('pointerenter', function () { show(); }); });
    card.addEventListener('focusout', function (e) { if (e.relatedTarget && !card.contains(e.relatedTarget)) show(); });
    document.addEventListener('click', function (e) { if (!card.contains(e.target)) show(); });
    document.addEventListener('keydown', function (e) { var b = e.key === 'Escape' && open(); if (b) { show(); b.focus(); } });
  }
})();
