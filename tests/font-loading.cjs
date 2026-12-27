const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('tools.html', 'utf8');
const section = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
assert.match(html, /id="fontLoadStatus"/);
assert.match(html, /id="fontLoadProgress" aria-label="Font loading progress"/);
assert.match(html, /id="fontLoadDetail" role="status"/);
const node = () => ({
  attrs: {}, textContent: '', innerHTML: '', hidden: false,
  classList: { toggle() {} }, setAttribute(k, v) { this.attrs[k] = v; },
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
  ctx.fontTextInput.value='Changed while loading';
  ctx.renderFontPreviews();
  assert.equal(ctx.fontPreviews.innerHTML,'');
  await wait(()=>pending.length===2);
  pending.shift()();
  await wait(()=>ctx.fontLoadProgress.value===1);
  assert.equal(ctx.fontLoadState,'loading');
  ctx.renderFontPreviews();
  assert.equal(ctx.fontCount.textContent,'Loading…');
  pending.shift()();
  await wait(()=>ctx.fontLoadState==='ready');
  assert.equal(ctx.fontCount.textContent,'2 fonts');
  assert.equal(ctx.fontLoadStatus.hidden,true);
  assert.match(ctx.fontPreviews.innerHTML,/Changed while loading/);
  await tick();
  failed=true;
  ctx.loadFontsFromSupabase();
  await wait(()=>ctx.fontLoadState==='error');
  assert.equal(ctx.fontLoadRetry.hidden,false);
  assert.equal(ctx.loadedFonts.length,2);
  await tick();
  failed=false;partial=true;
  ctx.fontLoadRetry.click();
  await wait(()=>pending.length===2);
  pending.splice(0).forEach(fn=>fn());
  await wait(()=>ctx.fontLoadState==='error');
  assert.equal(ctx.loadedFonts.length,1);
  assert.match(ctx.fontLoadDetail.textContent,/1 of 2 fonts loaded/);
  await tick();
  partial=false;empty=true;
  ctx.fontLoadRetry.click();
  await wait(()=>ctx.fontLoadState==='ready');
  assert.match(ctx.fontPreviews.innerHTML,/No fonts available yet/);
  assert.equal(ctx.fontLoadStatus.hidden,true);
  await tick();
  failed=true;
  ctx.loadFontsFromSupabase();
  await wait(()=>ctx.fontLoadState==='error');
  assert.equal(ctx.fontPreviews.innerHTML,'');
  assert.equal(ctx.fontCount.textContent,'Fonts unavailable');
  console.log('PASS: fonts loading is visible, inputs do not clear progress, actual faces load before previews, partial and failed loads allow retry, successful empty library is distinct. Mock data only.');
})().catch(e=>{console.error(e);process.exit(1)});
