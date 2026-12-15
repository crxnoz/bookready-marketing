/* The price calculator (content/blog-tools/prices.mjs draws it and works out
   the first answer). Their numbers stay in this browser, so the next guide
   opens with them already in. Nothing is sent anywhere. */
(function () {
  var KEEP = 'bkrdy_price_calc';
  document.querySelectorAll('[data-price-calc]').forEach(function (el) {
    var prices = JSON.parse(el.getAttribute('data-prices'));
    var at = function (k) { return el.querySelector('[data-pc="' + k + '"]'); };
    var out = function (k) { return el.querySelector('[data-pc-' + k + ']'); };
    var num = function (k) { var n = parseFloat(at(k).value); return n > 0 && isFinite(n) ? Math.min(n, 100000) : 0; };
    var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
    var service = at('service'), used = false, mine = false;

    try {
      var kept = JSON.parse(localStorage.getItem(KEEP) || '{}');
      ['hourly', 'monthly', 'hours'].forEach(function (k) { if (typeof kept[k] === 'number') at(k).value = kept[k]; });
      if (kept.hourly !== undefined) { out('note').hidden = true; mine = true; }
    } catch (_) {}

    function draw() {
      var s = prices[service.value], min = num('minutes'), hours = num('hours');
      var pay = num('hourly') * min / 60, costs = hours ? num('monthly') / hours * min / 60 : 0, product = num('product');
      var exact = pay + costs + product, price = exact < 30 ? Math.round(exact) : Math.round(exact / 5) * 5;
      var ready = min > 0 && exact > 0;
      out('price').textContent = ready ? money(price) : '$0';
      out('pay').textContent = money(pay); out('costs').textContent = money(costs); out('prod').textContent = money(product);
      out('sum').textContent = money(num('monthly')) + ' a month';

      var most = 'Most of the ' + s.n + ' menus we read charge ' + (s.l === s.h ? '$' + s.l : '$' + s.l + ' to $' + s.h) + '.';
      out('low').textContent = '$' + s.l; out('high').textContent = '$' + s.h;
      out('say').textContent = ! ready ? 'Add your time and what you want to earn.'
        : ! mine ? most + ' Put in your numbers to see where you land.'
        : price < s.l ? most + ' You may have room to charge more.'
        : price > s.h ? most + ' Yours is higher, so check your time and costs, or show why you’re worth it.'
        : most + ' You’re right in there.';

      // The menus' range sits in the middle third. A price far outside stops at the end.
      var range = out('range'), w = Math.max(s.h - s.l, 4), p = (price - s.l) / w;
      range.style.setProperty('--at', Math.max(2, Math.min(98, 33.3 + p * 33.4)) + '%');
      range.hidden = ! ready;
    }

    function touched() {
      out('note').hidden = true;
      try { localStorage.setItem(KEEP, JSON.stringify({ hourly: num('hourly'), monthly: num('monthly'), hours: num('hours') })); } catch (_) {}
      if (used) return;
      used = true;
      if (window.gtag) window.gtag('event', 'price_calculator', { service: service.value, page: location.pathname });
    }

    service.addEventListener('change', function () { at('minutes').value = prices[service.value].m; draw(); });
    el.querySelectorAll('input').forEach(function (i) {
      i.addEventListener('input', function () { mine = true; draw(); touched(); });
      i.addEventListener('focus', function () { i.select(); });
      // Scrolling past a number box must not change the number in it.
      i.addEventListener('wheel', function () { i.blur(); }, { passive: true });
    });
    draw();
  });
})();
