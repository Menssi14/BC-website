const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const html=fs.readFileSync('office.html','utf8');
const cache=new Map(),messages=[],requests=[],drafts=[];
const c={console,crypto:webcrypto,AbortController,Promise,Date,Map,Set,JSON,Math,Object,Array,Number,String,
 localStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)},
 sessionStorage:{removeItem(){}},state:{orders:[]},$(){return {addEventListener(){}}},uid:()=>webcrypto.randomUUID(),
 saveNow(cb){cb(true)},render(){},clearTimeout(){},_saveTimer:null,hyManual:false,
 cxResolve:()=>null,cxLink(){throw Error('Must not link an unassigned order')},comboText:i=>[i.surface,i.size,i.color].filter(Boolean).join(' '),
 ixEl(){return {setAttribute(){},remove(){},append(){},textContent:''}},ixBtn(){return {}},
 baRoot:{hidden:false},baInput:{value:'',focus(){}},baFeed:{append(){}},hyDraftSave:(text,mode,state)=>{drafts.push({text,mode,state});return true},
 hyContextText:()=>'',hyFallback(){},getOrder:id=>c.state.orders.find(o=>o.id===id)};
vm.createContext(c);vm.runInContext(fs.readFileSync('assets/order-audit.js','utf8'),c);vm.runInContext(html.slice(html.indexOf('  // Broch Assistant.'),html.indexOf('  // End Broch Assistant.')),c);
c.baMode='order';c.baFresh.orders=true;c.baFresh.customers=false;
c.baPhotosPaint=()=>{};c.baBusyPaint=()=>{};c.baScroll=()=>{};c.baStopDictation=()=>{};
c.baMessage=(role,text)=>{messages.push({role,text});return {append(){}}};
c.baSetStatus=text=>messages.push({role:'status',text});
c.baRefresh=async()=>{};c.baInput={value:'',focus(){}};c.baRoot={hidden:false};c.baFeed={append(){}};
const prepared=(a)=>c.baPrepare({action:'create_order',...a});
(async()=>{
 let plan=prepared({orderType:'Printed',title:'School shirts',notes:'Design on front',customerId:'unverified',items:[{surface:'T-Shirt',quantity:12,color:'black'}],due:'next week'});
 assert(plan.details.some(x=>x.label==='Customer'&&x.after==='Unassigned'));
 assert(plan.details.some(x=>x.label==='Type'&&x.after.includes('READ')));
 let saved=await plan.execute();let record=c.getOrder(saved.orderId);
 assert.equal(record.customerId,'');assert.equal(record.type,'NOTE');assert(record.minimalist);assert(record.body.includes('12 × T-Shirt black'));assert(record.body.includes('Design on front'));assert(record.body.includes('next week'));assert.equal(record.due,'');
 plan=prepared({orderType:'Embroidery',title:'Caps',items:[{surface:'Cap',quantity:2,color:'blue'}]});
 saved=await plan.execute();record=c.getOrder(saved.orderId);assert.equal(record.type,'Embroidery');assert.equal(record.items.length,2);assert.equal(record.customerId,'');
 plan=prepared({notes:'Engrave a cup; customer will confirm details',name:'Fictional person',phone:'555-0100'});
 saved=await plan.execute();record=c.getOrder(saved.orderId);assert.equal(record.type,'NOTE');assert(record.body.includes('Fictional person'));assert(record.body.includes('555-0100'));assert.equal(record.custName,'');assert.equal(record.customerId,'');
 const toolCalls=[];
 c.baTool=async(call)=>{toolCalls.push(call);if(call.args.action==='create_order')return {saved:true,cloudSaved:true,orderId:'fictional-'+toolCalls.length,title:call.args.title};return {saved:false,cancelled:true};};
 let queue=[];
 c.fetch=async(_url,opt)=>{const request=JSON.parse(opt.body);requests.push(request);let next=queue.shift();assert(next,'Unexpected extra model call');return next;};
 const response=(status,body,retry)=>({ok:status===200,status,headers:{get:()=>retry||null},json:async()=>body});
 const create=title=>response(200,{content:{role:'model',parts:[{functionCall:{name:'propose_change',args:{action:'create_order',orderType:'NOTE',title,notes:'Fictional details'}}}]}});
 const textResponse=text=>response(200,{content:{role:'model',parts:[{text}]}});
 async function send(text){c.baInput.value=text;await c.baSendMessage();}
 queue=[create('First order')];await send('Make 12 black shirts');
 assert.equal(requests.length,1,'The saved review is terminal; no second credit');assert.equal(c.baHistory.length,0);assert.equal(c.baInput.value,'');assert.equal(c.baRecentOrder.title,'First order');
 assert(requests[0].contents[0].parts[0].text.includes('Leave customerId omitted by default'));
 queue=[create('Second order')];await send('Two cups');
 assert.equal(requests.length,2);assert.equal(c.baRecentOrder.title,'Second order');assert(requests[1].contents[0].parts[0].text.includes('First order'));
 queue=[response(502,{error:'Temporary unavailable',retryAfter:30})];await send('Three polos');
 assert.equal(c.baInput.value,'Three polos');assert.equal(c.baAiUntil,0);assert.equal(c.baHistory.length,0);
 queue=[create('Third order')];await send('Three embroidered polos');
 assert.equal(requests.length,4);assert.equal(c.baRecentOrder.title,'Third order');
 queue=[response(429,{error:'Rate limit'},'17')];await send('New request');
 assert(c.baAiUntil>Date.now());assert.equal(c.baInput.value,'New request');let count=requests.length;
 await send('Corrected request');assert.equal(requests.length,count,'Do not bypass the actual timed rate limit');
 c.baAiUntil=0;queue=[create('Fourth order')];await send('Corrected request');
 assert.equal(requests.length,count+1);assert.equal(c.baRecentOrder.title,'Fourth order');
 // A model which still proposes a contact cannot force the contact-creation review.
 queue=[response(200,{content:{role:'model',parts:[{functionCall:{name:'propose_change',args:{action:'create_customer',name:'No contact'}}}]} }),create('Independent order')];
 await send('Create an order from notes');
 assert.equal(toolCalls.some(x=>x.args.action==='create_customer'),false);
 assert.equal(c.baRecentOrder.title,'Independent order');
 // Ordinary conversation supports sequential turns with intact model history.
 c.baMode='ask';queue=[textResponse('Hello'),textResponse('Second answer')];await send('Hello');await send('Follow up');
 assert.equal(c.baHistory.length,4);assert.equal(c.baHistory[1].role,'model');assert.equal(c.baHistory[3].parts[0].text,'Second answer');
 // An interrupted tool exchange is discarded without resending any saved change.
 c.baMode='ask';queue=[response(200,{content:{role:'model',parts:[{functionCall:{name:'propose_change',args:{action:'create_order',orderType:'NOTE',title:'Confirmed',notes:'Known'}}}]} }),response(502,{error:'Server unavailable'})];
 await send('An order');assert.equal(c.baInput.value,'');assert.equal(c.baHistory.length,4);assert(messages.some(m=>m.text.includes('Send only what is still needed')));
 console.log('PASS: incomplete unassigned orders preserve notes, structured orders remain valid, one reviewed order per model call, repeated prompts, transient failure recovery, true cooldown, no customer creation, no replay of writes.');
})().catch(e=>{console.error(e);process.exitCode=1});
