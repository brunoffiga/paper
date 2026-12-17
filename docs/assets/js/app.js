/*
 * Contradado: single-publication reader.
 * PDF.js (self-hosted, legacy build) with a small custom interface.
 */
import * as pdfjs from '../vendor/pdfjs/pdf.min.js';
import { EventBus, PDFLinkService, PDFFindController, PDFViewer } from '../vendor/pdfjs/pdf_viewer.js';

const root = document.documentElement;
root.dataset.state = 'loading';

const $ = (id) => document.getElementById(id);
const reader = $('reader'), container = $('viewerContainer'), viewerEl = $('viewer');
const PDF_URL = new URL(reader.dataset.pdf, document.baseURI).href;
const LIB = new URL('../vendor/pdfjs/', import.meta.url).href;
const MIN = 0.25, MAX = 5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const coarse = matchMedia('(pointer: coarse)').matches;
const mobileOS = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

pdfjs.GlobalWorkerOptions.workerSrc = LIB + 'pdf.worker.min.js';

const eventBus = new EventBus();
const linkService = new PDFLinkService({ eventBus, externalLinkTarget: 2 /* new tab */, externalLinkRel: 'noopener noreferrer' });
const findController = new PDFFindController({ linkService, eventBus });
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
let pinch = null, lastPinch = 0, touch = null, lastTap = null, tapTimer = 0;
const bFw = $('b-fw'), bFp = $('b-fp');

/* ---------- fit & zoom ---------- */
// auto: comfortable reading width (= full width on phones); width: page fills the width; page: whole page visible.
function scales() {
  const pv = pdfViewer.getPageView(0);
  if (!pv || !pv.viewport) return null;
  const w1 = pv.viewport.width / pv.scale, h1 = pv.viewport.height / pv.scale;
  const W = container.clientWidth, H = container.clientHeight;
  const g = W < 600 ? 10 : 28;
  const width = (W - 2 * g) / w1;
  const comfy = clamp(H * 0.95 * (w1 / h1), 820, 1100) / w1;
  return { width, auto: Math.min(width, comfy), page: Math.min(width, (H - g - 84) / h1) };
}
function fit(next = mode) {
  const s = scales();
  if (!s || !next) return;
  quietUntil = performance.now() + 400;
  fitting = true;
  try { pdfViewer.currentScale = clamp(s[next], MIN, MAX); } finally { fitting = false; }
  mode = next; syncFit(s);
}
function syncFit(s = scales()) {
  const w = mode === 'width' || (mode === 'auto' && !!s && Math.abs(s.auto - s.width) < 0.01);
  bFw.setAttribute('aria-pressed', w);
  bFp.setAttribute('aria-pressed', mode === 'page');
}
function zoomBy(f, pt, delay = 0) {
  const cur = pdfViewer.currentScale, t = clamp(cur * f, MIN, MAX);
  if (Math.abs(t - cur) < 0.005) return;
  quietUntil = performance.now() + 400;
  const r = container.getBoundingClientRect();
  const [x, y] = pt || [r.left + r.width / 2, r.top + r.height / 2];
  pdfViewer.updateScale({ drawingDelay: delay, scaleFactor: t / cur, origin: [x - r.left + container.offsetLeft, y - r.top + container.offsetTop] });
}
eventBus.on('scalechanging', () => { if (!fitting) { mode = null; syncFit(); } });
let raf = 0;
new ResizeObserver(() => {
  if (ready && mode) { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => fit(mode)); }
}).observe(container);

/* ---------- pages ---------- */
const pgin = $('pgin'), bPrev = $('b-prev'), bNext = $('b-next');
function syncPage(n) {
  pgin.value = n;
  bPrev.disabled = n <= 1;
  bNext.disabled = n >= numPages;
}
eventBus.on('pagechanging', (e) => syncPage(e.pageNumber));
function goto(n) {
  if (!(n >= 1 && n <= numPages)) return;
  pdfViewer.currentPageNumber = n;
  // leave the same breathing room above the page as at the top of the document
  container.scrollTop = Math.max(0, container.scrollTop - (container.clientWidth < 600 ? 10 : 28));
}
pgin.addEventListener('focus', () => pgin.select());
pgin.addEventListener('change', () => {
  const n = parseInt(pgin.value, 10);
  if (n) goto(clamp(n, 1, numPages));
  syncPage(pdfViewer.currentPageNumber);
});
pgin.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { pgin.dispatchEvent(new Event('change')); container.focus({ preventScroll: true }); }
});
bPrev.onclick = () => goto(pdfViewer.currentPageNumber - 1);
bNext.onclick = () => goto(pdfViewer.currentPageNumber + 1);
$('b-zi').onclick = () => zoomBy(1.2);
$('b-zo').onclick = () => zoomBy(1 / 1.2);
bFw.onclick = () => fit('width');
bFp.onclick = () => fit('page');

