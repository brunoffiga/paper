/* Safety net: if the reader never starts (no module support, blocked or failed scripts),
   expose the direct link to the PDF. The reader hides it again if it starts late. */
(function () {
  var root = document.documentElement;
  function fail() {
    if (root.dataset.state === 'ready') return;
    var f = document.getElementById('fallback');
    if (f) f.hidden = false;
  }
  if (!('noModule' in HTMLScriptElement.prototype)) { fail(); return; }
  setTimeout(function () { if (!root.dataset.state) fail(); }, 15000);
})();
