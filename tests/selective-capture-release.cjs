const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{webcrypto}=require('node:crypto');
const H=fs.readFileSync('assets/customer-history.js','utf8'),I=fs.readFileSync('assets/customer-identity.js','utf8');
const invoice=(no,cust,extra={})=>({no,at:1,total:0,data:{no,cust,items:[{desc:'Sample',qty:1,price:10}],...extra}});
const good=invoice('INV-GOOD',{name:'Fictional Nora',phone:'9565550141',email:'nora@example.invalid'});
const oldNo=invoice('INV-NOPHONE',{name:'Fictional Incomplete'});
const noName=invoice('INV-NONAME',{phone:'9565550142'});
const quoteInv=invoice('INV-QUOTE',{name:'Quote Prospect',phone:'9565550143'},{isQuote:true});
const quoteLinked=invoice('INV-QUOTE-LINKED',{name:'Quote Linked',phone:'9565550144'},{orderId:'quote-pending'});
const sharedA=invoice('INV-SHARED-A',{company:'Fictional Studio A',phone:'9565550145'});
const sharedB=invoice('INV-SHARED-B',{company:'Fictional Studio B',phone:'9565550145'});
const company=invoice('INV-COMPANY',{company:'Fictional Shop',email:'shop@example.invalid'});
const quotes=[{id:'quote-pending',source:'quote',isQuote:true,title:'Quote',custName:'Quote Prospect',custPhone:'9565550143'},{id:'quote-accepted',source:'quote',isQuote:false,quoteAcceptedAt:3,title:'Accepted quote',custName:'Fictional Accepted',custPhone:'9565550146'},{id:'oldtitle',title:'Benitos shirts',custName:'Benitos shirts',custPhone:'9565550147',titleSeparated:true}];
const copy=x=>JSON.parse(JSON.stringify(x));
function session(file,opts={}){
 const html=fs.readFileSync(file,'utf8'),files=new Map(),local=new Map();
 let failContact=false,failInvoice=false,failOrder=false,uploads=0;
 const invoices=[good,oldNo,noName,quoteInv,quoteLinked,sharedA,sharedB,company];
 files.set('_invoices/invoices.json',JSON.stringify({v:1,invoices}));
 files.set('_orders/orders.json',JSON.stringify({orders:quotes}));
 const storage={
  async list(dir,opts){if(failContact&&dir.includes('customer'))return {error:{statusCode:503}};return {data:[...files.keys()].filter(x=>x.startsWith(dir+'/')&&!x.slice(dir.length+1).includes('/')).map(x=>({name:x.split('/').pop()})).filter(x=>!opts?.search||x.name.includes(opts.search))};},
  async download(key){key=key.split('?')[0];if(failInvoice&&key.startsWith('_invoices')||failOrder&&key.startsWith('_orders'))return {error:{statusCode:503}};return files.has(key)?{data:new Blob([files.get(key)])}:{error:{statusCode:404,message:'Object not found'}};},
  async upload(key,blob,opt){uploads++;if(files.has(key)&&opt?.upsert===false)return {error:{statusCode:409}};files.set(key,await blob.text());return {};},
  async remove(keys){keys.forEach(k=>files.delete(k));return {};}
 };
 const c={console,crypto:webcrypto,TextEncoder,Blob,Uint8Array,Date,Promise,Map,Set,Object,Array,Number,String,JSON,Math,
 localStorage:{getItem:k=>local.get(k)||null,setItem:(k,v)=>local.set(k,v)},
 window:{addEventListener(){}},setTimeout:()=>1,clearTimeout(){},setInterval(){},sb:{storage:{from:()=>storage}},BUCKET:'files',ORDERS_FILE:'_orders/orders.json',
 state:{orders:copy(quotes)},getOrder:id=>c.state.orders.find(o=>o.id===id),editing:null,ivm:null,ivmLS:(k,v)=>v===undefined?local.get(k)||null:local.set(k,v),
 IVM_RECENT:'invoices',ivmTotals:x=>({total:0}),ivmHasContent:()=>true,ivmRecentHTML:()=>'',ivmItemHas:()=>true,
 $:()=>null,toast(){},persist(){},livePersist(){},render(){},appConfirm:async()=>true,_deletedIds:{},_orderLife:{},_lifePending:{},historyRecords:{},
 orderIsEmpty:o=>!o.title,autoTitle:o=>o.title,_freshness:o=>o.updatedAt||0};
 vm.createContext(c);vm.runInContext(H,c);vm.runInContext(I,c);
 vm.runInContext(html.slice(html.indexOf('  // CUSTOMER WORKSPACE V2'),html.indexOf('  // END CUSTOMER WORKSPACE V2')),c);
 vm.runInContext(html.slice(html.indexOf("  var IVM_CLOUD_FILE="),html.indexOf("  function ivmPrices()")),c);
 vm.runInContext(html.slice(html.indexOf('  function hySuspectIdentity('),html.indexOf('  function hySource(')),c);
 c.cxPaint=()=>{};c.chPrune=async()=>{};c.chScan=()=>{};c.chInvoice=()=>{};c.ivmCloudStatus=()=>{};
 return {c,files,storage,failInvoice:b=>failInvoice=b,failOrder:b=>failOrder=b,failContact:b=>failContact=b,uploads:()=>uploads};
}
(async()=>{
 for(const file of ['orders.html','office.html']){
  const env=session(file),c=env.c;
  env.failContact(true);await c.cxCapturePass();assert.equal(c.cxList().length,0,'Customer read failure blocks auto capture');
  env.failContact(false);env.failInvoice(true);env.failOrder(true);await c.cxCapturePass();assert.equal(c.cxList().length,0,'Source read failures block auto capture');
  env.failInvoice(false);env.failOrder(false);await c.cxCapturePass();
  assert(c.cxForInvoice(good.data));assert(c.cxForInvoice(company.data));assert(c.cxForOrder(quotes[1]));
  for(const x of [oldNo,noName,quoteInv,quoteLinked,sharedA,sharedB])assert.equal(c.cxForInvoice(x.data),null);
  assert.equal(c.cxForOrder(quotes[0]),null);assert.equal(c.cxForOrder(quotes[2]),null);
  assert.deepEqual(Array.from(c.hyContactCandidates(),x=>x.sourceId).sort(),['INV-SHARED-A','INV-SHARED-B']);
  const count=c.cxList().length;await c.cxCapturePass();assert.equal(c.cxList().length,count);
  let p=c.cxForInvoice(good.data);c.cxLink('invoice',good.no,'',true);await c.cxSync(false);await c.cxCapturePass();assert.equal(c.cxForInvoice(good.data),null,'Explicit unlink is respected');
  p=c.cxForInvoice(company.data);c.cxWrite(p.id,{deletedAt:Date.now()},p);await c.cxSync(false);await c.cxCapturePass();assert.equal(c.cxForInvoice(company.data),null,'Deleted profile is not recreated');
  assert(!c.hyContactCandidates().some(x=>x.sourceId===company.no));
  const invoices=Array.from({length:650},(_,i)=>invoice('INV-'+i,{name:'Archived'}));
  assert.equal(c.ivmMergeLists(invoices).length,650,'All active invoices retained');
  env.files.set('_invoices/invoices.json',JSON.stringify({v:1,invoices}));await c.ivmCloudInit();
  c._ivmCloudPending=[invoice('INV-NEW',{name:'Fictional Customer'})];env.failInvoice(true);let writes=env.uploads();
  assert.equal(await c.ivmCloudPush(),false);assert.equal(env.uploads(),writes,'Failed read cannot trigger an upload');
  assert.equal(c._ivmCloudPending.length,1,'Pending invoice remains available');
  env.failInvoice(false);assert.equal(await c.ivmCloudPush(),true);assert.equal(JSON.parse(env.files.get('_invoices/invoices.json')).invoices.length,651);
  env.files.set('_invoices/invoices.json','{"unexpected":"format"}');c._ivmCloudPending=[invoice('INV-ANOTHER',{name:'Fictional'})];writes=env.uploads();assert.equal(await c.ivmCloudPush(),false);assert.equal(env.uploads(),writes,'Malformed source cannot be overwritten');
  console.log('PASS '+file+': exact release capture, quote exclusion, incomplete records, shared phone, delete/unlink, failure guard, >500 invoices and retry');
 }
})().catch(e=>{console.error(e);process.exitCode=1});
