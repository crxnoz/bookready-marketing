/* BKRDY page behavior, every page (2026-12-14). Vanilla, no deps.
   Analytics, signup intent and referral passthrough stay in nav.js,
   which every page loads; this file only drives the v2 nav menu and
   the pricing cycle switch. */

/* Phone menu */
(function () {
  var nav = document.querySelector('[data-v-nav]');
  if (!nav) return;
  var burger = nav.querySelector('[data-v-burger]');
  if (!burger) return;

  function set(open) {
    if (open) nav.setAttribute('data-open', '');
    else nav.removeAttribute('data-open');
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }

  burger.addEventListener('click', function () {
    set(!nav.hasAttribute('data-open'));
  });
  // A link in the menu closes it (the anchors scroll within the page).
  nav.querySelectorAll('.v-drawer a').forEach(function (a) {
    a.addEventListener('click', function () { set(false); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.hasAttribute('data-open')) { set(false); burger.focus(); }
  });
})();

/* Pricing: yearly or monthly. Every element with data-yearly and
   data-monthly swaps its text. */
(function () {
  var buttons = document.querySelectorAll('[data-v-cycle]');
  if (!buttons.length) return;

  function show(cycle) {
    buttons.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-v-cycle') === cycle ? 'true' : 'false');
    });
    document.querySelectorAll('[data-yearly][data-monthly]').forEach(function (el) {
      el.textContent = el.getAttribute('data-' + cycle);
    });
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () { show(b.getAttribute('data-v-cycle')); });
  });
})();

/* Templates index: filter the gallery by mood. Each card lists its
   moods in data-moods; "all" shows every card. */
(function () {
  var buttons = document.querySelectorAll('[data-v-filter]');
  if (!buttons.length) return;
  var cards = document.querySelectorAll('[data-moods]');

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      var pick = b.getAttribute('data-v-filter');
      buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      cards.forEach(function (c) {
        var moods = ' ' + c.getAttribute('data-moods') + ' ';
        if (pick === 'all' || moods.indexOf(' ' + pick + ' ') !== -1) c.removeAttribute('hidden');
        else c.setAttribute('hidden', '');
      });
    });
  });
})();

// Email capture (newsletter, community, tutorials, contact, roadmap): posts
// to the same /leads endpoint the old forms used, tagged with data-source.
(function () {
  var forms = document.querySelectorAll('[data-v-lead]');
  if (!forms.length) return;
  forms.forEach(function (form) {
    var box = form.closest('[data-v-lead-box]');
    var input = form.querySelector('input[type="email"]');
    var btn = form.querySelector('button');
    var label = btn.textContent;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = (input.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      input.removeAttribute('aria-invalid');
      btn.disabled = true; btn.textContent = 'Sending';
      fetch('https://api.bkrdy.me/api/v1/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ email: email, source: form.getAttribute('data-source') || 'site' })
      }).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
        .then(function () {
          form.hidden = true;
          var ok = box && box.querySelector('[data-v-lead-ok]');
          if (ok) ok.removeAttribute('hidden');
        })
        .catch(function () { btn.disabled = false; btn.textContent = label; input.setAttribute('aria-invalid', 'true'); input.focus(); });
    });
  });
})();

/* Homepage: things to ask Kito. Each chip shows its conversation in the
   product shot. They take turns on their own until someone picks one. */
(function () {
  var asks = document.querySelectorAll('[data-kito-ask]');
  if (!asks.length) return;
  var demos = document.querySelectorAll('[data-kito-demo]');
  var order = Array.prototype.map.call(asks, function (b) { return b.getAttribute('data-kito-ask'); });
  var at = 0;
  var timer = null;

  function show(key) {
    asks.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-kito-ask') === key ? 'true' : 'false');
    });
    demos.forEach(function (d) {
      if (d.getAttribute('data-kito-demo') === key) d.removeAttribute('hidden');
      else d.setAttribute('hidden', '');
    });
    at = order.indexOf(key);
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }

  asks.forEach(function (b) {
    b.addEventListener('click', function () { stop(); show(b.getAttribute('data-kito-ask')); });
  });

  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm) timer = setInterval(function () { show(order[(at + 1) % order.length]); }, 6000);
})();

/* The header's menus. */
(function () {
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
    // Tab goes into the menu that is open, and on to the next part after its last link.
    btns.forEach(function (b) {
      var links = pop(b).querySelectorAll('a'), last = links[links.length - 1];
      b.addEventListener('keydown', function (e) { if (e.key === 'Tab' && !e.shiftKey && !pop(b).hidden) { e.preventDefault(); links[0].focus(); } });
      links[0].addEventListener('keydown', function (e) { if (e.key === 'Tab' && e.shiftKey) { e.preventDefault(); b.focus(); } });
      last.addEventListener('keydown', function (e) { if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); show(); (b.nextElementSibling || card.querySelector('.d-nav__login')).focus(); } });
    });
    card.addEventListener('focusout', function (e) { if (e.relatedTarget && !card.contains(e.relatedTarget)) show(); });
    document.addEventListener('click', function (e) { if (!card.contains(e.target)) show(); });
    document.addEventListener('keydown', function (e) { var b = e.key === 'Escape' && open(); if (b) { show(); b.focus(); } });
  }
})();
