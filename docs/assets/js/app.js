/*
 * Contradado: single-publication reader.
 * PDF.js (self-hosted, legacy build) with a small custom interface:
 * a floating header that settles into an island on scroll, and a bottom island for pages and zoom.
 */
import * as pdfjs from '../vendor/pdfjs/pdf.min.js';
import { EventBus, PDFLinkService, PDFFindController, PDFViewer } from '../vendor/pdfjs/pdf_viewer.js';

const root = document.documentElement;
root.dataset.state = 'loading';

const $ = (id) => document.getElementById(id);
const reader = $('reader'), container = $('viewerContainer'), viewerEl = $('viewer');
const topBar = $('top'), island = $('island'), dock = document.querySelector('.dock');
const PDF_URL = new URL(reader.dataset.pdf, document.baseURI).href;
const LIB = new URL('../vendor/pdfjs/', import.meta.url).href;
const MIN = 0.25, MAX = 5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const coarse = matchMedia('(pointer: coarse)').matches;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobileOS = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// In-page search is off on iPhone and iPad, where the iOS keyboard and viewport made it unreliable.
// -webkit-touch-callout exists only in iOS WebKit, so the test matches every iOS browser and nothing else
// (Safari on the Mac keeps search). site.css hides the button with the same test, so it never flashes.
const SEARCH_ON_IOS = false;
const iOS = CSS.supports('-webkit-touch-callout', 'none');
const searchOn = !iOS || SEARCH_ON_IOS;
if (iOS && searchOn) root.classList.add('ios-search');

pdfjs.GlobalWorkerOptions.workerSrc = LIB + 'pdf.worker.min.js';

const eventBus = new EventBus();
const linkService = new PDFLinkService({ eventBus, externalLinkTarget: 2 /* new tab */, externalLinkRel: 'noopener noreferrer' });
const findController = searchOn ? new PDFFindController({ linkService, eventBus }) : null;
const pdfViewer = new PDFViewer({
  container, viewer: viewerEl, eventBus, linkService, findController,
  textLayerMode: 1,
  annotationMode: pdfjs.AnnotationMode.ENABLE,
  annotationEditorMode: pdfjs.AnnotationEditorType.DISABLE,
  // Mobile browsers (iOS in particular) fail on very large canvases; PDF.js then
  // renders the visible area in a sharp detail layer instead.
  maxCanvasPixels: mobileOS ? 5242880 : 2 ** 25,
});
linkService.setViewer(pdfViewer);

let mode = 'auto', fitting = false, ready = false, numPages = 0, quietUntil = 0;
let pinch = null, pinchRaf = 0, lastPinch = 0, touch = null, lastTap = null, tapTimer = 0;
let drag = null, userUntil = 0; // a one-finger drag on the document, and the momentum that follows it
let zoomRaf = 0, zoomTarget = 0;
// Scrolling that the reader causes itself (page jumps, links, search, zoom) never hides the islands:
// on touch screens only the reader's own finger does (see onScroll). quiet() also covers zoom adjustments.
const quiet = (ms = 500) => { quietUntil = Math.max(quietUntil, performance.now() + ms); };
const setChrome = (on) => root.classList.toggle('chrome-away', !on);
const syncScrollbar = () => root.style.setProperty('--sbw', (container.offsetWidth - container.clientWidth) + 'px');

/* ---------- geometry ---------- */
const padTop = () => parseFloat(getComputedStyle(viewerEl).paddingTop) || 0;
// auto: comfortable reading size (= full width on phones); width: page fills the width; page: whole page visible.
function scales() {
  const pv = pdfViewer.getPageView(0);
  if (!pv || !pv.viewport) return null;
  const w1 = pv.viewport.width / pv.scale, h1 = pv.viewport.height / pv.scale;
  const W = container.clientWidth, H = container.clientHeight;
  const g = W < 600 ? 10 : 28;
  const width = (W - 2 * g) / w1;
  const comfy = clamp((H - topBar.offsetHeight) * 0.95 * (w1 / h1), 820, 1100) / w1;
  return { width, auto: Math.min(width, comfy), page: Math.min(width, (H - padTop() - 76) / h1) };
}

