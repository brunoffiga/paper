// Small extras; every word of the page is in the HTML and it works without them.
(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var coarse = matchMedia('(pointer: coarse)').matches;
  var reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  var live = $('live');
  var say = function (t) { if (live) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); } };

  /* ---------- light and dark: the system decides until the reader chooses ---------- */
  var sys = matchMedia('(prefers-color-scheme: dark)');
  var bTheme = $('b-theme'), uTheme = $('u-theme');
  var theme = function () { return root.getAttribute('data-theme') || (sys.matches ? 'dark' : 'light'); };
  function paintTheme() {
    var dark = theme() === 'dark';
    uTheme.setAttribute('href', dark ? '#i-sun' : '#i-moon');
    bTheme.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    bTheme.title = dark ? 'Light mode' : 'Dark mode';
    var paper = getComputedStyle(root).getPropertyValue('--paper').trim();
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.setAttribute('content', paper); });
  }
  bTheme.hidden = false;
  bTheme.addEventListener('click', function () {
    var next = theme() === 'dark' ? 'light' : 'dark';
    var isSystem = next === (sys.matches ? 'dark' : 'light');
    if (isSystem) root.removeAttribute('data-theme'); else root.setAttribute('data-theme', next);
    try { if (isSystem) localStorage.removeItem('theme'); else localStorage.setItem('theme', next); } catch (e) { /* private mode: this visit only */ }
    paintTheme();
  });
  if (sys.addEventListener) sys.addEventListener('change', paintTheme); else if (sys.addListener) sys.addListener(paintTheme);
  paintTheme();

  /* ---------- the island: glass once the page moves; on touch screens it steps aside while reading ---------- */
  // Only the reader's own finger hides it (a drag and the momentum after it); jumps to a section never do.
  var scrolled = false, away = false, lastY = window.scrollY, run = 0, drag = null, userUntil = 0, quietUntil = 0, raf = 0;
  var quiet = function (ms) { quietUntil = Math.max(quietUntil, performance.now() + (ms || 900)); };
  function setAway(on) { if (on !== away) { away = on; root.classList.toggle('chrome-away', on); } }
  function onScroll() {
    raf = 0;
    var now = performance.now(), y = Math.max(0, window.scrollY), dy = y - lastY;
    lastY = y;
    if ((y > 4) !== scrolled) { scrolled = y > 4; root.classList.toggle('scrolled', scrolled); }
    if (!coarse) return;
    if (y < 80 || y + window.innerHeight >= document.documentElement.scrollHeight - 48) { run = 0; setAway(false); return; }
    var byFinger = (drag && drag.moved) || now < userUntil;
    if (!byFinger || now < quietUntil) { run = 0; return; }
    userUntil = now + 220; // momentum keeps arriving as scroll events
    if (dy && (dy > 0) !== (run > 0)) run = 0;
    run += dy;
    if (run > 24) setAway(true); else if (run < -32) setAway(false);
  }
  window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(onScroll); }, { passive: true });
  document.addEventListener('touchstart', function (e) {
    drag = (e.touches.length === 1 && !e.target.closest('.island, dialog'))
      ? { x: e.touches[0].clientX, y: e.touches[0].clientY, moved: false } : null;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (drag && !drag.moved && Math.abs(e.touches[0].clientY - drag.y) + Math.abs(e.touches[0].clientX - drag.x) > 8) drag.moved = true;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!e.touches.length && drag) { if (drag.moved) userUntil = performance.now() + 300; drag = null; }
  }, { passive: true });
  window.addEventListener('wheel', function () { userUntil = performance.now() + 250; }, { passive: true });
  // in-page links (contents, skip link, figure references) are jumps, not reading
  document.addEventListener('click', function (e) { if (e.target.closest('a[href^="#"]')) quiet(1500); });
  onScroll();

  /* ---------- the logo takes you back to the start, without reloading ---------- */
  document.querySelector('.brand').addEventListener('click', function (e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    quiet(1500);
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  });

  /* ---------- panels: contents and citation ---------- */
  // Without JavaScript, Contents jumps to the list in the page and Cite stays hidden.
  var canDialog = typeof HTMLDialogElement === 'function' && 'showModal' in HTMLDialogElement.prototype;
  var copyOk = !!(navigator.clipboard && window.isSecureContext);
  var asSheet = matchMedia('(max-width: 599px)');
  function cloneInto(dlg, source) {
    var body = dlg.querySelector('.dlg-b'), copy = source.cloneNode(true);
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
    body.appendChild(copy);
  }

  // How a panel moves. Held by its title bar, it follows the finger (never above its place).
  // Let go, it either falls away, keeping the speed it was given and gaining more under a steady
  // pull until its top edge is below the window, or settles back on a spring that does not bounce.
  // The dimmed page clears in step with how far the panel has travelled.
  // Closed by its button, Esc or a tap outside: on phones the sheet falls away the same way;
  // on larger screens the panel fades where it is.
  var FALL = 240;      // ms for a panel at rest to fall out of view; a flick makes it shorter
  var SPRING = 0.032;  // 1/ms, critically damped: back in place in about a quarter of a second
  function panel(btnId, dlgId, source) {
    var btn = $(btnId), dlg = $(dlgId);
    if (!canDialog || !btn || !dlg) return null;
    if (source) cloneInto(dlg, source); // contents: copied from the page; citation: already in the panel
    btn.hidden = false;

    var y = 0, span = 1, frame = 0, leaving = false, after = null;
    function place(ny) {
      y = ny;
      dlg.style.transform = y ? 'translate3d(0,' + y.toFixed(2) + 'px,0)' : '';
      if (y) dlg.style.setProperty('--pull', Math.max(0, 1 - y / span).toFixed(3)); else dlg.style.removeProperty('--pull');
    }
    // the travel that takes the panel's top edge just below the window
    function measure() { span = Math.max(1, innerHeight - (dlg.getBoundingClientRect().top - y)); }
    function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; }
    function animate(step) {
      stop();
      var last = 0;
      frame = requestAnimationFrame(function tick(now) {
        var dt = last ? Math.min(34, Math.max(0, now - last)) : 16; // a dropped frame slows the motion, never jumps it
        last = now;
        if (step(dt) === false) { frame = 0; return; }
        frame = requestAnimationFrame(tick);
      });
    }
    function leave(v0, done) {
      if (leaving || !dlg.open) return;
      leaving = true; after = done || null;
      root.classList.remove('dlg-open'); // the page is free again: a jump from the contents starts right away
      if (reduceMotion.matches) { dlg.close(); return; }
      measure();
      if (asSheet.matches || y > 0) {
        var v = Math.max(0, v0 || 0), g = 2 * span / (FALL * FALL);
        animate(function (dt) {
          v += g * dt;
          place(Math.min(span, y + v * dt));
          if (y >= span) { dlg.close(); return false; }
        });
      } else {
        var t = 0;
        animate(function (dt) {
          t += dt;
          var p = Math.min(1, t / 160), e = p * p;
          dlg.style.opacity = (1 - e).toFixed(3);
          dlg.style.transform = 'translate3d(0,' + (8 * e).toFixed(2) + 'px,0)';
          dlg.style.setProperty('--pull', (1 - e).toFixed(3));
          if (p >= 1) { dlg.close(); return false; }
        });
      }
    }
    function settle(v0) {
      var x0 = Math.max(0, y), w = SPRING, c = v0 + w * x0, t = 0;
      if (x0 < 0.5 && v0 <= 0) { place(0); return; }
      animate(function (dt) {
        t += dt;
        var e = Math.exp(-w * t), x = (x0 + c * t) * e, v = (c - w * (x0 + c * t)) * e;
        if (x <= 0 || (x < 0.4 && Math.abs(v) < 0.05)) { place(0); return false; }
        place(x);
      });
    }

    var head = dlg.querySelector('.dlg-h'), pid = null, y0 = 0, base = 0, held = false, trail = [];
    function speed(now) { // px/ms over the last tenth of a second; zero if the finger had come to rest
      var n = trail.length;
      if (n < 2 || now - trail[n - 1][0] > 80) return 0;
      var i = n - 1;
      while (i > 0 && trail[n - 1][0] - trail[i - 1][0] <= 100) i--;
      var dt = trail[n - 1][0] - trail[i][0];
      return dt >= 10 ? (trail[n - 1][1] - trail[i][1]) / dt : 0;
    }
    if (head && window.PointerEvent) {
      head.addEventListener('pointerdown', function (e) {
        if (leaving || pid !== null || e.button !== 0 || e.target.closest('button')) return;
        pid = e.pointerId; y0 = e.clientY; held = false; trail = [[e.timeStamp, e.clientY]];
        try { head.setPointerCapture(pid); } catch (err) {}
      });
      head.addEventListener('pointermove', function (e) {
        if (e.pointerId !== pid) return;
        trail.push([e.timeStamp, e.clientY]);
        if (trail.length > 16) trail.shift();
        var d = e.clientY - y0;
        if (!held) {
          if (Math.abs(d) < 6) return; // a tap stays a tap
          held = true; stop();
          if (dlg.getAnimations) dlg.getAnimations().forEach(function (a) { a.finish(); }); // the opening slide, if still running
          measure(); base = y; y0 = e.clientY; d = 0; // pick it up from where it is, without a jump
        }
        place(Math.max(0, base + d));
      });
      var release = function (e) {
        if (e.pointerId !== pid) return;
        pid = null;
        if (!held) return;
        held = false;
        var v = speed(e.timeStamp);
        var reach = y + v * 250; // where it would coast to: speed counts as distance
        var limit = Math.min(160, Math.max(80, 0.25 * span));
        if (e.type === 'pointerup' && y > 8 && (reach > limit || v > 0.5)) leave(v); else settle(v); // a flick always closes
      };
      head.addEventListener('pointerup', release);
      head.addEventListener('pointercancel', release);
    }

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (dlg.open) return;
      dlg.showModal();
      dlg.querySelector('h2').focus(); // start at the panel's title: announced, and no focus ring on a button
      root.classList.add('dlg-open');
      var cur = dlg.querySelector('a[aria-current]');
      if (cur) cur.scrollIntoView({ block: 'center' }); // the section being read, in view
      dlg.classList.toggle('under', dlg.scrollTop > 1);
    });
    dlg.addEventListener('scroll', function () { dlg.classList.toggle('under', dlg.scrollTop > 1); }, { passive: true });
    dlg.addEventListener('cancel', function (e) { e.preventDefault(); leave(0); }); // Esc: the same way out
    dlg.addEventListener('click', function (e) { if (e.target === dlg) leave(0); }); // a tap on the dimmed page
    dlg.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { leave(0); }); });
    dlg.addEventListener('close', function () {
      stop(); leaving = false; held = false; pid = null; y = 0;
      dlg.style.transform = ''; dlg.style.opacity = ''; dlg.style.removeProperty('--pull');
      root.classList.remove('dlg-open');
      var f = after; after = null;
      if (f) f();
    });
    return { dlg: dlg, leave: leave };
  }
  var tocPanel = panel('b-toc', 'dlg-toc', document.querySelector('#contents ol'));
  panel('b-cite', 'dlg-cite', null);
  if (tocPanel) tocPanel.dlg.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var target = document.getElementById(a.getAttribute('href').slice(1));
    quiet(1500);
    // the link moves the page now; the panel gets out of the way meanwhile, then focus continues from the section
    tocPanel.leave(0, function () { if (target) { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); } });
  });

  /* ---------- copy buttons beside each citation format ---------- */
  if (copyOk) {
    document.querySelectorAll('.copy').forEach(function (b) { b.hidden = false; });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.copy');
      if (!b) return;
      var t = b.closest('.fmt').querySelector('.fmt-t');
      navigator.clipboard.writeText(t.innerText.trim()).then(function () {
        var label = b.textContent; b.textContent = 'Copied'; say('Citation copied');
        setTimeout(function () { b.textContent = label; }, 1500);
      });
    });
  }

  /* ---------- the contents mark the section being read ---------- */
  if (!('IntersectionObserver' in window)) return;
  var ids = [];
  document.querySelectorAll('#contents a[href^="#"]').forEach(function (a) { ids.push(a.getAttribute('href').slice(1)); });
  var current = null;
  function mark(id) {
    if (id === current) return;
    current = id;
    document.querySelectorAll('.toc a, #dlg-toc a').forEach(function (a) {
      if (a.getAttribute('href') === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) mark(e.target.id); });
  }, { rootMargin: '-20% 0px -70% 0px' });
  ids.forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
})();
