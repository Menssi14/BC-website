const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.value='';this.open=false;this.listeners={};this._text='';}
 set textContent(v){this._text=String(v);this.children=[];}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this._text='';this.children=nodes;}
 contains(n){return this===n||this.children.some(c=>c.contains(n));}
 addEventListener(event,fn){this.listeners[event]=fn;}
 fire(event){return this.listeners[event]?.();}
}
const sandbox={document:{createElement:t=>new Element(t)},crypto:require('node:crypto').webcrypto};
vm.createContext(sandbox);
for(const path of ['assets/order-audit.js','assets/order-audit-history.js'])vm.runInContext(fs.readFileSync(path,'utf8'),sandbox);
const settle=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 const list=new Element('list'),status=new Element('status'),search=new Element('input'),deleted=new Set();
 const saved={id:'fictional-one',title:'School polos',smartId:'E-20270102-0001',type:'Embroidery',updatedAt:2,editLog:[{id:'entry',at:1798894800000,source:'Orders',kind:'edited',changes:[{field:'Quantity',before:12,after:18}]}]};
 const trash={id:'fictional-two',title:'Cups',type:'Engraving',trashed:true,updatedAt:1};
 let records=[saved,trash],offline=false,pending=null;
 const view=sandbox.BrochOrderAuditHistory.mount({list,status,search,readOrders:async()=>{if(offline)throw Error('Orders are offline.');return records;},readOrder:async id=>pending?await pending:records.find(o=>o.id===id),isDeleted:id=>deleted.has(id),title:o=>o.title,number:o=>o.smartId||''});
 assert(!view.isActive());await view.open();assert(view.isActive());
 assert(list.textContent.includes('School polos'));assert(list.textContent.includes('Trash'));assert(!list.textContent.includes('12 → 18'),'No edit data before a row is opened');
 const first=list.children[0];first.open=true;first.fire('toggle');await settle();
 assert(list.textContent.includes('Quantity: 12 → 18'));assert(list.textContent.includes('CT'));
 first.open=false;first.fire('toggle');assert(!list.textContent.includes('12 → 18'));
 search.value='cups';view.paint();assert(!list.textContent.includes('School polos'));assert(list.textContent.includes('Cups'));
 search.value='';view.paint();
 let resolve;pending=new Promise(r=>resolve=r);
 const inflight=list.children[0];inflight.open=true;inflight.fire('toggle');
 deleted.add(saved.id);view.remove(saved.id);resolve(saved);await settle();
 assert(!list.textContent.includes('School polos'));assert(!list.textContent.includes('12 → 18'),'Deleted records and in-flight details must not reappear');
 pending=null;
 await view.refresh();assert(!list.textContent.includes('School polos'),'Fresh reads exclude lifecycle-deleted records');
 view.close();assert(!view.isActive());assert.equal(list.children.length,0);
 offline=true;await view.open();assert(status.textContent.includes('offline'));assert(!list.textContent.includes('Cups'));
 view.close();
 for(const filename of ['orders.html','office.html']){
  const html=fs.readFileSync(filename,'utf8');
  assert(html.includes('id="orderHistoryEditsTab"'));assert(html.includes('BrochOrderAuditHistory.mount'));
  assert(html.includes('if(historyAuditView&&historyAuditView.isActive())return;'));
  assert(html.includes('if(historyAuditView)historyAuditView.remove(e.id)'));
  assert(!html.includes("cxButton('Order edit log',emOrderEdits"));
  assert(!html.includes('function emOrderEditDetail'));
  const archive=html.slice(html.indexOf('function historySnapshot('),html.indexOf('function historyCache('));
  assert(!archive.includes('editLog'));
 }
 console.log('PASS: Order History tab, live and Trash rows, on-demand values, search, close, deletion during in-flight read, fresh filtering, offline state, no Admin duplicate and no permanent log copy.');
})().catch(e=>{console.error(e);process.exitCode=1});
