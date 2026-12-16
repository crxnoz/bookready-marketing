/* The door sign maker. Draws a 5 by 7 inch sign at 300 dpi on a canvas.
   Nothing they type leaves this browser. ?lang=es shows it in Spanish. */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var T = {
    en: { heads: ['Book your next visit', 'Skip the DMs. Book here.', 'Loved it? Book again.'], steps: 'Point your camera. Pick a time. Done.', name: 'Your studio', link: 'your booking link', bad: 'That doesn’t look like a link. Try something like yourname.com/book.', ok: 'Your code opens ', none: 'Paste the link where clients book. Any booking app works.', file: 'door-sign' },
    es: { heads: ['Reserva tu próxima cita', 'Sin mensajes. Reserva aquí.', '¿Te encantó? Vuelve pronto.'], steps: 'Apunta la cámara. Elige la hora. Listo.', name: 'Tu estudio', link: 'tu link de reservas', bad: 'Eso no parece un link. Prueba algo como tunombre.com/citas.', ok: 'Tu código abre ', none: 'Pega el link donde reservan tus clientas. Sirve cualquier app de citas.', file: 'letrero-puerta' }
  };
  var es = /(^|[?&])lang=es(&|$)/.test(location.search), L = T[es ? 'es' : 'en'];
  if (es) { document.documentElement.lang = 'es'; document.querySelectorAll('[data-es]').forEach(function (n) { n.textContent = n.getAttribute('data-es'); }); $('#ds-name').placeholder = 'Estudio Carmen'; }
  document.querySelectorAll('[data-head]').forEach(function (n, i) { n.textContent = L.heads[i]; });
  var LOOK = { cream: ['#F8F3EA', '#1F2A3C', '#B4532F'], pink: ['#F9DDE3', '#4A1F2E', '#B03A5B'], sage: ['#DCE6D5', '#24382B', '#4E6B45'], night: ['#1F2A3C', '#FFFFFF', '#FFD97A'] };
  var cv = $('#ds-canvas'), c = cv.getContext('2d'), W = 1500, H = 2100, good = false;

  function url(v) {
    v = v.trim(); if (! v || /\s/.test(v)) return null;
    if (v.charAt(0) === '@') v = 'instagram.com/' + v.slice(1);
    if (! /^https?:\/\//i.test(v)) { if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(v)) return null; v = 'https://' + v; }
    try { var u = new URL(v); return /\.[a-z]{2,}$/i.test(u.hostname) ? u.href : null; } catch (_) { return null; }
  }
  // The biggest size that fits, on at most `rows` lines.
  function fit(text, font, size, min, width, rows) {
    for (; size > min; size -= 4) {
      c.font = font.replace('$', size + 'px'); var lines = [''], wide = false;
      text.split(' ').forEach(function (w) { var t = (lines[lines.length - 1] + ' ' + w).trim(); if (c.measureText(w).width > width) wide = true; if (c.measureText(t).width > width) lines.push(w); else lines[lines.length - 1] = t; });
      if (! wide && lines.length <= rows) {
        // Two lines: break where they come out closest in length.
        var ws = text.split(' '), best = null;
        if (lines.length === 2) for (var i = 1; i < ws.length; i++) { var p = [ws.slice(0, i).join(' '), ws.slice(i).join(' ')], m = Math.max(c.measureText(p[0]).width, c.measureText(p[1]).width); if (! best || m < best.m) best = { m: m, p: p }; }
        return { size: size, lines: best ? best.p : lines };
      }
    }
    c.font = font.replace('$', min + 'px'); while (text.length > 4 && c.measureText(text + '…').width > width) text = text.slice(0, -1);
    return { size: min, lines: [text + '…'] };
  }
  function draw() {
    var raw = $('#ds-link').value, link = url(raw), name = $('#ds-name').value.trim() || L.name, say = $('#ds-say');
    var k = LOOK[$('[name=look]:checked').value], head = L.heads[+$('[name=head]:checked').value], code = null;
    if (link) { try { code = window.bkQR(link, link.length > 180 ? 'L' : 'M'); } catch (_) {} }
    good = !! code;
    var host = link ? link.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '') : '';
    say.textContent = good ? L.ok + host : raw.trim() ? L.bad : L.none; say.toggleAttribute('data-bad', ! good && !! raw.trim());
    document.querySelectorAll('.ds-go button').forEach(function (b) { b.disabled = ! good; });

    c.fillStyle = k[0]; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = k[2]; var n = fit(name, '600 $ "Plus Jakarta Sans"', 66, 34, 1240, 1); c.fillText(n.lines[0], W / 2, 190);
    c.fillStyle = k[1]; var h = fit(head, '400 $ Fraunces', 190, 90, 1300, 2), y = 190 + 60 + h.size;
    if (h.lines.length === 1) y += 80;
    h.lines.forEach(function (t, i) { c.fillText(t, W / 2, y + i * h.size * 1.05); });

    var box = 1020, bx = (W - box) / 2, by = 745; c.fillStyle = '#fff'; c.beginPath(); if (c.roundRect) c.roundRect(bx, by, box, box, 64); else c.rect(bx, by, box, box); c.fill();
    var q = code || window.bkQR('https://bkrdy.com/free/door-sign/', 'M'), cell = Math.floor((box - 150) / q.n), off = (box - cell * q.n) / 2;
    c.fillStyle = good ? '#16202F' : '#D5D3CE';
    for (var r = 0; r < q.n; r++) for (var x = 0; x < q.n; x++) if (q.d[r * q.n + x]) c.fillRect(bx + off + x * cell, by + off + r * cell, cell, cell);

    c.fillStyle = k[1]; var s = fit(L.steps, '600 $ "Plus Jakarta Sans"', 62, 34, 1300, 1); c.fillText(s.lines[0], W / 2, 1895);
    c.fillStyle = k[2]; var l = fit(good ? host : L.link, '600 $ "Plus Jakarta Sans"', 50, 32, 1240, 1); c.fillText(l.lines[0], W / 2, 1985);
  }
  ['input', 'change'].forEach(function (e) { $('.ds-form').addEventListener(e, draw); });
  $('#ds-save').addEventListener('click', function () {
    cv.toBlob(function (b) {
      var f = L.file + '.png', file = window.File ? new File([b], f, { type: 'image/png' }) : null;
      // On a phone the share sheet is the only way into Photos, and the Instagram browser blocks plain downloads.
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) { navigator.share({ files: [file] }).catch(function () {}); return; }
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    }, 'image/png');
  });
  $('#ds-print').addEventListener('click', function () { window.print(); });
  draw();
  if (document.fonts) Promise.all([document.fonts.load('400 100px Fraunces'), document.fonts.load('600 60px "Plus Jakarta Sans"')]).then(draw, draw);
})();
