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
assert.match(html,/html\.splash-seen \.brand-loader \{ display: none !important; \}/);
assert(!html.includes('id="bcSigGround"'));
function setup({width=390,height=844,seen=false,complete=false,reduced=false,blocked=false,broken=false}={}) {
  const classes=(...names)=>{const set=new Set(names);return {contains:n=>set.has(n),add:n=>set.add(n),remove:n=>set.delete(n)}};
  const nodes={}; const S=Math.min(.88*width,700,1.22*height);
  for(const id of ['brand-loader','brand-signature','brand-seam','bcSigGate','bcSigBlank','bcSigGuide','bcSigSewn','bcSigNeedle','bcSigNeedleScale']) {
    nodes[id]={attrs:{},hidden:false,classList:classes(),style:{setProperty(k,v){this[k]=v}},setAttribute(k,v){this.attrs[k]=String(v)},getBoundingClientRect(){return {width:S,left:(width-S*4211/4510)/2}}};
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
for(const [width,height] of [[360,800],[390,844],[430,920],[768,1024],[1440,900],[844,390]]) {
  const t=setup({width,height});const w=t.S*4211/4510;
  assert.equal(+t.nodes.bcSigGate.attrs.width,w);assert.equal(+t.nodes.bcSigBlank.attrs.width,w);
  const count=(t.nodes.bcSigSewn.attrs.d.match(/M/g)||[]).length;
  const k=1+.30*Math.max(0,Math.min(1,(t.S-340)/360));
  assert.equal(count,Math.round(w/(5.5*k)));
  if(width===390)assert.equal(count,58);
  if(width===1440)assert.equal(count,91);
  t.runFrame();t.runFrame();assert(t.nodes['brand-loader'].classList.contains('is-drawing'));
  t.events.load();assert(!t.body.classList.contains('site-loading'));assert(t.nodes['brand-loader'].classList.contains('is-leaving'));
  t.runTimer(160);assert(t.nodes['brand-loader'].hidden);
}
for(const config of [{seen:true},{complete:true},{broken:true}]) {
  const t=setup(config);assert(t.nodes['brand-loader'].hidden);assert(!t.body.classList.contains('site-loading'));
}
for(const config of [{blocked:true},{reduced:true},{}]) {
  const t=setup(config);t.events.load();assert(t.nodes['brand-loader'].hidden);assert(!t.body.classList.contains('site-loading'));
}
const reduced=setup({reduced:true});reduced.runFrame();reduced.runFrame();assert(!reduced.nodes['brand-loader'].classList.contains('is-drawing'));reduced.events.load();assert(reduced.nodes['brand-loader'].hidden);
const slow=setup();slow.runFrame();slow.runFrame();slow.runTimer(6000);assert(!slow.body.classList.contains('site-loading'));slow.runTimer(160);assert(slow.nodes['brand-loader'].hidden);
console.log('PASS: synchronized v4 timing, responsive stitch counts, original first-visit guard, cached/early exit, reduced motion, blocked storage, and failure escape.');
