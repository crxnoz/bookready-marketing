/* The Daylight homepage: the film with its five parts and the pause button on the moving rows. */
(function () {
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var slow = navigator.connection && navigator.connection.saveData;

  function icon(btn, paused) {
    btn.querySelector('[data-i-pause]').toggleAttribute('hidden', paused);
    btn.querySelector('[data-i-play]').toggleAttribute('hidden', !paused);
  }

  // The film, twice: a wide one, and one that stands up for phones. CSS shows one of them. Same clock, same five parts.
  // Without sound it runs from the day to the last words and around again; the headline over it already says the opening and the end.
  var FROM = 5.1, TO = 83.2;
  var tabs = [].slice.call(document.querySelectorAll('[data-ch]')), starts = tabs.map(function (b) { return +b.getAttribute('data-ch'); });
  var rail = tabs[0] && tabs[0].parentNode, decks = [].map.call(document.querySelectorAll('[data-demo]'), function (box) {
    var v = box.querySelector('video'), pp = box.querySelector('[data-pp]'), say = box.querySelector('[data-loud-say]'), last = -1;
    var held = !!(calm || slow), ticking = false, loud = false;
    var shown = function () { return box.offsetWidth > 0; };
    var paint = function () { icon(pp, v.paused); pp.setAttribute('aria-label', v.paused ? 'Play the video' : 'Pause the video'); };
    var play = function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); };
    var jump = function (s) { if (v.readyState) v.currentTime = s; else v.addEventListener('loadedmetadata', function () { v.currentTime = s; }, { once: true }); };
    var hush = function (words) { loud = false; v.controls = false; v.muted = true; box.classList.remove('is-loud'); say.textContent = words; };
    var tick = function () {
      var t = v.currentTime, at = 0;
      if (!shown()) { v.pause(); ticking = false; return; }
      if (!loud && !v.seeking && v.readyState && (t < FROM - 0.3 || t >= TO)) v.currentTime = FROM;
      starts.forEach(function (s, i) { if (t >= s) at = i; });
      tabs.forEach(function (b, i) {
        b.setAttribute('aria-pressed', i === at ? 'true' : 'false');
        var part = i < at ? 1 : i > at ? 0 : Math.max(0, Math.min(1, (t - starts[i]) / ((starts[i + 1] || TO) - starts[i])));
        b.querySelector('i').style.transform = 'scaleX(' + part + ')';
      });
      // On a phone the row of parts follows the video.
      if (at !== last) { if (last > -1 && rail.scrollWidth > rail.clientWidth) rail.scrollTo({ left: tabs[at].offsetLeft - tabs[0].offsetLeft, behavior: calm ? 'auto' : 'smooth' }); last = at; }
      if (v.paused) { ticking = false; return; }
      requestAnimationFrame(tick);
    };
    var run = function () { if (!ticking) { ticking = true; requestAnimationFrame(tick); } };
    pp.addEventListener('click', function () { held = !v.paused; if (v.paused) play(); else v.pause(); });
    // With sound: from the top, with the browser's own controls. Only a press starts it, and it never starts again by itself.
    box.querySelector('[data-loud]').addEventListener('click', function () { loud = held = true; box.classList.add('is-loud'); v.muted = false; v.volume = 1; v.controls = true; jump(0); play(); v.focus({ preventScroll: true }); if (window.gtag) gtag('event', 'film_with_sound'); });
    v.addEventListener('ended', function () { hush('Watch again'); paint(); });
    v.addEventListener('play', function () { paint(); run(); });
    v.addEventListener('pause', paint);
    v.addEventListener('seeked', run);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (e) { if (e[0].isIntersecting) { if (!held) play(); } else if (!document.fullscreenElement) v.pause(); }, { threshold: 0.2 }).observe(box);
    } else if (!held && shown()) play();
    paint();
    return { shown: shown, go: function (i) { if (!loud) held = false; jump(starts[i] + 0.05); play(); } };
  });
  tabs.forEach(function (b, i) { b.addEventListener('click', function () { decks.forEach(function (d) { if (d.shown()) d.go(i); }); }); });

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