/* ---------- search ---------- */
const findBox = $('find'), findq = $('findq'), findout = $('findout'), bFind = $('b-find');
function openFind() { findBox.hidden = false; bFind.setAttribute('aria-expanded', 'true'); findq.focus(); findq.select(); }
function closeFind() {
  findBox.hidden = true; bFind.setAttribute('aria-expanded', 'false'); findq.value = ''; findout.textContent = '';
  eventBus.dispatch('findbarclose', { source: window });
  container.focus({ preventScroll: true });
}
function doFind(type, back = false) {
  eventBus.dispatch('find', { source: window, type, query: findq.value, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: back, matchDiacritics: false, phraseSearch: true });
}
let ft = 0;
findq.addEventListener('input', () => { clearTimeout(ft); ft = setTimeout(() => doFind(''), 180); });
findq.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(ft); doFind('again', e.shiftKey); } });
bFind.onclick = () => (findBox.hidden ? openFind() : closeFind());
$('f-next').onclick = () => doFind('again', false);
$('f-prev').onclick = () => doFind('again', true);
$('f-close').onclick = closeFind;
function showCount(state, mc) {
  if (!findq.value) { findout.textContent = ''; return; }
  if (state === 1) { findout.textContent = 'No results'; return; }
  if (mc && mc.total) findout.textContent = mc.current + ' / ' + mc.total;
}
eventBus.on('updatefindmatchescount', (e) => showCount(0, e.matchesCount));
eventBus.on('updatefindcontrolstate', (e) => { if (e.state !== 3) showCount(e.state, e.matchesCount); });

/* ---------- print, full screen ---------- */
const safari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
$('b-print').onclick = () => {
  // Print the original PDF through the browser's own PDF engine; Safari prints PDFs from its own viewer.
  if (safari) { window.open(PDF_URL, '_blank', 'noopener'); return; }
  const f = document.createElement('iframe');
  f.className = 'printframe'; f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1; f.src = PDF_URL;
  f.onload = () => {
    try { f.contentWindow.focus(); f.contentWindow.print(); } catch { window.open(PDF_URL, '_blank', 'noopener'); }
  };
  document.body.append(f);
  setTimeout(() => f.remove(), 120000);
};
const reqFS = root.requestFullscreen || root.webkitRequestFullscreen;
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
async function setImmersive(on) {
  if (on) {
    root.dataset.immersive = '';
    if (reqFS) { try { await reqFS.call(root); } catch { /* expanded mode only (e.g. iPhone) */ } }
  } else {
    delete root.dataset.immersive;
    if (fsEl()) { try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch { /* ignore */ } }
  }
  $('b-full').setAttribute('aria-pressed', on);
  $('b-full').setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen');
  $('u-full').setAttribute('href', on ? '#i-shrink' : '#i-expand');
}
const toggleFull = () => setImmersive(!('immersive' in root.dataset));
$('b-full').onclick = toggleFull;
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
  document.addEventListener(ev, () => { if (!fsEl() && 'immersive' in root.dataset) setImmersive(false); });
}

/* ---------- keyboard ---------- */
document.addEventListener('keydown', (e) => { if (e.key === 'Tab') root.classList.add('kbd'); }, true);
document.addEventListener('pointerdown', () => root.classList.remove('kbd'), true);
document.addEventListener('keydown', (e) => {
  if (!ready) return;
  const k = e.key;
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && k.toLowerCase() === 'f') { e.preventDefault(); openFind(); return; }
  if (k === 'Escape') {
    if (!findBox.hidden) closeFind();
    else if ('immersive' in root.dataset && !fsEl()) setImmersive(false);
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
  const noHScroll = container.scrollWidth <= container.clientWidth + 1;
  switch (k) {
    case '+': case '=': zoomBy(1.2); break;
    case '-': case '_': zoomBy(1 / 1.2); break;
    case '1': fit('auto'); break;
    case '2': fit('width'); break;
    case '0': fit('page'); break;
    case 'n': goto(pdfViewer.currentPageNumber + 1); break;
    case 'p': goto(pdfViewer.currentPageNumber - 1); break;
    case 'ArrowRight': if (!noHScroll) return; goto(pdfViewer.currentPageNumber + 1); break;
    case 'ArrowLeft': if (!noHScroll) return; goto(pdfViewer.currentPageNumber - 1); break;
    case 'f': toggleFull(); break;
    case '/': openFind(); break;
    default: return;
  }
  e.preventDefault();
});

