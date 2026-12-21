const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
class E{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attrs={};this.hidden=false;this.className='';this._text='';this.value='';this.listeners={};
  this.classList={add:(...items)=>this.className=[...new Set(this.className.split(' ').filter(Boolean).concat(items))].join(' '),remove:(...items)=>this.className=this.className.split(' ').filter(x=>!items.includes(x)).join(' '),contains:x=>this.className.split(' ').includes(x)};
 }
 set textContent(v){this._text=String(v);this.children=[];}get textContent(){return this._text+this.children.map(c=>c.textContent||'').join(' ');}
 set innerHTML(v){this._html=v;}get innerHTML(){return this._html||'';}
 append(...children){children.forEach(c=>{this.children.push(c);c.parentNode=this;});}
 appendChild(c){this.append(c);return c;}
 replaceChildren(...children){this._text='';this.children=[];this.append(...children);}
 addEventListener(name,fn){this.listeners[name]=fn;}
 setAttribute(k,v){this.attrs[k]=String(v);}
 focus(){this.focused=true;}
}
const find=(el,pred)=>[...(pred(el)?[el]:[]),...el.children.flatMap(c=>find(c,pred))];
const labels=el=>find(el,n=>n.tagName==='BUTTON').map(x=>x.textContent);
const button=(el,label)=>find(el,n=>n.tagName==='BUTTON'&&n.textContent===label)[0];
const p={id:'fictional-1',name:'Fictional Alex',company:'Fictional Studio',phones:['9565550140'],emails:['alex@example.invalid'],aliases:[],notes:'',addr:''};
const invoice={data:{no:'INV-123',cust:{name:p.name,company:p.company},items:[]},no:'INV-123',total:100,date:'2026-12-21'};
const order={id:'fictional-order',title:'Sample shirt',stage:'New',createdAt:123};
(async()=>{
 for(const file of ['orders.html','office.html']){
  const html=fs.readFileSync(file,'utf8'),events=[],mockContact=new E('button');
  const c={console,Array,Object,Set,Map,Date,JSON,Math,String,Number,Promise,
   document:{createElement:t=>new E(t),head:new E('head'),body:new E('body'),addEventListener(){}},window:{addEventListener(){}},
   $:id=>id==='contactCustomerOpen'?mockContact:null,localStorage:{getItem:()=>null,setItem(){}},
   cxOverlay:null,cxBody:null,cxDetail:null,cxListBox:null,cxSearch:null,cxSyncLabel:null,cxContactBar:null,
   cxCurrent:p.id,cxTab:'overview',cxReturn:null,cxDeleted:false,cxStatus:'Saved to cloud',
   cxCanLeave:async()=>true,cxClose:async()=>{},cxRefresh(){},cxBackup(){},
   cxPaint(){},cxLabel:p=>p.company||p.name,cxResolve:id=>id===p.id?p:null,cxList:()=>[p],cxMatch:()=>[],
   cxForInvoice:x=>p,cxForOrder:o=>p,ivmRecent:()=>[invoice],cxInvoiceRows:()=>[invoice],ivmTotals:()=>({bal:75}),ivmMoney:n=>'$'+n,
   cxUnique:a=>[...new Set(a.filter(Boolean))],cxDial:v=>v,cxText:v=>String(v||'').trim(),cxPhone:v=>v,cxEmail:v=>v,
   state:{orders:[order]},historyRecords:{},autoTitle:o=>o.title,BrochIdentity:{quote:()=>false},
   chShow:()=>events.push('history'),cxAction:(kind,person)=>events.push([kind,person.id]),cxDelete:async person=>events.push(['delete',person.id]),
   cxWrite(){},appConfirm:async()=>true};
  vm.createContext(c);
  const extract=(a,b)=>vm.runInContext(html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a))),c);
  extract('  function cxEl(tag','  var cxOverlay');
  // Test actual DOM construction with isolated fixture; exclude cloud event storage.
  c.CX_CSS='';
  extract('  function cxMount(){','  async function cxCanLeave()');
  extract('  function cxShow(p){','  // Confirmed identity');
  c.cxMount();c.cxOverlay.hidden=false;
  c.cxShow(p);
  assert(c.cxOverlay.classList.contains('cx-profile-open'));
  assert.deepEqual(labels(c.cxDetail),['Edit','Contact customer','Details','Orders','Invoices','History']);
  assert(!c.cxDetail.textContent.includes('CUSTOMER PROFILE'));
  assert(c.cxDetail.textContent.includes(p.phones[0])&&c.cxDetail.textContent.includes(p.emails[0]));
  assert(!c.cxDetail.textContent.includes('invoice balance'),'No duplicate stats in details');
  button(c.cxDetail,'Orders').onclick();assert(button(c.cxDetail,'+ New order'));assert(!button(c.cxDetail,'+ New invoice'));button(c.cxDetail,'+ New order').onclick();assert.deepEqual(events.pop(),['order',p.id]);
  button(c.cxDetail,'Invoices').onclick();assert(!button(c.cxDetail,'+ New order'));assert(button(c.cxDetail,'+ New invoice'));assert(c.cxDetail.textContent.includes('$75 due'));button(c.cxDetail,'+ New invoice').onclick();assert.deepEqual(events.pop(),['invoice',p.id]);
  button(c.cxDetail,'History').onclick();assert.equal(events.pop(),'history');assert(!labels(c.cxDetail).some(v=>v.startsWith('+ New')));
  await button(c.cxDetail,'Edit').onclick();await new Promise(r=>setImmediate(r));assert(c.cxOverlay.classList.contains('cx-editor-open'));assert(!c.cxOverlay.classList.contains('cx-profile-open'));
  assert(button(c.cxDetail,'Delete customer'));assert(button(c.cxDetail,'Save customer'));
  await button(c.cxDetail,'Delete customer').onclick();assert.deepEqual(events.pop(),['delete',p.id]);
  c.cxReturn=async x=>events.push(['pick',x.id]);c.cxTab='overview';c.cxShow(p);assert(button(c.cxDetail,'Use this customer'));assert(!button(c.cxDetail,'Contact customer'));await button(c.cxDetail,'Use this customer').onclick();assert.deepEqual(events.pop(),['pick',p.id]);
  assert(!html.includes('function cxCustomerHold('),'No accidental long-press deletion');
  assert(html.includes('/assets/customer-profile.css?v=20261221-compact'));
  const css=fs.readFileSync('assets/customer-profile.css','utf8');assert(css.includes('.cx-profile-open .cx-customer-workspace .cx-list-only'));assert(css.includes('min-height:44px'));
  console.log('PASS',file,'compact profile, tab actions, edit-only deletion, contact links and picker behavior');
 }
})().catch(e=>{console.error(e);process.exitCode=1});
