const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const events={},docEvents={},timers=new Map(),calls=[];let next=0;
const button={listeners:{},attrs:{},classList:{add(){},remove(){}},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){(this.listeners[k]||=[]).push(fn);}};
const document={hidden:false,addEventListener(k,fn){(docEvents[k]||=[]).push(fn);}};
const window={addEventListener(k,fn){events[k]=fn;}};
const c={document,window,setTimeout(fn,ms){assert.equal(ms,650);timers.set(++next,fn);return next;},clearTimeout:id=>timers.delete(id)};
vm.createContext(c);vm.runInContext(fs.readFileSync('assets/orders-tab.js','utf8'),c);
window.BrochOrdersTab.mount(button,()=>calls.push('orders'),()=>calls.push('trash'));
window.BrochOrdersTab.mount(button,()=>calls.push('duplicate'),()=>calls.push('duplicate'));
function send(type,props={}){let prevented=false,stopped=false;const e={button:0,isPrimary:true,pointerId:1,clientX:10,clientY:10,detail:1,preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;},...props};(button.listeners[type]||[]).forEach(fn=>fn(e));return {prevented,stopped};}
function fire(){const pending=[...timers.values()];timers.clear();pending.forEach(fn=>fn());}
send('pointerdown');send('pointerup');fire();send('click');assert.deepEqual(calls.splice(0),['orders'],'Tap opens Orders once');
send('pointerdown');fire();send('pointerup');const click=send('click');assert(click.prevented&&click.stopped);assert.deepEqual(calls.splice(0),['trash'],'Release click cannot return to the board');
send('pointerdown');send('pointermove',{clientX:21});fire();send('pointerup');send('click');assert.equal(calls.length,0,'Movement cancels hold and its click');
for(const type of ['pointerleave','pointercancel','lostpointercapture','blur']){send('pointerdown');send(type);fire();assert.equal(calls.length,0,type+' cancels hold');}
send('pointerdown');docEvents.scroll[0]();fire();assert.equal(calls.length,0);
send('pointerdown');document.hidden=true;docEvents.visibilitychange[0]();fire();assert.equal(calls.length,0);document.hidden=false;
send('pointerdown');events.blur();fire();assert.equal(calls.length,0);
send('pointerdown',{button:2});fire();assert.equal(calls.length,0);
send('pointerdown',{isPrimary:false});fire();assert.equal(calls.length,0);
for(const key of ['Enter',' ']){send('keydown',{key});send('keyup',{key});fire();assert.deepEqual(calls.splice(0),['orders']);send('keydown',{key});send('keydown',{key,repeat:true});fire();send('keyup',{key});assert.deepEqual(calls.splice(0),['trash']);}
send('keydown',{key:'F10',shiftKey:true});assert.deepEqual(calls.splice(0),['trash']);send('click',{detail:0});assert.deepEqual(calls.splice(0),['orders'],'Assistive click keeps normal Orders access');
for(const file of ['orders.html','office.html']){const s=fs.readFileSync(file,'utf8');assert(!s.includes('id="navTrash"'),file+' must have no Trash button');assert(!s.includes("$('navTrash')"));assert(s.includes('BrochOrdersTab.mount('));assert(s.includes('/assets/orders-tab.js'));}
const orders=fs.readFileSync('orders.html','utf8');assert(!orders.includes('orderSearch'));assert(!orders.includes('.order-search'));assert(orders.includes("location.hash==='#trash'?'trash':'board'"));assert(orders.includes("goView('trash');"));assert(orders.includes('id="orderHistoryOpen"'),'Keep Order History inside Trash');
assert(fs.readFileSync('office.html','utf8').includes("window.location.href='/orders#trash'"));
console.log('PASS: Orders tap/650ms hold, release-click suppression, movement/scroll/leave/blur cancellation, keyboard and assistive access; search and Trash buttons removed, Office routes hold to Orders Trash. No record changes.');
