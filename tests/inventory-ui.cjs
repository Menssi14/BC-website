// Isolated Inventory UI and persistence tests. No production records or network.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
let document;
class Node{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.attrs={};this.listeners={};this.style={};this.hidden=false;this.value='';this.className='';this._text='';this.scrollTop=0;this.isConnected=true;this.classList={contains:v=>this.className.split(' ').includes(v),add:(...v)=>{this.className=[...new Set(this.className.split(' ').concat(v))].join(' ').trim();},toggle:(v,on)=>{const a=new Set(this.className.split(' '));on?a.add(v):a.delete(v);this.className=[...a].join(' ');}};}
 set textContent(v){this._text=String(v);this.children=[];}get textContent(){return this._text+this.children.map(n=>n.textContent).join(' ');}
 append(...nodes){nodes.forEach(n=>{n.parentNode=this;this.children.push(n);});}prepend(n){n.parentNode=this;this.children.unshift(n);}
 replaceChildren(...nodes){this.children.forEach(n=>n.isConnected=false);this.children=[];this._text='';this.append(...nodes);}
 setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k];}removeAttribute(k){delete this.attrs[k];}
 addEventListener(k,fn){(this.listeners[k]||=[]).push(fn);}
 dispatchEvent(e){if(!e.target)e.target=this;(this.listeners[e.type]||[]).forEach(fn=>fn(e));if(e.bubbles&&this.parentNode)this.parentNode.dispatchEvent(e);}
 contains(n){return n===this||this.children.some(c=>c.contains(n));}
 focus(){document.activeElement=this;}select(){}getClientRects(){return this.hidden?[]:[{}];}
 remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);this.isConnected=false;}
 querySelectorAll(q){return descendants(this).filter(n=>q.split(',').some(s=>s.startsWith('.')?n.className.split(' ').includes(s.slice(1)):s==='[data-ix-focus]'?n.dataset.ixFocus!==undefined:n.tagName===s.toUpperCase()));}
 querySelector(q){return this.querySelectorAll(q)[0]||null;}
}
function descendants(n){return n.children.flatMap(c=>[c,...descendants(c)]);}
const buttons=n=>descendants(n).filter(c=>c.tagName==='BUTTON');
const byText=(n,text)=>buttons(n).find(c=>c.textContent===text);
function field(form,label){return descendants(form).find(n=>n.tagName==='LABEL'&&n.children[0].textContent===label).children[1];}
function choose(c,label,text){const group=descendants(c.ixQuick).find(n=>n.attrs['aria-label']===label+' choices');byText(group,text).onclick();}
(async()=>{
 const source=fs.readFileSync('office.html','utf8'),cache={},reviews=[];let accepted=false;
 document={createElement:t=>new Node(t),body:new Node('body'),activeElement:null,listeners:{},addEventListener(k,fn){(this.listeners[k]||=[]).push(fn);}};
 const c={console,document,window:{addEventListener(){}},crypto,sb:null,BUCKET:'fixture',Event:class{constructor(type,o={}){this.type=type;Object.assign(this,o);}},localStorage:{getItem:k=>cache[k]||null,setItem:(k,v)=>cache[k]=v},$:()=>null,workspacePlus:'+',workspaceSearch:'Search',setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},btDownloadPdf(){},appConfirm:async(message,options)=>{reviews.push(options.title);return accepted;}};
 vm.createContext(c);vm.runInContext(source.slice(source.indexOf('  // Unified Inventory:'),source.indexOf("  $('invOpen').addEventListener('click',ixOpen);")),c);
 c.ixOpen();assert.deepEqual(buttons(c.ixTabs).map(n=>n.textContent),['Stock','To Buy']);
 c.ixQuickAdd();assert(!descendants(c.ixQuick).some(n=>['SELECT','DATALIST'].includes(n.tagName)),'All pickers must render inside the Broch form');
 const itemTrigger=buttons(c.ixQuick).find(n=>(n.attrs['aria-label']||'').startsWith('Item:'));
 itemTrigger.onclick();assert.equal(itemTrigger.attrs['aria-expanded'],'true');
 choose(c,'Item','T-Shirt · Cotton');choose(c,'Age group','Youth');choose(c,'Size','YM');
 byText(c.ixQuick,'Black').onclick();let form=c.ixQuick.querySelector('form');field(form,'Quantity').value='0';form.onsubmit({preventDefault(){}});assert.equal(c.ixRows().length,0);assert(form.querySelector('.ix-form-error'));
 field(form,'Quantity').value='3';form.onsubmit({preventDefault(){}});assert.equal(c.ixRows()[0].qty,3);assert.equal(c.ixRows()[0].variant.size,'YM');assert.equal(c.ixRows()[0].variant.age,'Youth');assert(c.ixQuick.hidden);assert(cache['bc-inventory-v2']);
 const v=c.ixRows()[0].variant;c.ixMove(v,1);assert.equal(c.ixQty(v),4);c.ixUndo(c.ixLast.id);assert.equal(c.ixQty(v),3);
 c.ixQuickAdd();choose(c,'Item','Cap · Trucker');const capSize=descendants(c.ixQuick).find(n=>n.attrs['aria-label']==='Size choices');assert.deepEqual(buttons(capSize).map(n=>n.textContent),['One Size','S/M','L/XL']);
 assert.equal(await c.ixCloseQuick(),false);assert(!c.ixQuick.hidden);assert.equal(reviews.pop(),'Discard this item?');
 await byText(c.ixTabs,'To Buy').onclick();assert.equal(c.ixTab,'stock','Cancelled review must keep draft and current tab');
 accepted=true;await byText(c.ixTabs,'To Buy').onclick();assert.equal(c.ixTab,'buy');assert(c.ixQuick.hidden);assert.equal(c.ixRows()[0].qty,3,'Changing tabs must keep stock');
 c.ixQuickAdd();choose(c,'Item','Other supply');form=c.ixQuick.querySelector('form');field(form,'Supply name').value='Fictional thread';field(form,'Quantity').value='2';form.onsubmit({preventDefault(){}});assert.equal(c.ixBuyRows(false)[0].line.item,'Fictional thread');assert.equal(c.ixBuyRows(false)[0].line.qty,'2');assert.equal(c.ixQty(v),3);assert(byText(c.ixResults,'Save list as PDF'));
 c.ixQuickAdd();choose(c,'Item','T-Shirt · Cotton');const trigger=buttons(c.ixQuick).find(n=>(n.attrs['aria-label']||'').startsWith('Size:'));trigger.onclick();const escape={key:'Escape',preventDefault(){},stopImmediatePropagation(){}};document.listeners.keydown[0](escape);assert.equal(trigger.attrs['aria-expanded'],'false');assert(!c.ixQuick.hidden,'Escape closes the choice before the draft');
 accepted=false;assert.equal(await c.ixClose(),false);assert(!c.ixUI.hidden);accepted=true;assert.equal(await c.ixClose(),true);assert(c.ixUI.hidden);
 assert(!source.includes('function ixActivity('));assert(!/\b(?:alert|prompt|confirm)\s*\(/.test(source.slice(source.indexOf('  // Unified Inventory:'),source.indexOf("  $('invOpen').addEventListener('click',ixOpen);"))));
 console.log('PASS: exactly two Inventory tabs, in-form choices, correct youth/cap sizes, validation, stock and Undo persistence, supplies to To Buy, PDF access, draft cancellation, Escape ordering; no browser dialogs or live data.');
})().catch(e=>{console.error(e);process.exitCode=1;});