/* ---------- zoom engine ---------- */
eventBus.on('scalechanging', () => { if (!fitting) mode = null; syncZoom(); });
// The zoom buttons show their limits: on touch screens the reading size is the smallest step.
function syncZoom() {
  const s = scales(), cur = pdfViewer.currentScale;
  $('b-zi').disabled = cur >= MAX - 0.001;
  $('b-zo').disabled = cur <= MIN + 0.001 || (coarse && !!s && cur <= s.auto + 0.005);
}
function setScaleAt(s, pt, delay) {
  const cur = pdfViewer.currentScale;
  s = clamp(s, MIN, MAX);
  if (Math.abs(s - cur) < 0.001) return;
  quiet(450);
  const r = container.getBoundingClientRect();
  const [x, y] = pt || [r.left + r.width / 2, r.top + r.height / 2];
  pdfViewer.updateScale({ drawingDelay: delay, scaleFactor: s / cur, origin: [x - r.left + container.offsetLeft, y - r.top + container.offsetTop] });
}
// Short eased zoom; the page is re-rendered sharply once it settles.
function animateTo(target, pt, done) {
  cancelAnimationFrame(zoomRaf); zoomRaf = 0;
  target = clamp(target, MIN, MAX);
  const from = pdfViewer.currentScale;
  if (reduceMotion.matches || Math.abs(target - from) < 0.002) { setScaleAt(target, pt, 0); if (done) done(); return; }
  zoomTarget = target;
  const t0 = performance.now(), D = 220;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / D), e = 1 - (1 - k) ** 3;
    setScaleAt(from * (target / from) ** e, pt, k < 1 ? 400 : 0);
    if (k < 1) zoomRaf = requestAnimationFrame(step);
    else { zoomRaf = 0; if (done) done(); }
  };
  zoomRaf = requestAnimationFrame(step);
}
function fit(next = mode, animate = false) {
  const s = scales();
  if (!s || !next) return;
  const settle = () => {
    const target = clamp(s[next], MIN, MAX);
    if (Math.abs(target - pdfViewer.currentScale) > 0.001) quiet();
    fitting = true;
    try { pdfViewer.currentScale = target; } finally { fitting = false; }
    mode = next;
  };
  if (animate) animateTo(s[next], null, settle);
  else { cancelAnimationFrame(zoomRaf); zoomRaf = 0; settle(); }
}
// Zoom buttons and keys step by 25 % and stop at the reading size on the way through it.
function zoomStep(dir) {
  const s = scales();
  if (!s) return;
  const cur = zoomRaf ? zoomTarget : pdfViewer.currentScale;
  if (coarse && dir < 0 && cur <= s.auto + 0.005) return; // on touch screens the reading size is the floor
  const next = dir > 0 ? cur * 1.25 : cur / 1.25;
  const through = dir > 0 ? cur < s.auto - 0.005 && next > s.auto + 0.005 : cur > s.auto + 0.005 && next < s.auto - 0.005;
  // land exactly on the reading size when passing through it or ending close to it
  if (through || Math.abs(next - s.auto) / s.auto < 0.12) fit('auto', true); else animateTo(next);
}
let refitRaf = 0, lastW = 0, lastH = 0;
new ResizeObserver(() => {
  const W = container.clientWidth, H = container.clientHeight;
  const wChanged = Math.abs(W - lastW) > 1, hChanged = Math.abs(H - lastH) > 1;
  lastW = W; lastH = H;
  setIslandWidth(); syncScrollbar();
  // Phones and tablets change height all the time (browser bars, keyboard): there the reading size
  // depends on width only, so height-only changes leave the document alone.
  if (!ready || !mode || (!wChanged && (coarse || !hChanged))) return;
  cancelAnimationFrame(refitRaf); refitRaf = requestAnimationFrame(() => fit(mode));
}).observe(container);

