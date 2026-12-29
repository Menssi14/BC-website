const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// A small DOM/event fixture runs the actual two wizard implementations without
// opening production records or issuing any real saves.
function setup(html,page) {
  let active=null, saves=0;
  class Node {
    constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.parentNode=null;this.dataset={};this.style={};this.attrs={};this.handlers={};this.hidden=false;this.className='';this.value='';this._text='';this._html='';this.id='';
      this.classList={contains:k=>this.className.split(/\s+/).includes(k),add:k=>this.classList.toggle(k,true),remove:k=>this.classList.toggle(k,false),toggle:(k,on)=>{const set=new Set(this.className.split(/\s+/).filter(Boolean));if(on===undefined)on=!set.has(k);if(on)set.add(k);else set.delete(k);this.className=[...set].join(' ');return on;}};
    }
    set textContent(v){this._text=String(v);this._html='';this.children=[];}
    get textContent(){return this._text||this.children.map(c=>c.textContent).join('');}
    set innerHTML(v){if(active&&active!==this&&this.contains(active))active=null;this.children=[];this._html=String(v);this._text='';}
    get innerHTML(){return this._html;}
    appendChild(n){n.parentNode=this;this.children.push(n);return n;}
    contains(n){return !!n&&(this===n||this.children.some(c=>c.contains(n)));}
    matches(s){return s.startsWith('.')?this.classList.contains(s.slice(1)):s.startsWith('#')?this.id===s.slice(1):this.tagName===s.toUpperCase();}
    querySelectorAll(s){return this.children.flatMap(c=>[...(c.matches(s)?[c]:[]),...c.querySelectorAll(s)]);}
    querySelector(s){return this.querySelectorAll(s)[0]||null;}
    setAttribute(k,v){this.attrs[k]=String(v);}
    getAttribute(k){return this.attrs[k]??null;}
    addEventListener(k,fn){(this.handlers[k]??=[]).push(fn);}
    fire(k,extra={}){for(const fn of this.handlers[k]||[])fn({target:this,preventDefault(){},stopPropagation(){},...extra});}
    focus(){if(active===this)return;const last=active;active=this;if(last)last.fire('blur',{relatedTarget:this});}
    blur(){if(active===this){active=null;this.fire('blur');}}
  }
  const pane=new Node('div'), doc={
    createElement:t=>new Node(t),querySelectorAll:s=>pane.querySelectorAll(s),addEventListener(){},
    get activeElement(){return active;}
  };
  const ctx={document:doc,wz:{type:'Embroidery',b:{surface:'',material:'',color:'',placement:'',size:'',qty:'1'},edit:false},
    editing:{items:[]}, COLORS:[{n:'Black',h:'#111'},{n:'White',h:'#fff'}],
    colorHex:c=>c==='Black'?'#111':c==='White'?'#fff':'#ccc',
    wzFoot(){},wzShow(){throw Error('Typing must never rebuild the wizard pane');},
    wzList:id=>id==='placeList'?['Left Chest','Back']:[],wzSizeList:()=>['Adult S','Adult M','Adult L'],
    PLACE_WARN:'',placeTokens:v=>(v||'').split(',').map(s=>s.trim()).filter(Boolean),isUsualPlace:()=>true,
    placeWords:s=>s,esc:s=>s,itemHas:it=>!!(it.surface||it.size),itemKey:it=>[it.surface,it.color,it.size].join('|'),
    comboText:it=>[it.surface,it.color,it.size].join(' '),toast(){},livePersist(){saves++;},appPrompt:async()=>null
  };
  const take=(start,end)=>{const a=html.indexOf(start),b=html.indexOf(end,a);assert(a>=0&&b>a,page+' contains '+start);return html.slice(a,b);};
  const wzPaths=take('  var WZ_PATH={','  var WZ_ARROW=');
  const wzElement=html.match(/  function wzEl\(tag,cls,txt\)\{[^\n]+\}/)[0];
  const helpers=take('  function wzRow(label, control, hint){','  var WZ_BUILD={');
  const addLogic=take('  function wzSizes(){','  // Picked a size');
  const items=take('    items:function(p){','\n  };\n  function wzEditActions');
  vm.runInNewContext(wzPaths+'\n'+wzElement+'\n'+helpers+'\n'+addLogic+'\nvar WZ_BUILD={'+items+'\n};',ctx);
  ctx.WZ_BUILD.items(pane);
  return {ctx,pane,doc,get saves(){return saves;}};
}
for(const page of ['orders.html','office.html']){
  const html=fs.readFileSync(page,'utf8');
  const t=setup(html,page),{ctx,pane,doc}=t;
  const inputs=()=>pane.querySelectorAll('.wz-cin');
  const [garment,color]=inputs();
  const row=name=>pane.children.find(el=>el.children[0]?.textContent===name);
  const size=row('Size'),place=row('Where Does It Go?'),qty=row('How Many'),add=pane.querySelector('.wz-add');
  assert(garment&&color&&size&&place&&qty&&add,page);
  assert.equal(garment.parentNode.parentNode.tagName,'DIV');
  assert.equal(pane.children[0].children[0].htmlFor,garment.id);
  function enter(input,value){
    input.focus(); input.value='';
    for(const char of value){
      input.value+=char;
      input.fire('input');
      assert.equal(doc.activeElement,input,page+': keyboard focus retained');
      assert.equal(inputs()[0],garment,page+': garment field retained');
      assert.equal(inputs()[1],color,page+': color field retained');
    }
  }
  assert.equal(size.hidden,true);assert.equal(place.hidden,false);
  enter(garment,'Safety Vest');
  assert.equal(ctx.wz.b.surface,'Safety Vest');assert.equal(garment.value,'Safety Vest');
  assert.match(add.textContent,/Safety Vest/);
  enter(color,'Dusty Rose');
  assert.equal(ctx.wz.b.color,'Dusty Rose');assert.equal(color.value,'Dusty Rose');
  assert.equal(t.saves,0,'Typing alone never saves an order');
  enter(garment,'Fishing shirt');
  assert.equal(size.hidden,false);assert.equal(place.hidden,false);
  const sizeM=size.querySelectorAll('.wz-tile').find(n=>n.innerHTML.includes('Adult M'));
  assert(sizeM);sizeM.fire('click');assert.equal(ctx.wz.b.size,'Adult M');
  // A partial edit hides the irrelevant row but does not destroy an already selected size.
  garment.focus();garment.value='Fishing shir';garment.fire('input');
  assert.equal(size.hidden,true);assert.equal(ctx.wz.b.size,'Adult M');
  garment.value+='t';garment.fire('input');
  assert.equal(size.hidden,false);assert.equal(ctx.wz.b.size,'Adult M');
  assert(sizeM.classList.contains('on'));assert.equal(doc.activeElement,garment);
  const pick=val=>{
    if(page==='orders.html'){
      const opt=pane.children[0].querySelectorAll('.wz-pick-option').find(x=>x.dataset.value===val);
      assert(opt);opt.fire('click');
    }else{
      const select=pane.children[0].querySelector('select');select.value=val;select.fire('change');
    }
  };
  pick('Cap');assert.equal(ctx.wz.b.surface,'Cap');
  assert.equal(size.hidden,true);assert.equal(place.hidden,true);assert.equal(ctx.wz.b.size,'');
  assert.equal(sizeM.classList.contains('on'),false);
  assert.equal(color.value,'Dusty Rose');
  assert.equal(ctx.wzItem().size,'');assert.equal(ctx.wzItem().color,'Dusty Rose');
  assert.equal(ctx.wzItem().placement,'');
  pick('Polo');assert.equal(size.hidden,false);assert.equal(place.hidden,false);
  assert.equal(inputs()[0],garment);assert.equal(inputs()[1],color);
  if(page==='orders.html')assert.equal(ctx.wzAdd(),0,'Required garment size still enforced');
  sizeM.fire('click');assert.equal(ctx.wz.b.size,'Adult M');
  const placeChoice=place.querySelectorAll('.wz-tile')[0];placeChoice.fire('click');
  const count=ctx.wzAdd();assert.equal(count,1);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.editing.items[0])),{size:'Adult M',color:'Dusty Rose',surface:'Polo',material:'',placement:'Left Chest',name:''});
  assert.equal(t.saves,1);
  console.log('PASS: '+page+' custom garment/color focus, input identity, size and placement transitions, and fictional saved item.');
}
