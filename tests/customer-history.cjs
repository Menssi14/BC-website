const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const source=fs.readFileSync('assets/customer-history.js','utf8');
const sandbox={module:{exports:{}},TextEncoder,Uint8Array};vm.runInNewContext(source,sandbox);
const H=sandbox.module.exports,DAY=86400000,now=1800000000000;
const person='customer-12345678';
const order={kind:'order',id:'order-12345678',customerId:person,title:'Benito’s shirts',stage:'New',revision:now,createdAt:now-1000};
const events={};
async function add(row,at=now){const e=await H.plan(row,events,at,webcrypto);if(e)events[e.eid]=e;return e;}
function integration(initial={}){
 const html=fs.readFileSync('office.html','utf8'),cloud=new Map(),state={orders:[]};
 let saved='',fail=false,removeFail=false,downloads=0;
 const storage={
  async list(){return {data:[...cloud.keys()].map(path=>({name:path.split('/').pop()}))};},
  async upload(path,blob){if(fail)return {error:{statusCode:503}};if(cloud.has(path))return {error:{statusCode:409}};cloud.set(path,await blob.text());return {};},
  async download(path){downloads++;return cloud.has(path)?{data:{text:async()=>cloud.get(path)}}:{error:{statusCode:404}};},
  async remove(paths){if(removeFail)return {error:{statusCode:503}};paths.forEach(p=>cloud.delete(p));return {data:[]};}
 };
 const c={BrochCustomerHistory:H,crypto:webcrypto,TextEncoder,Blob,Date,Promise,Object,Set,Map,Number,JSON,
  cxEvents:initial.events||{},cxPending:initial.pending||{},cxBusy:null,cxStatus:'',CX_DIR:'_customers/events-v2',cxLinks:{},
  cxResolve:id=>id?{id,name:'Customer'}:null,cxConfirmedPerson:()=>null,cxForOrder:o=>o.customerId?{id:o.customerId}:null,
  cxForInvoice:x=>x.customerId?{id:x.customerId}:null,cxRebuild(){},cxPaint(){},
  cxCache(){saved=JSON.stringify({events:c.cxEvents,pending:c.cxPending});return true;},
  sb:{storage:{from:()=>storage}},BUCKET:'files',setTimeout:()=>1,clearTimeout(){},
  state,orderIsEmpty:o=>!o.title,autoTitle:o=>o.title,_freshness:o=>Math.max(o.updatedAt||0,o.createdAt||0),
  _lifePending:{},_orderLife:{},_deletedIds:{},historyRecords:{},_ivmCloud:[],_ivmCloudPending:[],
  ivmLocalRecent:()=>[],ivmMergeLists:(...lists)=>lists.flat(),ivmItemHas:i=>!!i.desc,
  ivmTotals:x=>({total:x.total||0,paid:x.paid||0})};
 vm.createContext(c);
 const shared=html.slice(html.indexOf('  // Customer history: shared immutable'),html.indexOf('  // END CUSTOMER WORKSPACE V2'));
 vm.runInContext(shared,c);
 vm.runInContext(html.slice(html.indexOf('  async function cxSync(read){'),html.indexOf('  function cxEl(')),c);
 return {c,cloud,state,storage,setFail:x=>fail=x,setRemoveFail:x=>removeFail=x,saved:()=>saved,downloads:()=>downloads};
}
(async()=>{
 const first=await add({...order,images:['PRIVATE_IMAGE'],body:'PRIVATE_NOTES',email:'PRIVATE_EMAIL'});
 assert(H.valid(first));assert.equal(first.customerId,'','History is a record log, not a guessed customer assignment');assert.equal(first.patch.history.summary,'Order on file · New');
 assert(!JSON.stringify(first).includes('PRIVATE_'),'No photos, notes, contact details or arbitrary fields in history');
 assert.equal(await add({...order,title:'Renamed order',revision:now+1}),null,'No routine edit noise');
 const stage=await add({...order,stage:'Production',revision:now+2},now+2);
 assert.equal(stage.patch.history.summary,'Moved to Production');
 assert.equal(await add({...order,stage:'New',revision:now-1}),null,'Stale clients cannot invent backwards transitions');
 const copy=await H.plan({...order,stage:'Production',revision:now+2},{},now+999,webcrypto);
 assert.equal(copy.eid,stage.eid,'Two devices share the source-state event ID');
 assert.equal(await add({...order,stage:'Production',revision:now+2}),null);
 assert.equal((await add({...order,trashed:true,revision:now+3},now+3)).patch.history.summary,'Moved to Trash');
 assert.equal((await add({...order,trashed:false,revision:now+4},now+4)).patch.history.summary,'Restored to orders');
 const cleared=await add({...order,trashed:true,deleted:true,revision:now+5},now+5);
 assert.match(cleared.patch.history.summary,/summary kept/);
 const bill={kind:'invoice',id:'INV-1',title:'INV-1',customerId:person,total:10825,paid:5000,revision:now};
 await add(bill);assert.equal((await add({...bill,paid:10825,revision:now+6},now+6)).patch.history.summary,'Paid amount updated on invoice');
 const deletedBill=await add({...bill,total:0,paid:0,deleted:true,revision:now+7},now+7);
 assert.equal(deletedBill.patch.history.total,10825);assert.equal(deletedBill.patch.history.paid,10825);
 assert.equal(H.photosAvailable({images:['photo']},now),true);
 assert.equal(H.photosAvailable({trashed:true,trashedAt:now-10*DAY+1},now),true);
 assert.equal(H.photosAvailable({trashed:true,trashedAt:now-10*DAY},now),false);
 assert.equal(H.photosAvailable({trashed:true,trashedAt:0},now),false);
 assert.equal(H.photosAvailable({deleted:true},now),false);
 const message={v:2,eid:'message-12345678',customerId:person,at:now-90*DAY,patch:{activity:'Text accepted by gateway'}};
 assert(H.expiredMessage(message,now));assert(!H.expiredMessage({...message,at:message.at+1},now));
 assert(!H.expiredMessage({...message,patch:{activity:'Sent',name:'Keep identity'}},now));
 assert(!H.expiredMessage(first,now+365*DAY),'Milestones never expire with message status');
 let owner=person;const page=H.page(events,person,()=>owner,2);
 assert.equal(page.records.length,2);assert(page.next);assert.equal(H.page(events,person,()=>owner,2,page.next).records.length,2);
 owner='other';assert.equal(H.page(events,person,()=>owner,40).records.length,0,'Reassignment cannot expose another customer’s history');
 owner='';assert.equal(H.page(events,person,()=>owner,40).records.length,0,'Explicit unlink is respected');
 owner=person;const merged=Object.assign({},events,{[copy.eid+'x']:{...copy,eid:'ch-'+'0'.repeat(64)}});
 assert.equal(H.page(merged,person,()=>owner,100).records.length,H.page(events,person,()=>owner,100).records.length,'Merging identities does not repeat the same revision');
 const app=integration();await app.c.cxSync(true);app.setFail(true);
 app.state.orders.push({id:order.id,customerId:person,title:order.title,stage:'New',updatedAt:now,createdAt:now});
 app.c.chScan();await app.c.chJob;await app.c.cxSync(false);
 assert.equal(Object.keys(app.c.cxPending).length,1,'Failed uploads stay queued');
 const persisted=JSON.parse(app.saved());assert.equal(Object.keys(persisted.pending).length,1,'Offline changes survive reload');
 const resumed=integration(persisted);await resumed.c.cxSync(true);assert.equal(Object.keys(resumed.c.cxPending).length,0);
 assert.equal(resumed.cloud.size,1);const before=resumed.cloud.size;await resumed.c.chFlush();assert.equal(resumed.cloud.size,before,'Retry does not duplicate');
 // A second device must read back the immutable winner after a duplicate upload.
 const duplicate=integration({events:{[copy.eid]:copy},pending:{[copy.eid]:copy}});
 duplicate.cloud.set('_customers/events-v2/'+copy.eid+'.json',JSON.stringify(stage));
 await duplicate.c.cxSync(true);assert.equal(duplicate.c.cxEvents[copy.eid].patch.history.summary,'Moved to Production');
 assert(duplicate.downloads()>0);assert.equal(Object.keys(duplicate.c.cxPending).length,0);
 const bad=integration({events:{[copy.eid]:copy},pending:{[copy.eid]:copy}});
 bad.cloud.set('_customers/events-v2/'+copy.eid+'.json',JSON.stringify({...stage,patch:{history:{...stage.patch.history,id:'WRONG'}}}));
 await bad.c.cxSync(true);assert(bad.c.cxPending[copy.eid],'Conflicting content never acknowledged');
 message.at=Date.now()-90*DAY;
 resumed.c.cxEvents[message.eid]=message;resumed.cloud.set('_customers/events-v2/'+message.eid+'.json',JSON.stringify(message));
 await resumed.c.chPrune(resumed.storage);assert(!resumed.c.cxEvents[message.eid]);assert(!resumed.cloud.has('_customers/events-v2/'+message.eid+'.json'));
 assert.equal(resumed.cloud.size,1,'Cleanup preserves order summaries');
 const pruneFailure=integration({events:{[message.eid]:message,[first.eid]:first},pending:{[first.eid]:first}});pruneFailure.setRemoveFail(true);
 await pruneFailure.c.cxSync(false);assert(pruneFailure.cloud.has('_customers/events-v2/'+first.eid+'.json'),'Cleanup failure does not block customer writes');assert(pruneFailure.c.chCleanupPending);
 app.c._lifePending.delete={action:'delete'};await assert.rejects(app.c.chFlush(),/history sync pending/,'Cleanup waits for summary acknowledgement');
 for(const file of ['office.html','orders.html']){
  const html=fs.readFileSync(file,'utf8');assert(html.includes("[['overview','Details'],['orders','Orders'],['invoices','Invoices'],['history','History']]"));
  assert(html.includes("lifeAction(o.id,'delete',o)"));assert(html.includes("lifeAction(id,'delete',rm)"));
  assert(html.includes('historyFlush().then(chFlush).then(lifeFlushJournal)'));assert(html.includes('/assets/customer-history.js'));
 }
 const {WORKSPACE_CONTRACT}=await import('../lib/broch-ai.js');
 assert(WORKSPACE_CONTRACT.tools.some(t=>t.name==='get_customer_history'));
 assert(!WORKSPACE_CONTRACT.actions.some(a=>a.includes('history')),'History is read-only for AI');
 console.log('PASS: metadata-only milestones, cross-device deduplication, merge/unlink isolation, photo expiry boundaries, 90-day status deletion, offline/reload/retry, conflict verification, retention failure isolation, cleanup safety and AI read contract. No live data or messages used.');
})().catch(e=>{console.error(e);process.exitCode=1;});
