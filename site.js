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

/* Lighter on a phone: long lists open when you ask. The rules are at the end of site.css and day.css. Everything
   is put back when the window gets wide, and without this script it all stays open. */
(function () {
  var phone = matchMedia('(max-width: 560px)'), PLUS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>', undo = [];
  // Turns a heading into the button for what sits under it.
  function fold(box, label, open, set) {
    var html = label.innerHTML, btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'f-btn';
    btn.innerHTML = '<span>' + html + '</span>' + PLUS;
    label.innerHTML = ''; label.appendChild(btn); box.setAttribute('data-fold', '');
    var show = function (on) { btn.setAttribute('aria-expanded', on ? 'true' : 'false'); box.classList.toggle('is-unfolded', on); if (set) set(on); };
    btn.addEventListener('click', function () { show(btn.getAttribute('aria-expanded') !== 'true'); });
    show(open);
    undo.push(function () { label.innerHTML = html; box.removeAttribute('data-fold'); box.classList.remove('is-unfolded'); if (set) set(true); });
  }
  function each(sel, fn) { [].forEach.call(document.querySelectorAll(sel), fn); }

  function small() {
    each('.d-foot nav', function (n) { fold(n, n.querySelector('h2'), false); });
    each('.p-why__list', function (l) { [].forEach.call(l.children, function (li, i) { var h = li.querySelector('h3'); if (h && li.querySelector('p')) fold(li, h, i === 0); }); });
    each('[data-fold-label]', function (box) {
      var line = document.createElement('div'); line.textContent = box.getAttribute('data-fold-label');
      box.insertBefore(line, box.firstChild); fold(box, line, false);
      line.replaceWith(line.firstChild); undo.push(function () { var b = box.querySelector('.f-btn'); if (b) b.remove(); });
    });

    // Pricing: every feature, one plan at a time, one group open.
    var table = document.querySelector('#compare .v-table');
    if (table) {
      var pick = document.createElement('div'), names = [].slice.call(table.tHead.rows[0].cells, 1).map(function (c) { return c.firstChild.textContent.trim(); });
      pick.className = 'v-planpick'; pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Plan to show');
      names.forEach(function (name, i) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = name; pick.appendChild(b);
        b.addEventListener('click', function () { plan(i); });
      });
      var plan = function (i) { table.setAttribute('data-plan', i + 1); [].forEach.call(pick.children, function (b, n) { b.setAttribute('aria-pressed', n === i ? 'true' : 'false'); }); };
      plan(1); table.parentNode.parentNode.insertBefore(pick, table.parentNode);
      undo.push(function () { pick.remove(); table.removeAttribute('data-plan'); });
      [].forEach.call(table.querySelectorAll('.v-table__group'), function (g, n) {
        var rows = [], r = g.nextElementSibling;
        while (r && !r.classList.contains('v-table__group')) { rows.push(r); r = r.nextElementSibling; }
        fold(g, g.cells[0], n === 0, function (on) { rows.forEach(function (x) { x.classList.toggle('is-shut', !on); }); });
      });
    }

    // The blog: the ten newest first, the rest on a tap or when a topic is picked.
    var list = document.querySelector('.bq-rows'), chips = document.querySelector('.bq-chips');
    if (list && list.children.length > 14) {
      var more = document.createElement('button'), all = function () { list.classList.remove('is-short'); more.remove(); };
      more.type = 'button'; more.className = 'bq-more'; more.textContent = 'Show all ' + list.children.length + ' articles';
      list.classList.add('is-short'); list.after(more);
      more.addEventListener('click', function () { var next = list.children[10]; all(); next.focus({ preventScroll: true }); });
      if (chips) chips.addEventListener('click', all);
      undo.push(all);
    }
  }
  function apply() { if (phone.matches) small(); else { undo.reverse().forEach(function (f) { f(); }); undo = []; } }
  if (phone.matches) apply();
  phone.addEventListener('change', apply);
})();