/* ---------- pages ---------- */
const pgin = $('pgin'), bPrev = $('b-prev'), bNext = $('b-next');
function syncPage(n) {
  pgin.value = n;
  bPrev.disabled = n <= 1;
  bNext.disabled = n >= numPages;
}
eventBus.on('pagechanging', (e) => syncPage(e.pageNumber));
// Pages and link targets land where the first page starts, below the header.
const clearHeader = () => { container.scrollTop = Math.max(0, container.scrollTop - padTop()); };
function goto(n) {
  if (!(n >= 1 && n <= numPages)) return;
  userUntil = 0; quiet();
  pdfViewer.currentPageNumber = n;
  clearHeader();
}
for (const m of ['goToDestination', 'goToPage']) {
  const orig = linkService[m].bind(linkService);
  linkService[m] = async (...args) => { userUntil = 0; quiet(1200); await orig(...args); clearHeader(); };
}
pgin.addEventListener('focus', () => pgin.select());
pgin.addEventListener('change', () => {
  const n = parseInt(pgin.value, 10);
  if (n) goto(clamp(n, 1, numPages));
  syncPage(pdfViewer.currentPageNumber);
  setChrome(true);
});
pgin.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { pgin.dispatchEvent(new Event('change')); pgin.blur(); if (!coarse) container.focus({ preventScroll: true }); }
});
bPrev.onclick = () => { goto(pdfViewer.currentPageNumber - 1); setChrome(true); };
bNext.onclick = () => { goto(pdfViewer.currentPageNumber + 1); setChrome(true); };
$('b-zi').onclick = () => zoomStep(1);
$('b-zo').onclick = () => zoomStep(-1);

/* ---------- search: the island widens into a search field ---------- */
const findBox = $('find'), findq = $('findq'), findout = $('findout'), bFind = $('b-find');
if (!searchOn) { findBox.remove(); bFind.remove(); }
const searching = () => root.classList.contains('searching');
function setIslandWidth() { topBar.style.setProperty('--iw', island.offsetWidth + 'px'); }
// Keyboards on phones add trailing spaces, capitals and corrections; none of that should change what is found.
findq.setAttribute('autocorrect', 'off');
const query = () => findq.value.replace(/\s+/g, ' ').trim();
function openFind() {
  if (!searching()) {
    setIslandWidth();
    findBox.inert = false;
    root.classList.add('searching');
    bFind.setAttribute('aria-expanded', 'true');
    setChrome(true);
  }
  findq.focus({ preventScroll: true }); findq.select();
}
function closeFind() {
  if (!searching()) return;
  clearTimeout(ft);
  root.classList.remove('searching');
  bFind.setAttribute('aria-expanded', 'false');
  findq.value = ''; findout.textContent = ''; lastQuery = '';
  eventBus.dispatch('findbarclose', { source: window });
  findq.blur(); findBox.inert = true;
  if (!coarse) container.focus({ preventScroll: true });
}
let lastQuery = '';
function doFind(type, back = false) {
  const q = query();
  if (!q) { lastQuery = ''; findout.textContent = ''; eventBus.dispatch('findbarclose', { source: window }); return; }
  if (type === '' && q === lastQuery) return;
  lastQuery = q;
  userUntil = 0; quiet(800);
  eventBus.dispatch('find', { source: window, type, query: q, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: back, matchDiacritics: false });
}
let ft = 0;
const findSoon = () => { clearTimeout(ft); ft = setTimeout(() => doFind(''), 200); };
for (const ev of ['input', 'compositionend', 'change']) findq.addEventListener(ev, findSoon);
findq.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault(); clearTimeout(ft);
  if (query() !== lastQuery) doFind(''); else doFind('again', e.shiftKey);
  if (coarse) findq.blur(); // the keyboard's search key shows the result instead of the keyboard
});
if (searchOn) {
  bFind.onclick = openFind;
  $('f-next').onclick = () => doFind('again', false);
  $('f-prev').onclick = () => doFind('again', true);
  $('f-close').onclick = closeFind;
}
function showCount(state, mc) {
  if (!query()) { findout.textContent = ''; return; }
  if (state === 1) { findout.textContent = 'No results'; return; }
  if (mc && mc.total) findout.textContent = mc.current + ' / ' + mc.total;
}
eventBus.on('updatefindmatchescount', (e) => showCount(0, e.matchesCount));
eventBus.on('updatefindcontrolstate', (e) => { if (e.state !== 3) showCount(e.state, e.matchesCount); });
// The current match is scrolled into view by the browser (scrollIntoView); its scroll-margin in site.css
// keeps it clear of the search field, also when an on-screen keyboard shortens the screen.

