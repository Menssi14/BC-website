import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {webcrypto,randomUUID,createHash} from 'node:crypto';
import {appendCloudOrder,readProtectedOrderManifest} from '../lib/order-intake.js';
import {normalizePickup,pickupOrderHandler} from '../lib/pickup-order.js';

const input={id:'o123456789-test',phone:'5550100123',email:'fictional@example.invalid',amountCents:1500,paymentMethod:'cashapp',body:'Fictional shirt',type:'DTF',items:[{size:'M',surface:'Shirt'}],images:['_orders/art/test.png'],artwork:[{filename:'test.png',mime:'image/png',imageIndex:0}],customerId:'bad',stage:'Done',payStatus:'paid',paidCents:1500};
const canonical=normalizePickup(input,1000);
assert.equal(canonical.customerId,'');assert.equal(canonical.custName,'');assert.equal(canonical.stage,'New');assert.equal(canonical.payStatus,'unpaid');assert.equal(canonical.paidCents,0);
assert.equal(canonical.artwork[0].imageIndex,0);
for(const patch of [{phone:'bad'},{amountCents:-5},{images:['javascript:alert(1)']},{paymentMethod:'card'},{artwork:[{filename:'missing.png'}]}])assert.throws(()=>normalizePickup({...input,...patch}));
const res=()=>({setHeader(){},status(x){this.code=x;return this;},json(x){this.data=x;return this;}});
let appended=[];
let r=res();await pickupOrderHandler({method:'POST',headers:{origin:'https://example.invalid',host:'example.invalid'},body:{order:input}},r,{append:async o=>appended.push(o)});
assert.equal(r.code,200);assert.equal(appended.length,1);assert.equal(appended[0].payStatus,'unpaid');
r=res();await pickupOrderHandler({method:'POST',headers:{origin:'https://evil.invalid',host:'example.invalid'},body:{order:input}},r,{append:async()=>assert.fail('invalid origin')});assert.equal(r.code,403);
r=res();await pickupOrderHandler({method:'POST',headers:{},body:{order:input}},r,{append:async()=>{throw Error('offline');}});assert.equal(r.code,503);

const base='https://fictional.invalid';
const env={BROCH_RECORDS_MODE:'legacy',SUPABASE_URL:base,SUPABASE_KEY:'test-only'};
let doc={v:11,orders:[{id:'old'}],daily:{preserve:true},inv:{a:1}},writes=0,readFailure=false;
const transport=async (url,opt)=>{
  assert(url.startsWith(base));
  if(opt.method==='POST'){writes++;doc=JSON.parse(opt.body);return {ok:true};}
  if(readFailure)return {ok:false,status:503,json:async()=>({})};
  return {ok:true,json:async()=>structuredClone(doc)};
};
assert(await appendCloudOrder(canonical,{env,fetcher:transport}));assert.equal(writes,1);assert.equal(doc.orders.length,2);assert.equal(doc.daily.preserve,true);
assert(await appendCloudOrder(canonical,{env,fetcher:transport}));assert.equal(writes,1);
readFailure=true;await assert.rejects(appendCloudOrder({...canonical,id:'new'},{env,fetcher:transport}));assert.equal(writes,1);
let dbCalls=0;
const dbEnv={...env,BROCH_RECORDS_MODE:'database',BROCH_DB_SERVICE_KEY:'sb_secret_test_only'};
const db=async(url,opt)=>{
  dbCalls++;assert(url.endsWith('/rest/v1/rpc/bc_workspace_document'));
  assert.equal(opt.headers.Authorization,undefined);
  const b=JSON.parse(opt.body);assert.equal(b.p_action,'appendOrder');assert.equal(b.p_body.customerId,'');
  return {ok:true,json:async()=>({revision:2})};
};
assert(await appendCloudOrder({...canonical,customerId:'forged'},{env:dbEnv,fetcher:db}));assert.equal(dbCalls,1);
await assert.rejects(appendCloudOrder(canonical,{env:dbEnv,fetcher:async url=>{assert(url.includes('/rpc/'));return {ok:false};}}));
await assert.rejects(appendCloudOrder(canonical,{env:{...env,BROCH_RECORDS_MODE:''},fetcher:async()=>assert.fail('unknown mode must not write')}));
const refs=await readProtectedOrderManifest({env:dbEnv,fetcher:async(url,opt)=>{
  assert(url.includes('/rpc/'));assert.equal(JSON.parse(opt.body).p_action,'read');
  return {ok:true,json:async()=>({revision:2,body:{orders:[canonical]}})};
}});
assert.equal(refs.parsed.orders[0].images[0],canonical.images[0]);
await assert.rejects(readProtectedOrderManifest({env:dbEnv,fetcher:async()=>({ok:true,json:async()=>({missing:true,revision:0})})}));
assert(fs.readFileSync('api/minio-file.js','utf8').includes("if(process.env.BROCH_RECORDS_MODE==='database')return readProtectedOrderManifest()"));

