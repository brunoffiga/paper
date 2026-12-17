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

  /* ---------- panels: contents and citation (without JavaScript the buttons jump to those sections) ---------- */
  var canDialog = typeof HTMLDialogElement === 'function' && 'showModal' in HTMLDialogElement.prototype;
  var copyOk = !!(navigator.clipboard && window.isSecureContext);
  function cloneInto(dlg, source) {
    var body = dlg.querySelector('.dlg-b'), copy = source.cloneNode(true);
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
    body.appendChild(copy);
  }
  /* hold the panel's top (title bar) and pull it down: past a short distance, or with a quick flick, it closes */
  function resetDrag(dlg) {
    dlg.classList.remove('dragging', 'settling', 'leaving');
    dlg.style.transform = ''; dlg.style.removeProperty('--pull');
  }
  function dragToClose(dlg) {
    var head = dlg.querySelector('.dlg-h');
    if (!head || !window.PointerEvent) return;
    var id = null, y0 = 0, dy = 0, lastY = 0, lastT = 0, v = 0, moving = false;
    head.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || e.target.closest('button') || dlg.classList.contains('leaving')) return;
      id = e.pointerId; y0 = lastY = e.clientY; lastT = e.timeStamp; dy = 0; v = 0; moving = false;
      try { head.setPointerCapture(id); } catch (err) {}
    });
    head.addEventListener('pointermove', function (e) {
      if (e.pointerId !== id) return;
      var d = e.clientY - y0;
      if (!moving) {
        if (Math.abs(d) < 6) return; // a tap stays a tap
        moving = true; dlg.classList.remove('settling'); dlg.classList.add('dragging');
      }
      var dt = e.timeStamp - lastT;
      if (dt > 0) v = 0.7 * ((e.clientY - lastY) / dt) + 0.3 * v;
      lastY = e.clientY; lastT = e.timeStamp;
      dy = d > 0 ? d : d / 6; // upwards it barely gives
      dlg.style.transform = 'translate3d(0,' + dy + 'px,0)';
      dlg.style.setProperty('--pull', Math.max(0, Math.min(1, 1 - dy / dlg.offsetHeight)).toFixed(3));
    });
    function end(e) {
      if (e.pointerId !== id) return;
      id = null;
      if (!moving) return;
      moving = false;
      dlg.classList.remove('dragging');
      var shut = e.type === 'pointerup' && dy > 0 && (dy > Math.min(120, dlg.offsetHeight * 0.3) || (v > 0.45 && dy > 24));
      if (shut && reduceMotion.matches) { dlg.close(); return; }
      if (shut) {
        dlg.classList.add('leaving');
        dlg.style.transform = 'translate3d(0,' + (innerHeight - dlg.getBoundingClientRect().top + 8) + 'px,0)';
        dlg.style.setProperty('--pull', '0');
        var done = false, finish = function () { if (!done) { done = true; dlg.close(); } };
        dlg.addEventListener('transitionend', finish, { once: true });
        setTimeout(finish, 320);
      } else {
        dlg.classList.add('settling');
        dlg.style.transform = ''; dlg.style.removeProperty('--pull');
        setTimeout(function () { dlg.classList.remove('settling'); }, 300);
      }
    }
    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);
  }

  function panel(btnId, dlgId, source) {
    var btn = $(btnId), dlg = $(dlgId);
    if (!canDialog || !btn || !dlg) return null;
    if (source) cloneInto(dlg, source); // contents: copied from the page; citation: already in the panel
    btn.hidden = false;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      dlg.showModal();
      dlg.querySelector('h2').focus(); // start at the panel's title: announced, and no focus ring on a button
      root.classList.add('dlg-open');
      var cur = dlg.querySelector('a[aria-current]');
      if (cur) cur.scrollIntoView({ block: 'center' }); // the section being read, in view
    });
    dlg.addEventListener('close', function () { root.classList.remove('dlg-open'); resetDrag(dlg); });
    dragToClose(dlg);
    // a click on the dimmed page around the panel closes it
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });
    dlg.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { dlg.close(); }); });
    return dlg;
  }
  var tocList = document.querySelector('#contents ol');
  var dToc = panel('b-toc', 'dlg-toc', tocList);
  var dCite = panel('b-cite', 'dlg-cite', null);
  if (dToc) dToc.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var target = document.getElementById(a.getAttribute('href').slice(1));
    quiet(1500);
    dToc.close();
    // after the jump, keyboard focus continues from the section itself
    if (target) setTimeout(function () { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }, 0);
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
