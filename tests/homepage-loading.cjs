const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html','utf8');
const script = html.match(/<script id="brand-loader-lifecycle">([\s\S]*?)<\/script>/)[1];
const duration = 2325;
assert.match(html, /id="bcSigPine" class="bcSigPen" style="--at:0ms;--ms:2325ms/);
assert.match(html, /--at:0ms;--ms:113ms/);
assert.match(html, /--at:2205ms;--ms:120ms/);
const timeline = [...html.matchAll(/class="bcSigPen" style="--at:(\d+)ms;--ms:(\d+)ms;--travel:(\d+)"/g)].map(m=>[+m[1],+m[2],+m[3]]);
assert.equal(timeline.length,16);
assert.equal(timeline[0][0]+timeline[0][1],duration);
assert.equal(timeline.at(-1)[0]+timeline.at(-1)[1],duration);
for(let i=2;i<timeline.length;i++)assert(timeline[i][0]>=timeline[i-1][0]+timeline[i-1][1],'letter strokes overlap');
assert(!/var (?:PACE|BOUNDS)\b|brand-loader-progress|queueLoaderFinish/.test(html));
assert.match(html,/transition: opacity 160ms ease/);
assert.match(html,/aria-label="Broch Custom is loading"/);
assert.match(html,/id="brand-signature"[^>]*aria-hidden="true"/);
assert.match(html,/id="brand-seam"[^>]*aria-hidden="true"/);
assert.match(html,/animation-play-state: paused/);
assert.match(html,/loader-unlock 0s 6\.8s/);
assert.match(html,/loader-failsafe 0s 6\.8s/);
assert(!html.includes('splash-seen') && !html.includes('bcSplashSeen'), 'Cached and repeat visits must not suppress the opening');
assert.match(html, /<svg class="hero-wordmark"[^>]*role="img"[^>]*aria-label="Broch Custom"/);
assert(!/<img class="hero-wordmark"\b/.test(html),'Logo must be inline, never a separately decoded image');
assert(!html.includes('id="bcSigGround"'));
function setup({width=390,height=844,seen=false,complete=false,reduced=false,blocked=false,broken=false}={}) {
  const classes=(...names)=>{const set=new Set(names);return {contains:n=>set.has(n),add:n=>set.add(n),remove:n=>set.delete(n)}};
  const nodes={}; const S=Math.min(.88*width,700,1.22*height);
  for(const id of ['brand-loader','brand-signature','bcSigPine','brand-seam','bcSigGate','bcSigBlank','bcSigGuide','bcSigSewn','bcSigNeedle','bcSigNeedleScale']) {
    nodes[id]={attrs:{},hidden:false,classList:classes(),style:{setProperty(k,v){this[k]=v}},setAttribute(k,v){this.attrs[k]=String(v)},events:{},addEventListener(k,fn){this.events[k]=fn},getBoundingClientRect(){return {width:S,left:(width-S*4211/4510)/2}}};
  }
  if(broken)delete nodes.bcSigSewn;
  const body={classList:classes('site-loading')};
  const events={},timers=new Map(),frames=new Map();let next=1;
  const window={matchMedia:()=>({matches:reduced}),sessionStorage:{setItem(){if(blocked)throw Error('storage denied')}},
    requestAnimationFrame(fn){const id=next++;frames.set(id,fn);return id},cancelAnimationFrame(id){frames.delete(id)},
    setTimeout(fn,ms){const id=next++;timers.set(id,{fn,ms});return id},clearTimeout(id){timers.delete(id)},
    addEventListener(name,fn){events[name]=fn},removeEventListener(){}};
  const document={getElementById:id=>nodes[id],body,documentElement:{classList:classes(...(seen?['splash-seen']:[]))},readyState:complete?'complete':'loading'};
  vm.runInNewContext(script,{window,document,Math,ResizeObserver:class{observe(){}disconnect(){}},getComputedStyle:()=>({transform:'none'}),DOMMatrixReadOnly:class{constructor(){this.m41=0}}});
  const runFrame=()=>{const snapshot=[...frames];frames.clear();snapshot.forEach(([,fn])=>fn())};
  const runTimer=ms=>{const e=[...timers].find(([,t])=>t.ms===ms);assert(e,'timer '+ms);timers.delete(e[0]);e[1].fn()};
  return {nodes,body,events,timers,runFrame,runTimer,S};
}
function start(t) {
  t.runFrame();t.runFrame();
  assert(t.nodes['brand-loader'].classList.contains('is-drawing'));
}
function endAnimation(t) {
  t.nodes.bcSigPine.events.animationend({animationName:'bcSigWrite'});
  t.runTimer(120);
}
function assertVisible(t) {
  assert(!t.nodes['brand-loader'].hidden);
  assert(!t.nodes['brand-loader'].classList.contains('is-leaving'));
  assert(t.body.classList.contains('site-loading'));
}
function assertExited(t) {
  assert(!t.body.classList.contains('site-loading'));
  assert(t.nodes['brand-loader'].classList.contains('is-leaving'));
  t.runTimer(160);
  assert(t.nodes['brand-loader'].hidden);
}
for(const [width,height] of [[360,800],[390,844],[430,920],[768,1024],[1440,900],[844,390]]) {
  const t=setup({width,height});const w=t.S*4211/4510;
  assert.equal(+t.nodes.bcSigGate.attrs.width,w);assert.equal(+t.nodes.bcSigBlank.attrs.width,w);
  const count=(t.nodes.bcSigSewn.attrs.d.match(/M/g)||[]).length;
  const k=1+.30*Math.max(0,Math.min(1,(t.S-340)/360));
  assert.equal(count,Math.round(w/(5.5*k)));
  if(width===390)assert.equal(count,58);
  if(width===1440)assert.equal(count,91);
  // A fast page load before the first paint must leave the opening visible.
  t.events.load();assertVisible(t);start(t);assertVisible(t);
  endAnimation(t);assertExited(t);
}
for(const config of [{seen:true},{complete:true},{blocked:true}]) {
  const t=setup(config);assertVisible(t);start(t);
  if(!config.complete)t.events.load();
  assertVisible(t);endAnimation(t);assertExited(t);
}
const delayed=setup();start(delayed);endAnimation(delayed);assertVisible(delayed);delayed.events.load();assertExited(delayed);
const fallback=setup({complete:true});start(fallback);fallback.runTimer(2505);assertExited(fallback);
const broken=setup({broken:true});assert(broken.nodes['brand-loader'].hidden);assert(!broken.body.classList.contains('site-loading'));
const reduced=setup({reduced:true});reduced.runFrame();reduced.runFrame();assert(!reduced.nodes['brand-loader'].classList.contains('is-drawing'));reduced.events.load();assert(reduced.nodes['brand-loader'].hidden);
const reducedCached=setup({reduced:true,complete:true});assert(reducedCached.nodes['brand-loader'].hidden);
const slow=setup();start(slow);slow.runTimer(6000);assertExited(slow);
const restored=setup();start(restored);restored.events.pageshow({persisted:true});assertExited(restored);
console.log('PASS: full v4 intro even before-paint cached/repeat readiness, synchronized timing, responsive stitches, safe reduced-motion, delayed readiness and failure escape, inline wordmark.');
