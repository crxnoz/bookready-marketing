// The scholarships and grants list. The page is written on the day the deadlines
// were checked; this moves it to the reader's day, so a deadline that has passed
// never says "Open now", and lets a student pick what they study.
(function () {
  'use strict';
  var now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  var days = function (iso) { return Math.round((Date.parse(iso + 'T00:00:00Z') - today) / 864e5); };

  document.querySelectorAll('.gr-i').forEach(function (li) {
    var tag = li.querySelector('.gr-d span'), closes = li.dataset.closes, opens = li.dataset.opens;
    if (!tag || !closes) return;
    var left = days(closes), wait = opens ? days(opens) : 0;
    li.classList.remove('gr-i--open', 'gr-i--soon', 'gr-i--closed');
    if (left < 0) { li.classList.add('gr-i--closed'); tag.textContent = 'Closed'; li.parentNode.appendChild(li); }
    else if (wait > 0) { li.classList.add('gr-i--soon'); tag.textContent = wait === 1 ? 'Opens tomorrow' : 'Opens in ' + wait + ' days'; }
    else {
      li.classList.add('gr-i--open');
      if (left <= 14) li.classList.add('is-near');
      tag.textContent = left === 0 ? 'Last day' : left === 1 ? '1 day left' : left <= 60 ? left + ' days left' : 'Open now';
    }
  });

  document.querySelectorAll('.gr-pick').forEach(function (box) {
    var root = box.closest('.gr'), rows = [].slice.call(root.querySelectorAll('.gr-i')), say = root.querySelector('.gr-say');
    box.hidden = false;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var t = b.dataset.t, n = 0;
      box.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      rows.forEach(function (li) {
        li.hidden = !!t && (' ' + li.dataset.trades + ' ').indexOf(' ' + t + ' ') < 0;
        if (!li.hidden && !li.classList.contains('gr-i--closed')) n++;
      });
      say.hidden = !t;
      say.textContent = t ? n + (n === 1 ? ' scholarship for ' : ' scholarships for ') + { hair: 'hair students', barber: 'barber students', nails: 'nail students', skin: 'esthetics students', lashes: 'lash students', massage: 'massage students' }[t] + ', open now or opening soon.' : '';
    });
  });
})();
