// Small extras; the page works without them.
(function () {
  'use strict';
  // "Cite" in the bar opens the citation panel.
  var cite = document.getElementById('cite');
  function openCite() { if (cite && location.hash === '#cite') cite.open = true; }
  window.addEventListener('hashchange', openCite);
  openCite();

  // Copy buttons next to each citation format.
  if (navigator.clipboard && window.isSecureContext) {
    document.querySelectorAll('.copy').forEach(function (b) {
      b.hidden = false;
      b.addEventListener('click', function () {
        var t = document.getElementById(b.dataset.for);
        navigator.clipboard.writeText(t.innerText.trim()).then(function () {
          var l = b.textContent; b.textContent = 'Copied';
          setTimeout(function () { b.textContent = l; }, 1500);
        });
      });
    });
  }

  // On wide screens, mark the section being read in the contents.
  if (!('IntersectionObserver' in window)) return;
  var links = {}, cur = null;
  document.querySelectorAll('.toc a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a; });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var a = links[e.target.id];
      if (!a || a === cur) return;
      if (cur) cur.removeAttribute('aria-current');
      a.setAttribute('aria-current', 'true'); cur = a;
    });
  }, { rootMargin: '-20% 0px -70% 0px' });
  Object.keys(links).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
})();
