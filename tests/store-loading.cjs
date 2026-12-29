const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('store.html','utf8');
const home = fs.readFileSync('index.html','utf8');
const svg = text => text.match(/<svg id="brand-signature"[\s\S]*?<\/svg>/)[0];
assert.equal(svg(html),svg(home).replace('stroke="#f7f4ec"','stroke="currentColor"'), 'Same exact approved drawing, dark green ink');
const shell = html.match(/<style id="bc-performance-shell">[\s\S]*?<\/style>/)[0];
assert.match(shell,/background-image:var\(--bg-cream\)/);
assert.match(shell,/color:var\(--forest,#2c4637\)/);
assert.match(shell,/#store-boot \.loader-signature\s*\{[\s\S]*?width: 100%/);
assert.match(shell,/transition:opacity 160ms ease/);
assert.match(shell,/prefers-reduced-motion: reduce/);
assert.match(shell,/forced-colors:active/);
assert(!/store-boot-card|shop-stitch|store-boot-logo|bcSigNeedle/.test(html));
assert.match(html,/id="bcSigCaption">Rio Grande Valley</);
assert.match(html,/await Promise\.all\(\[loadShirtCfg\(\), loadCollections\(\)\]\);\s*storeBootStatus\('Loading designs…'\)/);
assert.match(html,/await setCollection\(0\);\s*storeBootStatus\('Opening shop…'\);\s*storeBootHide\(\)/);
assert.match(html,/await storeShopShown;\s*await ensureThree\(\)/);
assert.match(html,/ev\.lengthComputable&&ev\.total/);
assert.match(html,/class="glb-spin" aria-hidden="true"/);
const script = html.match(/<script id="store-opening-lifecycle">([\s\S]*?)<\/script>/)[1];
assert(html.indexOf('id="store-opening-lifecycle"') < html.indexOf('<script src="/assets/store-catalog.js"'));
function setup({reduced=false,broken=false}={}) {
  const classes=(...names)=>{const set=new Set(names);return {contains:n=>set.has(n),add:n=>set.add(n),remove:n=>set.delete(n)}};
  const loader={classList:classes(),attrs:{},setAttribute(k,v){this.attrs[k]=v},parentNode:{removeChild(n){n.parentNode=null;}}};
  const pine={events:{},addEventListener(k,fn){this.events[k]=fn}};
  const root={classList:classes('store-booting')};
  const events={},timers=new Map(),frames=new Map();let id=1;
  const motion={matches:reduced,addEventListener(k,fn){this[k]=fn}};
  const window={matchMedia:()=>motion,requestAnimationFrame(fn){const n=id++;frames.set(n,fn);return n},
    cancelAnimationFrame(n){frames.delete(n)},setTimeout(fn,ms){const n=id++;timers.set(n,{fn,ms});return n},
    clearTimeout(n){timers.delete(n)},addEventListener(k,fn){events[k]=fn}};
  const document={getElementById:n=>n==='store-boot'?loader:n==='bcSigPine'&&!broken?pine:null,documentElement:root};
  const ctx={window,document};
  vm.runInNewContext(script,ctx);
  const controller=ctx.storeOpening;
  const runFrame=()=>{const snapshot=[...frames];frames.clear();snapshot.forEach(([,fn])=>fn())};
  const runTimer=ms=>{const entry=[...timers].find(([,t])=>t.ms===ms);assert(entry,'timer '+ms);timers.delete(entry[0]);entry[1].fn()};
  return {loader,pine,root,controller,motion,events,runFrame,runTimer,timers};
}
function visible(t) {
  assert(t.loader.parentNode);
  assert(!t.controller.hidden());
  assert(t.root.classList.contains('store-booting'));
}
function start(t) { t.runFrame();t.runFrame();assert(t.loader.classList.contains('is-drawing')); }
function end(t) { t.pine.events.animationend({animationName:'storeSigWrite'});t.runTimer(120); }
async function exited(t,fade=true) {
  assert(t.controller.hidden());
  assert(!t.root.classList.contains('store-booting'));
  if(fade){assert(t.loader.classList.contains('done'));assert(t.loader.parentNode);t.runTimer(160);}
  assert(!t.loader.parentNode);await t.controller.shown;
}
(async()=>{
  const fast=setup();fast.controller.ready();visible(fast);start(fast);visible(fast);end(fast);await exited(fast);
  const delayed=setup();start(delayed);end(delayed);visible(delayed);delayed.controller.ready();await exited(delayed);
  const missingEvent=setup();start(missingEvent);missingEvent.controller.ready();missingEvent.runTimer(2505);await exited(missingEvent);
  const stalled=setup();start(stalled);stalled.runTimer(8500);await exited(stalled);
  const beforePaint=setup();beforePaint.runTimer(8500);await exited(beforePaint,false);
  const reducedMotion=setup({reduced:true});visible(reducedMotion);reducedMotion.controller.ready();await exited(reducedMotion,false);
  const restored=setup();start(restored);restored.events.pageshow({persisted:true});await exited(restored);
  const missingArtwork=setup({broken:true});await exited(missingArtwork,false);
  console.log('PASS: exact homepage drawing in light mode, completed opening even on fast visits, real shop readiness, reduced motion, timeout and 3D handoff.');
})().catch(e=>{console.error(e);process.exitCode=1;});
