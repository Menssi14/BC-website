/* npm run test:qr — renders the real generator, exact assets, and both exports. */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {createCanvas, Image, loadImage} = require('@napi-rs/canvas');
const root = path.resolve(__dirname, '..');
function target(size = 1) {
  const c = createCanvas(size, size); c.dataset = {}; c.attrs = {};
  c.setAttribute = (k, v) => { c.attrs[k] = v; };
  return c;
}
function context() {
  const ctx = {
    console, Map, WeakMap, Uint8Array, Uint8ClampedArray, Blob, URL, setTimeout,
    Image: class extends Image {
      set src(v) {
        if (v.startsWith('data:')) {
          const comma = v.indexOf(',');
          super.src = v.slice(0, comma).includes(';base64') ? Buffer.from(v.slice(comma + 1), 'base64') : Buffer.from(decodeURIComponent(v.slice(comma + 1)));
        } else super.src = v;
      }
    },
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    fetch: async u => {
      assert.match(u, /^\/assets\/qr\/(broch-qr-texture\.png|broch-qr-wordmark\.svg)$/);
      return {ok: true, arrayBuffer: async () => {
        const b = fs.readFileSync(path.join(root, u)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
      }};
    },
    document: {createElement: tag => { assert.equal(tag, 'canvas'); return target(); }}
  };
  vm.createContext(ctx);
  for (const f of ['assets/vendor/qrcode.js', 'assets/vendor/jsQR.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
  const code = fs.readFileSync(path.join(root, 'assets/broch-qr.js'), 'utf8');
  vm.runInContext(code.replace('root.BrochQR =', 'root.testGeometry = {reserved,logoArea}; root.BrochQR ='), ctx);
  return ctx;
}
function scaled(im, size) { const c = target(size); c.getContext('2d').drawImage(im, 0, 0, size, size); return c; }
async function main() {
  const ctx = context(), Q = ctx.BrochQR;
  const cases = [
    {name:'zelle',data:'https://enroll.zellepay.com/qr-codes?data=eyJuYW1lIjoiQ0FSTE9TIiwiYWN0aW9uIjoicGF5bWVudCIsInRva2VuIjoiYnJvY2hjdXN0b21AZ21haWwuY29tIn0='},
    {name: 'site', data: 'https://brochcustom.com/'},
    {name: 'checkout', data: 'https://brochcustom.com/pay'},
    {name: 'amount', data: 'https://brochcustom.com/pay?amount=125.50'},
    {name: 'tokens', data: 'https://brochcustom.com/pay?amount=999999.00&order=ord-27&token=abc%2Bdef%3D&lang=es'},
    {name: 'long', data: 'https://brochcustom.com/invoice?id=' + 'a'.repeat(220)},
    {name: 'unicode', data: 'https://brochcustom.com/?customer=José&note=👕'},
    {name: 'plain', data: 'https://brochcustom.com/pay?amount=0.50', variant: 'standard'},
    {name: 'without-logo', data: 'https://brochcustom.com/', includeLogo: false}
  ];
  for (const item of cases) {
    const qr = await Q.generate({...item, size: 2000, displaySize: 224});
    assert.equal(qr.data, item.data); assert.equal(qr.verified, true); assert.ok(qr.quietZone >= 4);
    if (item.variant === 'standard' || item.includeLogo === false) assert.equal(qr.logo, false);
    const svg = await loadImage(Buffer.from(qr.svg));
    for (const size of [2000, 800, 480, 320, 280, 224]) {
      assert.equal(Q.decode(scaled(qr.canvas, size)), item.data, item.name + ' PNG at ' + size);
      assert.equal(Q.decode(scaled(svg, size)), item.data, item.name + ' SVG at ' + size);
    }
    assert.match(qr.svg,/clipPath id="broch-qr-corner-\d+"/);
    assert.equal(qr.canvas.getContext('2d').getImageData(0,0,1,1).data[3],0,'Export corners must be transparent');
    assert.ok(!/href="https?:/.test(qr.svg), 'Exports must not reference remote assets');
    if (process.env.QR_TEST_OUTPUT) {
      fs.mkdirSync(process.env.QR_TEST_OUTPUT, {recursive: true});
      fs.writeFileSync(path.join(process.env.QR_TEST_OUTPUT, item.name + '.png'), qr.canvas.toBuffer('image/png'));
      fs.writeFileSync(path.join(process.env.QR_TEST_OUTPUT, item.name + '.svg'), qr.svg);
      fs.writeFileSync(path.join(process.env.QR_TEST_OUTPUT, item.name + '.txt'), item.data);
    }
    console.log(`${item.name}: ${qr.variant}, logo=${qr.logo}, grid=${qr.grid}, PNG+SVG at six sizes passed`);
  }
  // Known alignment centers, including version 32's special spacing.
  for (const [version, positions] of [[7,[6,22,38]],[8,[6,24,42]],[14,[6,26,46,66]],[32,[6,34,60,86,112,138]]]) {
    const n = version * 4 + 17, reserved = ctx.testGeometry.reserved(n);
    for (const y of positions) for (const x of positions) {
      if ((x===6 && (y===6||y===n-7)) || (y===6&&x===n-7)) continue;
      for(let r=y-2;r<=y+2;r++)for(let c=x-2;c<=x+2;c++)assert.equal(reserved[r][c],true,`v${version} alignment ${x},${y}`);
    }
  }
  // Independent targets coexist; the latest requested payload wins on one target.
  const a = target(), b = target();
  await Promise.all([Q.render(a,{data:cases[0].data,size:800}),Q.render(b,{data:cases[2].data,size:800})]);
  assert.equal(Q.decode(a), cases[0].data); assert.equal(Q.decode(b),cases[2].data);
  const old = Q.render(a,{data:cases[0].data,size:800});
  const latest = Q.render(a,{data:cases[1].data,size:800});
  assert.equal((await old).stale,true); await latest; assert.equal(a.dataset.url,cases[1].data);
  const pending = Q.render(a,{data:cases[0].data,size:800}); Q.clear(a);
  assert.equal((await pending).stale,true); assert.equal(a.hidden,true); assert.equal(a.dataset.url,undefined);
  await assert.rejects(Q.render(a,{data:''})); assert.equal(a.hidden,true); assert.equal(a.dataset.url,undefined);
  await assert.rejects(Q.generate({data:'test',size:100}));
  const noArt = context(); noArt.fetch = async () => ({ok:false});
  const fallback=await noArt.BrochQR.generate({data:cases[0].data,size:800});
  assert.match(fallback.variant,/^standard/);assert.equal(noArt.BrochQR.decode(fallback.canvas),cases[0].data);
  const badDecoder=context(); badDecoder.jsQR=()=>({data:'wrong destination'});
  const rejected=target(); await assert.rejects(badDecoder.BrochQR.render(rejected,{data:cases[1].data,size:800}));
  assert.equal(rejected.hidden,true);assert.equal(rejected.dataset.url,undefined);
  console.log('Functional masks, simultaneous codes, amount-change races, cancellation, missing-art fallback, and fail-closed validation passed.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
