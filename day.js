/* The Daylight homepage: the film and the pause button on the moving rows. */
(function () {
  function icon(btn, paused) {
    btn.querySelector('[data-i-pause]').toggleAttribute('hidden', paused);
    btn.querySelector('[data-i-play]').toggleAttribute('hidden', !paused);
  }

  // The film starts when it is tapped, from the top and with its sound. When it ends, the picture and the button come back.
  var film = document.querySelector('[data-film]');
  if (film) {
    var v = film.querySelector('video'), go = film.querySelector('[data-play]');
    var rest = function () { v.controls = false; go.hidden = false; };
    var play = function () { var p = v.play(); if (p && p.catch) p.catch(function (e) { if (e.name !== 'AbortError') rest(); }); };
    go.addEventListener('click', function (e) {
      go.hidden = true; v.controls = true;
      if (v.error) v.load();
      play();
      // Nothing arrived after five seconds: ask for the file again, once.
      setTimeout(function () { if (v.readyState || v.paused) return; if (window.gtag) gtag('event', 'film_stuck', { net: v.networkState }); v.load(); play(); }, 5000);
      if (!e.detail) v.focus({ preventScroll: true });
      if (window.gtag) gtag('event', 'film_play');
    });
    v.addEventListener('ended', function () { rest(); v.load(); });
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
})();

/* Motion: things below the fold rise as you reach them. Only what is still below the fold is hidden, only with this
   script running, and never for someone who asked for less motion. The look is in site.css and day.css ("Motion"). */
(function () {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var one = '.v-head, .v-sec .v-h2, .d-h2, .d-sub, .v-card, .v-tpl, .v-links a, .v-others, .v-table-wrap, .v-prose p, .v-log__group, .v-offer, .v-addon, .v-faq details, .d-faq details, .d-plan, .d-offer, .d-feat, .d-rest, .d-receipt, .d-switch, .d-client, .d-trades li, .d-kito, .d-steps li, .d-row > div:first-child, .d-sites__act, .p-why, .p-why__list li, .p-steps li, .p-plan, .p-card, .v-night__copy > *, .d-end .d-wrap > *, .bq-row, .bq-cta, .bq-fig, .bq-next a';
  var dev = '.d-dev, .p-why__dev, .d-app__art';
  var fold = innerHeight * 0.94, seen = new Set(), list = [];
  var add = function (sel, kind) { document.querySelectorAll(sel).forEach(function (e) {
    if (seen.has(e) || e.closest('.d-hero, .v-phead, .d-nav, .d-foot') || e.getBoundingClientRect().top < fold || e.getBoundingClientRect().left > innerWidth) return;
    for (var p = e.parentElement; p; p = p.parentElement) if (seen.has(p) && kind !== 'dev' && !p.matches('.p-why')) return;
    seen.add(e); list.push([e, kind]);
  }); };
  add('.p-why', 'up'); add(dev, 'dev'); add(one, 'up');
  var io = new IntersectionObserver(function (es) {
    var n = 0; es.forEach(function (x) { if (!x.isIntersecting) return; io.unobserve(x.target); x.target.style.setProperty('--d', Math.min(n++ * 0.07, 0.28) + 's'); x.target.classList.add('is-in');
      x.target.addEventListener('transitionend', function f(e) { if (e.target !== x.target || e.propertyName !== 'transform') return; x.target.removeAttribute('data-in'); x.target.classList.remove('is-in'); x.target.removeEventListener('transitionend', f); }); });
  }, { rootMargin: '0px', threshold: 0.01 });
  list.forEach(function (x) { x[0].setAttribute('data-in', x[1]); io.observe(x[0]); });
  // Yearly or monthly: the prices turn over.
  document.querySelectorAll('[data-v-cycle]').forEach(function (b) { b.addEventListener('click', function () { document.querySelectorAll('[data-yearly][data-monthly]').forEach(function (e) { e.classList.remove('is-flip'); void e.offsetWidth; e.style.display = 'inline-block'; e.classList.add('is-flip'); }); }); });
})();
