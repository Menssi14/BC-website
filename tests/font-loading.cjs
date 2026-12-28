const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('tools.html', 'utf8');
const section = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
assert.match(html, /id="fontLoadStatus"/);
assert.match(html, /id="fontLoadProgress" aria-label="Font loading progress"/);
assert.match(html, /id="fontLoadDetail" role="status"/);
const node = () => ({
  attrs: {}, textContent: '', innerHTML: '', hidden: false, parentElement:{hidden:false},
  classList: { toggle() {}, add() {} }, setAttribute(k, v) { this.attrs[k] = v; },
  removeAttribute(k) { delete this[k]; },
  querySelectorAll() { return []; },
  addEventListener(name, callback) { this[name] = callback; }
});
let count = 0, failed = false, partial = false, empty = false, pending = [];
const ctx = vm.createContext({
  setTimeout, clearTimeout, Promise, Error, Boolean, Object, Array,
  FONT_CATS: [{key:'special',label:'Special'}],
  fontViewFilter: 'all', fontLoadState: 'idle', fontReloadQueued: false, fontsLoaded: false,
  loadedFonts: [], fontOrder: [], fontCategories: {},
  fontTextInput: {value:'Example'}, threadColor:{value:'#123456'},
  fabricColor:{value:'#ffffff'}, sizeSlider:{value:64},
  fontPreviews:node(), fontCount:node(), leftChestFilter:node(),
  fontLoadStatus:node(),fontLoadTitle:node(),fontLoadProgress:node(),fontLoadDetail:node(),fontLoadRetry:node(),
  fontLoadValue:node(),fontLoadAnnouncement:node(),fontStitchLoader:null,lastFontMilestone:-1,
  fontLeftChestOf: () => true, fontCatOf: () => 'special',
  escapeHtml: s=>s, fontStore: {
    list: async()=>failed?{error:'offline',data:null}:{data:empty?[]:[{name:'Alpha.woff2'},{name:'Beta.woff2'}]},
    download: name => new Promise(resolve=>pending.push(()=>resolve(partial && name.startsWith('Beta')?{error:'offline'}:{data:{name}})))
  },
  loadFontOrder: async()=>{}, loadFontCategories: async()=>{},
  URL:{createObjectURL:()=> 'blob:test'+(++count), revokeObjectURL(){}},
  document:{fonts:{load:async()=>[]}},
  getFontFamilyId:name=>'BCF_'+name.replace(/[^a-zA-Z0-9]/g,'_'),
  getFontDisplayName:name=>name.split('.')[0],
  injectFontFace(){}, sortFontsByOrder:fonts=>fonts
});
vm.runInContext(section('  function renderFontPreviews() {','  if (leftChestFilter) {\n    leftChestFilter.addEventListener'),ctx);
vm.runInContext(section('  function showFontLoad(','  fontTextInput.addEventListener'),ctx);
const tick=()=>new Promise(r=>setImmediate(r));
const wait=async predicate=>{
  for(let i=0;i<100;i++){if(predicate())return;await tick();}
  throw new Error('State did not settle');
};
(async()=>{
  ctx.loadFontsFromSupabase();
  assert.equal(ctx.fontLoadState,'loading');
  assert.equal(ctx.fontCount.textContent,'Loading…');
  assert.equal(ctx.fontCount.parentElement.hidden,true);
  assert.equal(ctx.fontLoadValue.textContent,'Connecting');
  assert.ok(!('value' in ctx.fontLoadProgress));
  ctx.fontTextInput.value='Changed while loading';
  ctx.renderFontPreviews();
  assert.equal(ctx.fontPreviews.innerHTML,'');
  await wait(()=>pending.length===2);
  assert.equal(ctx.fontLoadValue.textContent,'0 of 2');
  assert.equal(ctx.fontLoadProgress.value,0);
  pending.shift()();
  await wait(()=>ctx.fontLoadProgress.value===1);
  assert.equal(ctx.fontLoadValue.textContent,'1 of 2');
  assert.equal(ctx.fontLoadState,'loading');
  ctx.renderFontPreviews();
  assert.equal(ctx.fontCount.textContent,'Loading…');
  pending.shift()();
  await wait(()=>ctx.fontLoadState==='ready');
  assert.equal(ctx.fontCount.textContent,'2 fonts');
  assert.equal(ctx.fontLoadStatus.hidden,true);
  assert.equal(ctx.fontCount.parentElement.hidden,false);
  assert.equal(ctx.fontLoadAnnouncement.textContent,'2 fonts ready.');
  assert.match(ctx.fontPreviews.innerHTML,/Changed while loading/);
  await tick();
  failed=true;
  ctx.loadFontsFromSupabase();
  await wait(()=>ctx.fontLoadState==='error');
  assert.equal(ctx.fontLoadRetry.hidden,false);
  assert.equal(ctx.fontLoadTitle.textContent,'Couldn’t load fonts');
  assert.equal(ctx.fontCount.parentElement.hidden,false);
  assert.equal(ctx.loadedFonts.length,2);
  await tick();
  failed=false;partial=true;
  ctx.fontLoadRetry.click();
  await wait(()=>pending.length===2);
  pending.splice(0).forEach(fn=>fn());
  await wait(()=>ctx.fontLoadState==='error');
  assert.equal(ctx.loadedFonts.length,1);
  assert.match(ctx.fontLoadDetail.textContent,/1 of 2 fonts loaded/);
  assert.equal(ctx.fontLoadTitle.textContent,'Some fonts didn’t load');
  await tick();
  partial=false;empty=true;
  ctx.fontLoadRetry.click();
  await wait(()=>ctx.fontLoadState==='ready');
  assert.match(ctx.fontPreviews.innerHTML,/No fonts available yet/);
  assert.equal(ctx.fontLoadAnnouncement.textContent,'No fonts available yet.');
  assert.equal(ctx.fontLoadStatus.hidden,true);
  await tick();
  failed=true;
  ctx.loadFontsFromSupabase();
  await wait(()=>ctx.fontLoadState==='error');
  assert.equal(ctx.fontPreviews.innerHTML,'');
  assert.equal(ctx.fontCount.textContent,'Fonts unavailable');
  console.log('PASS: fonts loading is visible, inputs do not clear progress, actual faces load before previews, partial and failed loads allow retry, successful empty library is distinct. Mock data only.');
})().catch(e=>{console.error(e);process.exit(1)});

