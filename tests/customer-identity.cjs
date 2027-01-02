const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const html=fs.readFileSync('office.html','utf8'),cache=new Map();
let confirmations=0,allow=false;
const c={console,crypto:webcrypto,TextEncoder,Blob,Promise,Date,JSON,Math,Object,Array,String,Number,Set,Map,
 localStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v)},
 window:{addEventListener(){}},setTimeout:()=>1,clearTimeout(){},setInterval(){},
 state:{orders:[]},editing:null,persist(){},livePersist(){},render(){},_ivmCloud:[],_ivmCloudPending:[],
 ivmRecent:()=>[],autoTitle:o=>o.title,orderIsEmpty:o=>!o.title,_freshness:o=>o.updatedAt||0,
 appConfirm:async()=>{confirmations++;return allow;},_deletedIds:{},_orderLife:{},_lifePending:{},historyRecords:{},
 ivmLocalRecent:()=>[],ivmMergeLists:(...a)=>a.flat()};
vm.createContext(c);
for(const name of ['customer-history','customer-identity','order-audit'])vm.runInContext(fs.readFileSync('assets/'+name+'.js','utf8'),c);
vm.runInContext(html.slice(html.indexOf('  // CUSTOMER WORKSPACE V2'),html.indexOf('  // END CUSTOMER WORKSPACE V2')),c);
c.cxPaint=()=>{};c.cxSync=async()=>{};
vm.runInContext(html.slice(html.indexOf('  function hySuspectIdentity('),html.indexOf('  function hySource(')),c);
const customer=(id,name,company,phone,email)=>c.cxWrite(id,{source:'manual',name,company,phones:phone?[phone]:[],emails:email?[email]:[],aliases:[],addr:'',notes:''});
(async()=>{
 const cis=customer('customer-cis-123','Vanessa Moncayo','CIS','9565550101','cis@example.com');
 const david=customer('customer-david-123','David Perez','','9565550202','david@example.com');
 const record={id:'quote-david-123',source:'quote',title:'Quote · David Perez',custName:'David Perez',custPhone:'9565550101',custEmail:'',createdAt:Date.now(),updatedAt:Date.now(),images:[],items:[]};
 c.state.orders.push(record);
 // Reproduce the user's preview: one matching phone is insufficient evidence.
 c.hyAutoLinkOrders();assert.equal(c.cxForOrder(record),null);assert.equal(Object.keys(c.cxLinks).length,0);
 const legacy={v:2,eid:'legacy-link-123',customerId:cis.id,at:Date.now()+1,patch:{link:{kind:'order',recordId:record.id,customerId:cis.id}}};
 c.cxEvents[legacy.eid]=legacy;c.cxRebuild();
 assert.equal(c.cxForOrder(record),null,'Old journal links are quarantined');
 assert.equal(c.cxForOrder({...record,customerId:cis.id,customerProfile:{name:cis.name}}),null,'Raw customerId and copied profile are not proof');
 assert.equal(c.cxConfirmedPerson('order',record.id),null);
 const stale={...record,id:'stale-link-123',custPhone:'9565550202',custEmail:'david@example.com',customerId:cis.id};
 c.cxEvents['legacy-stale-123']={...legacy,eid:'legacy-stale-123',patch:{link:{kind:'order',recordId:stale.id,customerId:cis.id}}};c.cxRebuild();c.state.orders.push(stale);
 c.hyAutoLinkOrders();assert.equal(c.cxForOrder(stale),null,'A stale CIS link with David’s contact details is neither trusted nor guessed into a new assignment');

 const before=JSON.stringify(record);allow=false;
 assert.equal(await c.cxAttachOrder(record,david),false);assert.equal(JSON.stringify(record),before,'Cancelled conflict leaves source and assignment unchanged');
 assert.equal(c.cxForOrder(record),null);assert.equal(confirmations,1);
 allow=true;assert.equal(await c.cxAttachOrder(record,david),true);
 assert.equal(c.cxForOrder(record).id,david.id);assert.equal(c.cxForOrder(record).name,'David Perez');
 assert.equal(record.customerInput.name,'David Perez');assert.equal(record.customerInput.phones[0],'9565550101','Original supplied details retained for review');
 assert.equal(record.custPhone,'9565550202','Compatibility contact belongs to the explicitly selected person');
 assert.equal(c.cxProfiles[david.id].phones.length,1,'Order details never enrich or contaminate the contact');
 const meta=c.cxLinkMeta['order:'+record.id];assert.equal(meta.confirmed,true);assert.equal(meta.method,'staff');assert(meta.confirmationId);
 await c.cxAttachOrder(record,null);assert.equal(c.cxForOrder(record),null);assert.equal(record.customerInput.name,'David Perez');
 c.hyAutoLinkOrders();assert.equal(c.cxForOrder(record),null,'Deliberate unlink cannot be guessed back');
 const plain={id:'anonymous-order-123',title:'Shop samples',images:[],items:[],createdAt:Date.now(),updatedAt:Date.now()};
 assert.equal(c.cxForOrder(plain),null);c.state.orders.push(plain);c.chReady=true;c.chScan();await c.chJob;
 const log=Object.values(c.cxEvents).filter(c.BrochCustomerHistory.valid).find(e=>e.patch.history.id===plain.id);
 assert(log,'Unassigned orders retain independent milestones');assert.equal(log.customerId,'');assert.equal(log.patch.history.customerId,'');
 assert.equal(c.chOwner(log),'');assert.equal(c.chRead(cis.id,40).records.length,0,'Unverified orders never enter a customer timeline');
 assert.equal(c.chRead(david.id,40).records.length,0,'Unlinked records stay out of every customer');
 c.cxLink('order',plain.id,david.id,false);assert.equal(c.cxForOrder(plain),null,'Unreviewed writers cannot make an assignment');
 await c.cxAttachOrder(plain,david);assert.equal(c.cxForOrder(plain).id,david.id);
 assert(c.chRead(david.id,40).records.some(e=>e.id===plain.id),'Explicit assignment reveals the existing independent record');
 assert.equal(c.chRead(cis.id,40).records.length,0);
 const invoice={no:'INV-OLD',customerId:cis.id,cust:{name:'David Perez',company:'',phone:'9565550202',email:'david@example.com'},items:[{desc:'Shirts'}]};
 const count=c.cxList().length;assert.equal(c.cxSaveInvoiceCustomer(invoice),null);assert.equal(c.cxList().length,count,'Invoice saves do not synchronously create contacts; validated capture is separately tested');
 assert.equal(c.cxForInvoice(invoice),null,'A billing name or raw invoice customerId is not a relationship');
 c.cxLink('invoice',invoice.no,david.id,true);assert.equal(c.cxForInvoice(invoice).id,david.id);
 c.cxSaveInvoiceCustomer({...invoice,cust:{name:'Wrong Name',phone:'9565550999',email:'wrong@example.com'}});
 assert(!c.cxProfiles[david.id].phones.includes('9565550999'),'Invoice edits do not contaminate a confirmed contact');
 const conflict=c.BrochIdentity.conflicts({name:'David Perez',company:'',phones:['9565550101'],emails:['david@example.com']},david,c.cxList());assert(conflict.otherCustomer&&conflict.needsReview,'Split phone/email ownership needs review');
 const sameName=customer('customer-david-456','David Perez','','9565550303','other@example.com');
 c.hyAutoLinkOrders();assert.equal(c.cxForOrder({...plain,id:'name-only',custName:sameName.name}),null,'Identical names are never automatic matches');
 assert.equal(c.BrochIdentity.phone('5550101'),'','Unqualified local numbers cannot match contacts');
 assert.equal(c.BrochIdentity.phone('+1 (956) 555-0101'),'9565550101');
 assert.equal(c.BrochIdentity.email(' DAVID@example.com '),'david@example.com');
 // The Assistant can create a real unassigned order instead of inventing a contact.
 c.$=()=>({addEventListener(){}});
 vm.runInContext(html.slice(html.indexOf('  // Broch Assistant.'),html.indexOf('  // End Broch Assistant.')),c);
 c.baFresh.orders=true;c.baFresh.customers=false;c.uid=()=>webcrypto.randomUUID();c.saveNow=cb=>cb(true);c._saveTimer=null;
 c.getOrder=id=>c.state.orders.find(o=>o.id===id);c.stageList=()=>['New','Done'];
 const customersBefore=c.cxList().length;
 const anonymousPlan=c.baPrepare({action:'create_order',title:'Internal samples',orderType:'NOTE',notes:'Shop work, no customer'});
 assert(anonymousPlan.details.some(f=>f.label==='Customer'&&f.after==='Unassigned'));
 const created=await anonymousPlan.execute();const anonymousOrder=c.getOrder(created.orderId);
 assert.equal(anonymousOrder.customerId,'');assert.equal(c.cxForOrder(anonymousOrder),null);assert.equal(c.cxList().length,customersBefore);
 c.chScan();await c.chJob;const aiRead=c.baReadTool('get_record',{entity:'orders',id:anonymousOrder.id});
 assert.equal(aiRead.order.customerId,'');assert(aiRead.history.records.length,'AI can read independent history without a customer');
 const oldHistory={...log,eid:'ch-'+'a'.repeat(64),customerId:cis.id,patch:{history:{...log.patch.history,v:1,customerId:cis.id}}};
 assert(!c.BrochCustomerHistory.valid(oldHistory),'Previously captured unverified associations are excluded, not silently blessed');
 // Cached confirmations remain usable offline after a full rebuild.
 c.cxRebuild();assert.equal(c.cxForOrder(plain).id,david.id);
 for(const file of ['office.html','orders.html']){
  const s=fs.readFileSync(file,'utf8');assert(s.includes('/assets/customer-identity.js'));assert(s.includes("function hyAutoLinkOrders(){cxScheduleCapture();}"));
  assert(!s.includes("if(o.customerId)return cxResolve(o.customerId)"));assert(s.includes("Previous customer link needs confirmation"));
 }
 console.log('PASS: reproduced wrong-phone assignment; legacy/raw ID quarantine; explicit confirmation and cancel; immutable submitted details; no synchronous invoice enrichment; split-identity conflicts; name-only ambiguity; unassigned independent history; link/unlink isolation; offline confirmation rebuild. No live customer records changed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