// Exercise actual website pickup function. No network or NAS calls are real.
const source=fs.readFileSync('store.html','utf8');
assert(source.includes('<script src="/assets/store-library.js"></script>'));
assert(source.includes('placeUnpaidOrder(phone); return;'));
const asset=fs.readFileSync('assets/store-library.js','utf8');
const memory=new Map(),attempts=[],elements={'co-pay-btn':{},'co-status':{},'co-email':{value:'fictional@example.invalid'}};
let failed=true,shown=0,emailCount=0;
const events={};const browser={crypto:webcrypto,TextEncoder,Date,JSON,console:{error(){}},sessionStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},
  $:id=>elements[id],payMethod:'cashapp',cart:[{id:'fictional'}],checkoutTotals:()=>({total:15}),fmt:x=>'$'+x,cartItemsText:()=> 'Fictional shirt',
  builtOriginals:()=>[{filename:'a.png',mime:'image/png',dataUrl:'data:image/png;base64,AA=='}],builtMockups:()=>['data:image/png;base64,AQ=='],
  dropStashImages:async list=>list.map((_,i)=>'_orders/art/test'+i+'.png'),dropOrderType:()=> 'DTF',hasDtfInCart:()=>true,dropOrderItems:()=>[{size:'M'}],
  PAYMENT_ENDPOINT:'/api/pay',coTotalCents:1500,sendDtfOrderEmails:async()=>{emailCount++;return true;},showPickupSuccess:()=>shown++,showDtfEmailWarning(){},refreshCheckout(){},
  fetch:async(url,opt)=>{assert.equal(url,'/api/pay');const b=JSON.parse(opt.body);attempts.push(b);assert.equal(b.action,'recordPickup');return {ok:!failed,json:async()=>({ok:!failed,orderId:b.order.id})};}};
browser.window=browser;browser.document={readyState:'loading',addEventListener:(name,fn)=>events[name]=fn};browser.addEventListener=(name,fn)=>events[name]=fn;
vm.createContext(browser);vm.runInContext(asset,browser);
// The storefront declares its global classic-script handler after the asset.
vm.runInContext('function placeUnpaidOrder(){throw Error("legacy writer must not run");}',browser);
assert(events.DOMContentLoaded);events.DOMContentLoaded();
browser.submit=browser.placeUnpaidOrder;
await browser.submit('5550100123');assert.equal(shown,0);assert.equal(emailCount,0);
failed=false;await browser.submit('5550100123');assert.equal(shown,1);assert.equal(emailCount,1);
assert.equal(attempts[0].order.id,attempts[1].order.id);
assert.equal(attempts[0].order.artwork[0].dataUrl,undefined);
assert.equal(asset.includes("download('_orders/orders.json')"),false);
assert.equal(asset.includes("upload('_orders/orders.json'"),false);

// Execute the actual handlers with fictional provider results and mocked
// email/employee alerts. No real provider request, card or message is sent.
function loadHandler(path,context){
  let s=fs.readFileSync(path,'utf8').replace(/^import .*;\s*$/gm,'').replace(/export const config/g,'const config').replace(/export default async function handler/g,'async function handler');
  return vm.runInNewContext(s+'\nhandler',context);
}
let paymentStatus='COMPLETED',orderWrites=[],squareCalls=0,mail=[];
const common={console:{error(){}},Date,Math,Buffer,AbortSignal,randomUUID,createHash,
  nodemailer:{createTransport:()=>({sendMail:async m=>mail.push(m)})},
  stashOrderImages:async images=>images,appendCloudOrder:async o=>{orderWrites.push(o);return true;},pickupOrderHandler,
  process:{env:{SQUARE_ENV:'sandbox',GMAIL_USER:'shop@example.invalid',GMAIL_APP_PASSWORD:'mock',SQUARE_ACCESS_TOKEN:'mock',SQUARE_LOCATION_ID:'mock',BROCH_EMPLOYEE_SMS_KEY:'mock-only'}},
  fetch:async(url)=>{assert(url.includes('squareupsandbox.com'));squareCalls++;return {ok:true,json:async()=>({payment:{id:'square-fictional',status:paymentStatus}})};},
  sendText:async()=>assert.fail('real message not allowed')
};
const paid=loadHandler('api/pay.js',common);
r=res();await paid({method:'POST',body:{sourceId:'fake-source',amountCents:1500,phone:'5550100123'}},r);
assert.equal(r.code,200);assert.equal(squareCalls,1);assert.equal(orderWrites[0].paymentId,'square-fictional');assert.equal(orderWrites[0].customerId,'');assert.equal(orderWrites[0].custName,'');
paymentStatus='PENDING';r=res();await paid({method:'POST',body:{sourceId:'fake-source',amountCents:1500}},r);assert.equal(r.code,402);assert.equal(orderWrites.length,1);
const quote=loadHandler('api/quote.js',{...common,fetch:async()=>assert.fail('no provider request expected')});
r=res();await quote({method:'POST',headers:{},body:{name:'Fictional Customer',phone:'5550100123',message:'Fictional quote'}},r);
assert.equal(r.code,200);assert.equal(orderWrites[1].isQuote,true);assert.equal(orderWrites[1].customerId,'');
console.log('PASS: actual pickup, Square status, quote, stable retry ID, NAS references, legacy read guard, protected append and no fallback. All data/providers fictional.');