// Deterministic animation-clock tests. No video, font download, or real API.
// Check the decoration separately from the loader's request lifecycle.
(async()=>{
  let time = 0, nextId = 1, pendingFrame = new Map(), mediaRules = {}, listeners = {};
  const makeSVGNode = () => {
    const attrs = {};
    return {attrs, setAttribute(k,v){attrs[k]=v;}, removeAttribute(k){delete attrs[k];},classList:{toggle(){},add(){}}};
  };
  const length = makeSVGNode(), needle = makeSVGNode(), svg=makeSVGNode(), panel=makeSVGNode();
  let paused = true;
  Object.assign(svg, {clientWidth:360,querySelector:s=>s==='#fontStitchLength'?length:needle,
    pauseAnimations(){paused=true;},unpauseAnimations(){paused=false;}});
  const doc={hidden:false,addEventListener:(event,fn)=>listeners[event]=fn};
  const win={performance:{now:()=>time},requestAnimationFrame(fn){const id=nextId++;pendingFrame.set(id,fn);return id;},
    cancelAnimationFrame:id=>pendingFrame.delete(id),addEventListener:(event,fn)=>listeners[event]=fn,
    matchMedia(query){return mediaRules[query]={matches:false,addEventListener(event,fn){this.change=fn;}};}};
  const anim=vm.createContext({window:win,document:doc,Math,Number});
  vm.runInContext(section('  function createFontStitchLoader(svg, panel)', '  function showFontLoad('),anim);
  const loader=anim.createFontStitchLoader(svg,panel);
  assert.ok(loader);assert.equal(paused,true);
  const advance=ms=>{time+=ms;const frames=[...pendingFrame.values()];pendingFrame.clear();frames.forEach(fn=>fn(time));};
  loader.update('loading');assert.equal(length.attrs.width,0);assert.equal(pendingFrame.size,1);
  advance(800);assert.equal(length.attrs.width,0);assert.match(needle.attrs.transform,/translate\(193\.5 0\)/);
  loader.update('loading',0,4);assert.equal(length.attrs.width,0);assert.equal(pendingFrame.size,0);
  loader.update('loading',1,4);assert.equal(length.attrs.width,0);
  advance(60);assert.equal(length.attrs.width,67.5);
  advance(60);assert.equal(length.attrs.width,90);assert.equal(pendingFrame.size,0);
  advance(5000);assert.equal(length.attrs.width,90);
  loader.update('loading',2,4);advance(30);const inFlight=length.attrs.width;
  loader.update('loading',3,4);assert.equal(length.attrs.width,inFlight);
  advance(120);assert.equal(length.attrs.width,270);assert.equal(pendingFrame.size,0);
  const reduce=mediaRules['(prefers-reduced-motion: reduce)'];reduce.matches=true;reduce.change();
  loader.update('loading',4,4);assert.equal(length.attrs.width,360);assert.equal(needle.attrs.opacity,0);assert.equal(pendingFrame.size,0);assert.equal(paused,true);
  loader.update('ready');assert.equal(length.attrs.width,0);assert.equal(svg.attrs.hidden,'');
  reduce.matches=false;reduce.change();loader.update('loading');assert.equal(pendingFrame.size,1);
  doc.hidden=true;listeners.visibilitychange();assert.equal(pendingFrame.size,0);assert.equal(paused,true);
  doc.hidden=false;listeners.visibilitychange();assert.equal(pendingFrame.size,1);
  loader.update('error');assert.equal(pendingFrame.size,0);assert.equal(length.attrs.width,0);assert.equal(paused,true);
  loader.update('loading',1,2);svg.clientWidth=240;loader.refresh();assert.equal(length.attrs.width,120);
  const forced=mediaRules['(forced-colors: active)'];forced.matches=true;forced.change();
  assert.equal(pendingFrame.size,0);assert.equal(paused,true);
  assert.match(html, /font-loader-mark, #tab-fonts \.font-loader-divider \{ display: none; background-image: none; \}/);
  assert.match(html, /@media \(forced-colors: active\)/);
  console.log('PASS: real progress/stalls/bursts, responsive width, connecting sweep, no fake stitches, reduced motion, hidden tab and error cleanup.');
})().catch(e=>{console.error(e);process.exit(1)});
