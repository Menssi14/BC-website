/* Broch Custom QR — exact payloads, approved artwork, locally verified renders. */
(function (root) {
  'use strict';
  const ASSET = '/assets/qr/', VENDOR = '/assets/vendor/';
  const CREAM = '#FFF8F0', BROWN = '#4C4037';
  const cache = new Map(), requests = new WeakMap();
  let dependencies, artwork, svgSequence = 0;
  const canvas = size => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const image = src => new Promise((resolve, reject) => {
    const im = new Image(); im.onload = () => resolve(im); im.onerror = () => reject(new Error('QR artwork unavailable')); im.src = src;
  });
  function script(src, present) {
    if (present()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const el = document.createElement('script'); el.src = src;
      el.onload = () => present() ? resolve() : reject(new Error('QR library unavailable'));
      el.onerror = () => reject(new Error('QR library unavailable'));
      document.head.appendChild(el);
    });
  }
  function ready() {
    if (!dependencies) dependencies = Promise.all([
      script(VENDOR + 'qrcode.js', () => typeof root.qrcode === 'function'),
      script(VENDOR + 'jsQR.js', () => typeof root.jsQR === 'function')
    ]).catch(e => { dependencies = null; throw e; });
    return dependencies;
  }
  async function asset(name, type) {
    const response = await fetch(name.startsWith('/') ? name : ASSET + name);
    if (!response.ok) throw new Error('QR artwork unavailable');
    const bytes = new Uint8Array(await response.arrayBuffer());
    let str = '';
    for (let i = 0; i < bytes.length; i += 8192) str += String.fromCharCode(...bytes.subarray(i, i + 8192));
    const uri = 'data:' + type + ';base64,' + btoa(str);
    return { uri, image: await image(uri) };
  }
  function art() {
    if (!artwork) artwork = Promise.all([
      asset('broch-qr-texture.png', 'image/png'), asset('/assets/brand/logo-light.svg', 'image/svg+xml')
    ]).then(([texture, logo]) => ({ texture, logo })).catch(e => { artwork = null; throw e; });
    return artwork;
  }
  function matrix(data, level = 'H') {
    // The existing encoder includes its UTF-8 byte adapter. Never normalize the payload.
    if (root.qrcode.stringToBytesFuncs && root.qrcode.stringToBytesFuncs['UTF-8']) root.qrcode.stringToBytes = root.qrcode.stringToBytesFuncs['UTF-8'];
    const q = root.qrcode(0, level); q.addData(data); q.make();
    return q;
  }
  function reserved(n) {
    const grid = Array.from({ length: n }, () => Array(n).fill(false));
    function mark(x, y, w, h) {
      for (let r = Math.max(0, y); r < Math.min(n, y + h); r++)
        for (let c = Math.max(0, x); c < Math.min(n, x + w); c++) grid[r][c] = true;
    }
    mark(0, 0, 9, 9); mark(n - 8, 0, 8, 9); mark(0, n - 8, 9, 8);
    mark(6, 0, 1, n); mark(0, 6, n, 1); mark(8, n - 8, 1, 1);
    const version = (n - 17) / 4;
    if (version >= 7) { mark(n - 11, 0, 3, 6); mark(0, n - 11, 6, 3); }
    if (version > 1) {
      const count = Math.floor(version / 7) + 2;
      const step = version === 32 ? 26 : Math.floor((version * 4 + count * 2 + 1) / (count * 2 - 2)) * 2;
      const positions = [6];
      for (let p = n - 7; positions.length < count; p -= step) positions.splice(1, 0, p);
      for (const y of positions) for (const x of positions) {
        if ((x === 6 && (y === 6 || y === n - 7)) || (y === 6 && x === n - 7)) continue;
        mark(x - 2, y - 2, 5, 5);
      }
    }
    return grid;
  }
  function logoArea(n, protectedGrid, fraction) {
    if (!fraction) return null;
    const w = n * fraction, h = w / 2.31507, pad = .55;
    const box = { x: (n - w) / 2 - pad, y: (n - h) / 2 - pad, w: w + pad * 2, h: h + pad * 2, pad };
    for (let r = Math.floor(box.y); r < Math.ceil(box.y + box.h); r++)
      for (let c = Math.floor(box.x); c < Math.ceil(box.x + box.w); c++) if (protectedGrid[r][c]) return null;
    return box;
  }
  function plan(q, spec) {
    const n = q.getModuleCount(), quiet = Math.max(4, Math.ceil(n / 8));
    const cell = 1000 / (n + 2 * quiet), off = quiet * cell, protectedGrid = reserved(n);
    const logo = spec.logo ? logoArea(n, protectedGrid, spec.logo) : null;
    const shapes = [], fg = spec.standard ? BROWN : CREAM, bg = spec.standard ? CREAM : BROWN;
    const rect = (x, y, w, h, radius, fill) => shapes.push({ type: 'rect', x, y, w, h, radius, fill });
    function finder(x, y) {
      rect(off + x * cell, off + y * cell, 7 * cell, 7 * cell, spec.square ? 0 : 1.7 * cell, fg);
      rect(off + (x + 1) * cell, off + (y + 1) * cell, 5 * cell, 5 * cell, spec.square ? 0 : .85 * cell, bg);
      rect(off + (x + 2) * cell, off + (y + 2) * cell, 3 * cell, 3 * cell, spec.square ? 0 : .24 * cell, fg);
    }
    const inFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!q.isDark(r, c) || inFinder(r, c)) continue;
      // Only whole data cells may be omitted under the centered wordmark.
      if (logo && c + 1 > logo.x && c < logo.x + logo.w && r + 1 > logo.y && r < logo.y + logo.h) continue;
      if (protectedGrid[r][c] || spec.square) rect(off + c * cell, off + r * cell, cell, cell, 0, fg);
      else shapes.push({ type: 'circle', x: off + (c + .5) * cell, y: off + (r + .5) * cell, radius: cell * spec.dot / 2, fill: fg });
    }
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
    // The clear logo region is grid aligned. Reserved modules are never altered.
    const mark = logo && { x: off + (logo.x + logo.pad) * cell, y: off + (logo.y + logo.pad) * cell, w: (logo.w - logo.pad * 2) * cell, h: (logo.h - logo.pad * 2) * cell };
    return { n, quiet, cell, off, bg, shapes, mark, textured: spec.texture, variant: spec.name, standard: !!spec.standard };
  }
  function rounded(ctx, s) {
    const { x, y, w, h } = s, r = s.radius;
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); ctx.fill();
  }
  function paint(p, assets, size, transparent = false) {
    const c = canvas(size), ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.scale(size / 1000, size / 1000);
    ctx.beginPath(); ctx.roundRect(0, 0, 1000, 1000, 44); ctx.clip();
    if (!transparent) {
      ctx.fillStyle = p.bg; ctx.fillRect(0, 0, 1000, 1000);
      if (p.textured && assets) ctx.drawImage(assets.texture.image, 0, 0, 1000, 1000);
    }
    for (const s of (transparent ? p.shapes.slice(0,-9) : p.shapes)) {
      ctx.fillStyle = s.fill;
      if (s.type === 'circle') { ctx.beginPath(); ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2); ctx.fill(); }
      else if (s.radius) rounded(ctx, s);
      else ctx.fillRect(s.x, s.y, s.w, s.h);
    }
    if(transparent) {
      for(let i=p.shapes.length-9;i<p.shapes.length;i+=3) {
        const outer=p.shapes[i],hole=p.shapes[i+1],center=p.shapes[i+2];
        ctx.fillStyle=outer.fill;ctx.beginPath();
        ctx.roundRect(outer.x,outer.y,outer.w,outer.h,outer.radius);
        ctx.roundRect(hole.x,hole.y,hole.w,hole.h,hole.radius);ctx.fill('evenodd');
        ctx.beginPath();ctx.roundRect(center.x,center.y,center.w,center.h,center.radius);ctx.fill();
      }
    }
    if (p.mark && assets) ctx.drawImage(assets.logo.image, p.mark.x, p.mark.y, p.mark.w, p.mark.h);
    return c;
  }
  function decode(c) {
    const pixels = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
    const found = root.jsQR(pixels.data, c.width, c.height, { inversionAttempts: 'attemptBoth' });
    return found ? found.data : null;
  }
  function verified(c, data, displaySize) {
    // Validate the composited export and actual small display, including downsampling.
    for (const size of [...new Set([c.width, displaySize, 280, 320, 480, 800])]) {
      let sample = c;
      if (size !== c.width) { sample = canvas(size); sample.getContext('2d').drawImage(c, 0, 0, size, size); }
      if (decode(sample) !== data) return false;
    }
    return true;
  }
  function svg(p, assets, size) {
    let body = `<rect width="1000" height="1000" fill="${p.bg}"/>`;
    if (p.textured && assets) body += `<image width="1000" height="1000" href="${assets.texture.uri}" preserveAspectRatio="none"/>`;
    for (const s of p.shapes) body += s.type === 'circle'
      ? `<circle cx="${s.x}" cy="${s.y}" r="${s.radius}" fill="${s.fill}"/>`
      : `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.radius}" fill="${s.fill}"/>`;
    if (p.mark && assets) body += `<image x="${p.mark.x}" y="${p.mark.y}" width="${p.mark.w}" height="${p.mark.h}" href="${assets.logo.uri}"/>`;
    const clip = 'broch-qr-corner-' + (++svgSequence);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1000 1000"><defs><clipPath id="${clip}"><rect width="1000" height="1000" rx="44"/></clipPath></defs><g clip-path="url(#${clip})">${body}</g></svg>`;
  }
  async function generate(input) {
    if (!input || typeof input.data !== 'string' || !input.data.length) throw new Error('A QR destination is required');
    const size = input.size || 2000, displaySize = input.displaySize || 224;
    if (!Number.isInteger(size) || size < 224 || size > 4096 || !Number.isInteger(displaySize) || displaySize < 160 || displaySize > 4096) throw new Error('Invalid QR dimensions');
    await ready();
    let q;
    try { q = matrix(input.data); } catch (_) { q = null; }
    let assets = null;
    if (input.variant !== 'standard') { try { assets = await art(); } catch (_) { /* Validated plain fallback remains available. */ } }
    const specs = [];
    if (input.variant !== 'standard' && assets) {
      if (input.includeLogo !== false) specs.push({ name: 'brand-large-logo', texture: true, logo: .30, dot: .92 }, { name: 'brand-medium-logo', texture: true, logo: .27, dot: .92 }, { name: 'brand', texture: true, logo: .24, dot: .88 }, { name: 'brand-small-logo', texture: true, logo: .17, dot: .88 });
      specs.push({ name: 'brand-no-logo', texture: true, logo: 0, dot: .88 }, { name: 'brand-solid', texture: false, logo: 0, dot: 1, square: true }, { name: 'brand-compact', texture: true, logo: 0, dot: .88, compact: true });
    }
    specs.push({ name: 'standard', standard: true, logo: 0, dot: 1, square: true }, { name: 'standard-compact', standard: true, logo: 0, dot: 1, square: true, compact: true });
    for (const spec of specs) {
      let encoded = q;
      if (spec.compact) { try { encoded = matrix(input.data, 'M'); } catch (_) { continue; } }
      if (!encoded) continue;
      const p = plan(encoded, spec);
      if (spec.logo && !p.mark) continue;
      const c = paint(p, assets, size);
      if (!verified(c, input.data, displaySize)) continue;
      const exportedSVG=svg(p,assets,size);
      const svgImage=await image('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(exportedSVG));
      const svgCheck=canvas(size);svgCheck.getContext('2d').drawImage(svgImage,0,0,size,size);
      if (verified(svgCheck, input.data, displaySize)) return {
        canvas: c, data: input.data, variant: spec.name, logo: !!p.mark, verified: true,
        grid: p.n, quietZone: p.quiet, displaySize, svg: exportedSVG
      };
    }
    throw new Error('This QR could not be verified. Use the link instead.');
  }
  function result(input) {
    const key = JSON.stringify([input.data, input.size || 2000, input.displaySize || 224, input.variant || 'brand', input.includeLogo !== false]);
    if (cache.has(key)) { const found = cache.get(key); cache.delete(key); cache.set(key, found); return found; }
    const pending = generate(input).catch(e => { cache.delete(key); throw e; });
    cache.set(key, pending);
    if (cache.size > 4) cache.delete(cache.keys().next().value);
    return pending;
  }
  async function render(target, input) {
    const token = {}; requests.set(target, token); target.hidden = true;
    delete target.dataset.url; delete target.dataset.qrVariant; delete target.dataset.qrVerified; target.setAttribute('aria-busy', 'true');
    try {
      const qr = await result(input);
      if (requests.get(target) !== token) return { ...qr, stale: true };
      target.width = target.height = qr.canvas.width;
      target.getContext('2d').drawImage(qr.canvas, 0, 0);
      target.dataset.url = qr.data; target.dataset.qrVariant = qr.variant; target.dataset.qrVerified = 'true'; target.hidden = false;
      return qr;
    } finally { if (requests.get(target) === token) target.setAttribute('aria-busy', 'false'); }
  }
  async function download(input) {
    const qr = await result(input);
    if (input.format === 'svg') {
      const svgImage = await image('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qr.svg));
      const check = canvas(qr.canvas.width); check.getContext('2d').drawImage(svgImage, 0, 0, check.width, check.height);
      if (!verified(check, input.data, qr.displaySize)) throw new Error('QR export could not be verified');
    }
    const blob = input.format === 'svg' ? new Blob([qr.svg], { type: 'image/svg+xml' }) : await new Promise(resolve => qr.canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('QR download unavailable');
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = input.filename || 'broch-custom-qr.' + (input.format === 'svg' ? 'svg' : 'png');
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    return qr;
  }
  function clear(target) {
    requests.set(target, {}); target.hidden = true; delete target.dataset.url;
    delete target.dataset.qrVariant; delete target.dataset.qrVerified;
    target.setAttribute('aria-busy', 'false');
  }
  async function composite(target, input) {
    await ready();
    const {data, x, y, size} = input;
    if(typeof data !== 'string' || !data || ![x,y,size].every(Number.isInteger) || size < 224 || x < 0 || y < 0 || x + size > target.width || y + size > target.height) throw new Error('Invalid QR placement');
    const background = canvas(size);background.getContext('2d').drawImage(target,x,y,size,size,0,0,size,size);
    // Try only transparent, logo-free layers. The card's actual background is part of validation.
    for(const compact of [false,true]) for(const dot of [.88,1]) {
      const q=matrix(data,compact?'M':'H');
      const p=plan(q,{name:'embedded',texture:false,logo:0,dot,square:dot===1});
      const layer=paint(p,null,size,true),check=canvas(size),c=check.getContext('2d');
      c.drawImage(background,0,0);c.drawImage(layer,0,0);
      if(verified(check,data,224)) {
        target.getContext('2d').drawImage(layer,x,y);
        return {data,verified:true,logo:false,variant:'embedded',grid:p.n};
      }
    }
    throw new Error('QR could not be verified on this background');
  }
  root.BrochQR = Object.freeze({ render, clear, composite, generate: result, download, decode, version: '1.2.0' });
}(typeof window === 'undefined' ? globalThis : window));