/* ---------- full screen (where the browser supports it) ---------- */
const bFull = $('b-full');
const fsOK = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
if (!fsOK) bFull.hidden = true;
async function toggleFull() {
  if (!fsOK) return;
  try {
    if (fsEl()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
  } catch { /* refused by the browser */ }
}
function syncFull() {
  const on = !!fsEl();
  if (on) root.dataset.immersive = ''; else delete root.dataset.immersive;
  bFull.setAttribute('aria-pressed', on);
  bFull.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
  $('u-full').setAttribute('href', on ? '#i-shrink' : '#i-expand');
  setIslandWidth();
}
bFull.onclick = toggleFull;
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, syncFull);

/* ---------- keyboard ---------- */
document.addEventListener('keydown', (e) => { if (e.key === 'Tab') root.classList.add('kbd'); }, true);
document.addEventListener('pointerdown', () => root.classList.remove('kbd'), true);
document.addEventListener('keydown', (e) => {
  if (!ready) return;
  const k = e.key;
  if (searchOn && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && k.toLowerCase() === 'f') { e.preventDefault(); openFind(); return; }
  // printing this page would print the reader, not the article: hand the PDF to the browser instead
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && k.toLowerCase() === 'p') { e.preventDefault(); window.open(PDF_URL, '_blank', 'noopener'); return; }
  if (k === 'Escape' && searching()) { closeFind(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
  const noHScroll = container.scrollWidth <= container.clientWidth + 1;
  switch (k) {
    case '+': case '=': zoomStep(1); break;
    case '-': case '_': zoomStep(-1); break;
    case '1': fit('auto', true); break;
    case '2': fit('width', true); break;
    case '0': fit('page', true); break;
    case 'n': goto(pdfViewer.currentPageNumber + 1); break;
    case 'p': goto(pdfViewer.currentPageNumber - 1); break;
    case 'ArrowRight': if (!noHScroll) return; goto(pdfViewer.currentPageNumber + 1); break;
    case 'ArrowLeft': if (!noHScroll) return; goto(pdfViewer.currentPageNumber - 1); break;
    case 'f': if (!fsOK) return; toggleFull(); break;
    case '/': if (!searchOn) return; openFind(); break;
    default: return;
  }
  e.preventDefault();
});

/* ---------- scroll: logo travels with the page, actions settle into the island; bottom island steps aside on phones ---------- */
// Desktop: the actions become an island as soon as the page moves.
// Phones and tablets (the reading story):
//   near the top     header as is: logo, actions, page bar;
//   reading down     both islands step aside, the page has the whole screen;
//   scrolling up, a tap on the page, or reaching the end   both islands come back;
//   page buttons, page number, links, search, zoom         islands stay where they are.
// Only the reader's finger counts: a drag on the document and the momentum that follows it.
let sRaf = 0, lastY = 0, run = 0, isScrolled = false, isPast = false;
const islandFrom = coarse ? 44 : 2;
function onScroll() {
  sRaf = 0;
  const now = performance.now();
  const y = Math.max(0, container.scrollTop), dy = y - lastY;
  lastY = y;
  topBar.style.setProperty('--sy', Math.min(y, 60).toFixed(1));
  if ((y > islandFrom) !== isScrolled) { isScrolled = y > islandFrom; root.classList.toggle('scrolled', isScrolled); }
  if ((y > 44) !== isPast) { isPast = y > 44; root.classList.toggle('past', isPast); }
  if (!coarse) return;
  if (y <= 44 || y + container.clientHeight >= container.scrollHeight - 40) { run = 0; setChrome(true); return; }
  const byFinger = (drag && drag.moved) || now < userUntil;
  if (!byFinger || pinch || now < quietUntil) { run = 0; return; }
  userUntil = now + 220; // momentum keeps arriving as scroll events; each one extends the window
  if (dy && (dy > 0) !== (run > 0)) run = 0;
  run += dy;
  if (run > 24) setChrome(false);
  else if (run < -32) setChrome(true);
}
container.addEventListener('scroll', () => { if (!sRaf) sRaf = requestAnimationFrame(onScroll); }, { passive: true });
// a trackpad or mouse wheel on a tablet counts as the reader's own scrolling
container.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) userUntil = performance.now() + 250; }, { passive: true });

