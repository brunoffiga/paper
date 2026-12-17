/* Applies a light/dark choice saved on this device before the page paints (no flash). Without one, the system decides. */
try { var t = localStorage.getItem('theme'); if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t); } catch (e) {}