/* ---------- scrolling: header rule, mobile dock ---------- */
let scrolled = false, lastY = 0;
const setDock = (on) => root.classList.toggle('dock-away', !on);
container.addEventListener('scroll', () => {
  const y = container.scrollTop;
  if ((y > 2) !== scrolled) { scrolled = y > 2; root.classList.toggle('scrolled', scrolled); }
  if (coarse && !pinch && performance.now() > quietUntil) {
    const dy = y - lastY;
    if (y < 40 || y + container.clientHeight >= container.scrollHeight - 40 || dy < -8) setDock(true);
    else if (dy > 8) setDock(false);
  }
  lastY = y;
}, { passive: true });

/* ---------- touch: pinch, double tap, tap; trackpad: ctrl+wheel, Safari gestures ---------- */
container.addEventListener('wheel', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  e.preventDefault();
  zoomBy(Math.abs(e.deltaY) >= 40 ? (e.deltaY < 0 ? 1.1 : 1 / 1.1) : Math.exp(-e.deltaY * 0.012), [e.clientX, e.clientY], 120);
}, { passive: false });

const span = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
container.addEventListener('touchstart', (e) => {
  if (e.touches.length === 2) { pinch = { d: span(e.touches), s: pdfViewer.currentScale }; touch = null; clearTimeout(tapTimer); }
  else if (e.touches.length === 1) touch = { t: e.timeStamp, x: e.touches[0].clientX, y: e.touches[0].clientY };
}, { passive: true });
container.addEventListener('touchmove', (e) => {
  if (touch && Math.hypot(e.touches[0].clientX - touch.x, e.touches[0].clientY - touch.y) > 10) touch = null;
  if (e.touches.length !== 2 || !pinch) return;
  e.preventDefault();
  lastPinch = e.timeStamp;
  const t = clamp(pinch.s * span(e.touches) / pinch.d, MIN, MAX);
  zoomBy(t / pdfViewer.currentScale, [(e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2], 250);
}, { passive: false });
container.addEventListener('touchend', (e) => {
  if (e.touches.length < 2) pinch = null;
  if (e.touches.length || !touch || e.changedTouches.length !== 1) return;
  const p = e.changedTouches[0], tap = touch; touch = null;
  if (e.timeStamp - tap.t > 300 || e.timeStamp - lastPinch < 500 || e.target.closest('a')) return;
  if (lastTap && e.timeStamp - lastTap.t < 320 && Math.hypot(p.clientX - lastTap.x, p.clientY - lastTap.y) < 30) {
    clearTimeout(tapTimer); lastTap = null;
    if (mode) zoomBy(2, [p.clientX, p.clientY]); else fit('auto');
  } else {
    lastTap = { t: e.timeStamp, x: p.clientX, y: p.clientY };
    clearTimeout(tapTimer);
    if (coarse) tapTimer = setTimeout(() => setDock(root.classList.contains('dock-away')), 330);
  }
}, { passive: true });
let gesture = null;
container.addEventListener('gesturestart', (e) => { e.preventDefault(); gesture = pinch ? null : pdfViewer.currentScale; });
container.addEventListener('gesturechange', (e) => {
  e.preventDefault();
  if (pinch || gesture === null) return;
  zoomBy(clamp(gesture * e.scale, MIN, MAX) / pdfViewer.currentScale, [e.clientX, e.clientY], 250);
});
container.addEventListener('gestureend', (e) => { e.preventDefault(); gesture = null; });

/* ---------- load ---------- */
const bar = $('progress');
function show() {
  if (ready) return;
  ready = true;
  root.classList.add('ready'); root.dataset.state = 'ready';
  $('fallback').hidden = true;
  if (!coarse) container.focus({ preventScroll: true });
  setTimeout(() => bar.remove(), 600);
}
function applyHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h) linkService.setHash(h);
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
    fit('auto'); container.scrollTop = 0; syncPage(1); applyHash();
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
