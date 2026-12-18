/* Shared site QR sheet for the homepage and shop. */
(function () {
  'use strict';
  let revision = 0;
  const $ = id => document.getElementById(id);
  const es = () => document.documentElement.lang === 'es';
  const note = text => { if ($('qr-note')) $('qr-note').textContent = text; };
  function controls(disabled) { document.querySelectorAll('[data-qr-download]').forEach(b => { b.disabled = disabled; }); }
  function mode(value) {
    const button = $('dl-card');
    if (!button) return;
    button.hidden = value === 'pay'; button.dataset.mode = value;
    const label = button.querySelector('span');
    if (label) { label.dataset.en = 'Download business card'; label.dataset.es = 'Descargar tarjeta'; label.textContent = es() ? label.dataset.es : label.dataset.en; }
  }
  async function openQRFor(data, label) {
    const turn = ++revision, target = $('qr-canvas'), dialog = $('qr-dialog');
    controls(true); note(es() ? 'Preparando código QR…' : 'Preparing QR code…');
    $('qr-url').textContent = label;
    try { const u = new URL(data); if (/^https?:$/.test(u.protocol)) $('qr-url').href = data; else $('qr-url').removeAttribute('href'); }
    catch (_) { $('qr-url').removeAttribute('href'); }
    if (!dialog.open) dialog.showModal();
    try {
      const qr = await BrochQR.render(target, { data });
      if (turn !== revision || qr.stale) return;
      note(''); controls(false);
    } catch (_) { if (turn === revision) note(es() ? 'No se pudo preparar el QR. Usa el enlace o intenta de nuevo.' : 'The QR could not be prepared. Use the link or try again.'); }
  }
  function openQR() { mode('site'); return openQRFor('https://brochcustom.com/', 'brochcustom.com'); }
  function openPayQR() { mode('pay'); return openQRFor('https://brochcustom.com/pay', 'brochcustom.com/pay'); }
  async function downloadQR(format) {
    const data = $('qr-canvas').dataset.url;
    if (!data) return;
    controls(true);
    try { await BrochQR.download({ data, format, filename: 'broch-custom-' + (data === 'https://brochcustom.com/pay' ? 'payment-' : '') + 'qr.' + format }); }
    catch (_) { note(es() ? 'No se pudo descargar el QR. Intenta de nuevo.' : 'The QR could not be downloaded. Try again.'); }
    finally { controls(false); }
  }
  window.openQRFor = openQRFor; window.openQR = openQR; window.openPayQR = openPayQR;
  window.downloadBrochQR = downloadQR;
  window.downloadPayQR = () => downloadQR('png');
  window.qrDownloadClick = () => { if ($('dl-card') && $('dl-card').dataset.mode === 'pay') return downloadQR('png'); return window.downloadBusinessCard(); };
}());