/* ---------- touch & trackpad zoom ---------- */
const span = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
const mid = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2];
function endPinch() {
  cancelAnimationFrame(pinchRaf); pinchRaf = 0;
  pinch = null;
  // spring back to the reading size when pinched below it, and snap to it when close
  const s = scales();
  if (s && pdfViewer.currentScale < s.auto * 1.04) fit('auto', true);
}
// Pinch anywhere on the page zooms the document (the interface itself never scales).
document.addEventListener('touchstart', (e) => {
  if (!ready) return;
  if (e.touches.length === 2) {
    cancelAnimationFrame(zoomRaf); zoomRaf = 0;
    pinch = { d: span(e.touches), s: pdfViewer.currentScale, t: pdfViewer.currentScale, mid: mid(e.touches) };
    touch = null; drag = null; clearTimeout(tapTimer);
  } else if (e.touches.length === 1) {
    if (container.contains(e.target)) {
      touch = { t: e.timeStamp, x: e.touches[0].clientX, y: e.touches[0].clientY };
      drag = { x: touch.x, y: touch.y, moved: false };
    } else { touch = null; drag = null; userUntil = 0; } // the islands themselves: not reading
  }
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (touch && Math.hypot(e.touches[0].clientX - touch.x, e.touches[0].clientY - touch.y) > 10) touch = null;
  if (drag && !drag.moved && Math.hypot(e.touches[0].clientX - drag.x, e.touches[0].clientY - drag.y) > 8) drag.moved = true;
  if (!pinch || e.touches.length !== 2) return;
  e.preventDefault();
  lastPinch = e.timeStamp;
  const s = scales();
  pinch.t = clamp(pinch.s * span(e.touches) / pinch.d, s ? s.auto * 0.6 : MIN, MAX);
  pinch.mid = mid(e.touches);
  if (!pinchRaf) pinchRaf = requestAnimationFrame(() => { pinchRaf = 0; if (pinch) setScaleAt(pinch.t, pinch.mid, 400); });
}, { passive: false });
function onTouchEnd(e) {
  if (!e.touches.length && drag) { if (drag.moved) userUntil = performance.now() + 300; drag = null; }
  if (pinch && e.touches.length < 2) { lastPinch = e.timeStamp; endPinch(); return; }
  if (e.type === 'touchcancel' || e.touches.length || !touch || e.changedTouches.length !== 1) return;
  const p = e.changedTouches[0], tap = touch; touch = null;
  if (e.timeStamp - tap.t > 300 || e.timeStamp - lastPinch < 500 || e.target.closest('a')) return;
  if (lastTap && e.timeStamp - lastTap.t < 320 && Math.hypot(p.clientX - lastTap.x, p.clientY - lastTap.y) < 30) {
    // double tap: zoom in where tapped, or back to the reading size
    clearTimeout(tapTimer); lastTap = null;
    const s = scales();
    if (!s) return;
    if (pdfViewer.currentScale > s.auto * 1.05) fit('auto', true); else animateTo(s.auto * 2, [p.clientX, p.clientY]);
  } else {
    // single tap on the page: first closes an open keyboard; otherwise shows or hides both islands
    lastTap = { t: e.timeStamp, x: p.clientX, y: p.clientY };
    clearTimeout(tapTimer);
    const typing = document.activeElement && document.activeElement.matches('input');
    if (typing) { document.activeElement.blur(); return; }
    if (coarse) tapTimer = setTimeout(() => setChrome(root.classList.contains('chrome-away')), 330);
  }
}
document.addEventListener('touchend', onTouchEnd, { passive: true });
document.addEventListener('touchcancel', onTouchEnd, { passive: true });
// Ctrl/⌘ + wheel and trackpad pinch (Chrome, Edge, Firefox)
let wheelAcc = 1, wheelPt = null, wheelRaf = 0;
document.addEventListener('wheel', (e) => {
  if (!ready || !(e.ctrlKey || e.metaKey)) return;
  e.preventDefault();
  cancelAnimationFrame(zoomRaf); zoomRaf = 0;
  wheelAcc *= Math.abs(e.deltaY) >= 40 ? (e.deltaY < 0 ? 1.1 : 1 / 1.1) : Math.exp(-e.deltaY * 0.01);
  wheelPt = [e.clientX, e.clientY];
  if (!wheelRaf) wheelRaf = requestAnimationFrame(() => { wheelRaf = 0; setScaleAt(pdfViewer.currentScale * wheelAcc, wheelPt, 250); wheelAcc = 1; });
}, { passive: false });
// Trackpad pinch in Safari (gesture events); on iOS these also keep the browser from zooming the page.
let gesture = null, gRaf = 0, gT = 1, gPt = null;
document.addEventListener('gesturestart', (e) => { e.preventDefault(); gesture = pinch || !ready ? null : pdfViewer.currentScale; });
document.addEventListener('gesturechange', (e) => {
  e.preventDefault();
  if (pinch || gesture === null) return;
  gT = gesture * e.scale; gPt = [e.clientX, e.clientY];
  if (!gRaf) gRaf = requestAnimationFrame(() => { gRaf = 0; setScaleAt(gT, gPt, 300); });
});
document.addEventListener('gestureend', (e) => { e.preventDefault(); gesture = null; });

