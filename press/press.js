/* The state picker on /press/. press.mjs runs the shared part too, so the page already
   says the right thing before this loads. A row: name, all, hair, nails, barbers,
   per 10,000 people, then the change since 2019 for all, hair, nails and barbers,
   the average yearly sales, and the rank among the states (0 for the US and DC). */
// shared:start
function fmt(x) { return Number(x).toLocaleString('en-US'); }
function change(g) { var r = Math.round(Math.abs(g)); return r === 0 ? 'about the same as in 2019' : (g > 0 ? 'up ' : 'down ') + r + '% since 2019'; }
function rank(k, per, us) {
  var W = ['', 'the most', 'the second most', 'the third most', 'the fourth most', 'the fifth most', 'the sixth most', 'the seventh most', 'the eighth most', 'the ninth most', 'the tenth most'];
  if (k > 0 && k < W.length) return ', ' + W[k] + ' of any state.';
  if (k === 50) return ', the fewest of any state.';
  if (k === 0 && per === us) return '.';
  return '. The national figure is ' + Math.round(us) + '.';
}
function sentence(r, us) {
  var name = r[0] === 'United States' || r[0] === 'District of Columbia' ? 'The ' + r[0] : r[0];
  return name + ' had ' + fmt(r[1]) + ' hair, nail and barber businesses with no employees in 2024, ' + change(r[6]) + '. That’s ' + Math.round(r[5]) + ' for every 10,000 people' + rank(r[11], r[5], us);
}
function rows(r) {
  var g = function (x) { return (Math.round(x) > 0 ? '+' : '') + (Math.round(x) || 0) + '%'; };
  return [['Hair and beauty', fmt(r[2]), g(r[7])], ['Nails', fmt(r[3]), g(r[8])], ['Barbers', fmt(r[4]), g(r[9])], ['All three', fmt(r[1]), g(r[6])], ['Average yearly sales, before costs', '$' + fmt(r[10]), '']];
}
// shared:end
(function () {
  var box = document.querySelector('[data-ps-state]');
  if (!box) return;
  var q = function (s) { return box.querySelector(s); };
  var data = JSON.parse(q('[data-ps-data]').textContent), us = data[0][5];
  var pick = q('[data-ps-pick]'), say = q('[data-ps-say]'), body = q('[data-ps-rows]'), copy = q('[data-ps-copy]');
  var slug = function (s) { return s.toLowerCase().replace(/[^a-z]+/g, '-'); };

  function show(i, note) {
    var r = data[i];
    say.textContent = sentence(r, us);
    body.textContent = '';
    rows(r).forEach(function (c) {
      var tr = document.createElement('tr');
      c.forEach(function (t, k) { var el = document.createElement(k ? 'td' : 'th'); if (!k) el.scope = 'row'; el.textContent = t; tr.appendChild(el); });
      body.appendChild(tr);
    });
    copy.textContent = 'Copy the sentence';
    if (note) history.replaceState(null, '', +i ? '?state=' + slug(r[0]) + '#your-state' : location.pathname);
  }
  pick.addEventListener('change', function () { show(pick.value, true); });

  copy.addEventListener('click', function () {
    var text = say.textContent + '\nSource: BKRDY, from US Census Bureau data. https://bkrdy.com/guides/salon-industry-statistics/';
    var done = function (ok) { copy.textContent = ok ? 'Copied' : 'Select the text to copy it'; setTimeout(function () { copy.textContent = 'Copy the sentence'; }, 2400); };
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
    var t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* old browser */ } t.remove(); done(ok);
  });

  // A link can open on a state: /press/?state=florida
  var want = new URLSearchParams(location.search).get('state');
  var at = want ? data.findIndex(function (r) { return slug(r[0]) === slug(want); }) : -1;
  if (at < 0) at = +pick.value || 0; // the browser may remember the last pick
  pick.value = String(at);
  show(at);
})();