/* ---------- logo: back to the start without reloading ---------- */
document.querySelector('.brand').addEventListener('click', (e) => {
  if (!ready || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  container.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
});

/* ---------- load ---------- */
const bar = $('progress');
function show() {
  if (ready) return;
  ready = true;
  root.classList.add('ready'); root.dataset.state = 'ready';
  $('fallback').hidden = true;
  setIslandWidth(); syncScrollbar();
  if (!coarse) container.focus({ preventScroll: true });
  setTimeout(() => bar.remove(), 600);
}
function applyHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) return;
  quiet(1200);
  linkService.setHash(h);
  if (/(^|&)page=/.test(h)) clearHeader();
}
try {
  const task = pdfjs.getDocument({
    url: PDF_URL,
    cMapUrl: LIB + 'cmaps/', cMapPacked: true,
    standardFontDataUrl: LIB + 'standard_fonts/', wasmUrl: LIB + 'wasm/', iccUrl: LIB + 'iccs/',
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });
  task.onProgress = ({ loaded, total }) => {
    if (!total) return;
    const p = Math.min(100, Math.round(loaded / total * 100));
    bar.style.width = p + '%'; bar.setAttribute('aria-valuenow', p);
  };
  const pdf = await task.promise;
  numPages = pdf.numPages;
  $('pgtot').textContent = numPages;
  pgin.setAttribute('aria-label', 'Page number, of ' + numPages);
  eventBus.on('pagesinit', () => {
    fit('auto'); container.scrollTop = 0; syncPage(1); syncZoom(); applyHash();
  }, { once: true });
  eventBus.on('pagerendered', show, { once: true });
  setTimeout(show, 4000);
  window.addEventListener('hashchange', applyHash);
  pdfViewer.setDocument(pdf);
  linkService.setDocument(pdf, null);
} catch (err) {
  console.error('Reader failed to start:', err);
  root.dataset.state = 'error';
  $('fallback').hidden = false;
}
