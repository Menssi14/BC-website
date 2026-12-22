import {appendCloudOrder} from './order-intake.js';
const MAX_BYTES=3_000_000;
const string=(v,max)=>typeof v==='string'&&v.length<=max?v:null;
function imageRef(x){
  return typeof x==='string'&&x.length<=MAX_BYTES&&(
    /^_orders\/art\/[a-zA-Z0-9_.-]{1,180}$/.test(x) ||
    /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[a-zA-Z0-9+/=]+$/.test(x) ||
    /^https:\/\/[^\s]+$/.test(x)
  );
}
export function normalizePickup(input,now=Date.now()){
  if(!input||typeof input!=='object'||Buffer.byteLength(JSON.stringify(input))>MAX_BYTES)throw Error('Order is too large.');
  const {id,phone,email,amountCents,paymentMethod,body,items,images,artwork}=input;
  if(!/^o[a-z0-9-]{8,80}$/i.test(id||'')||!/^\d{10}$/.test(phone||'')||
      typeof email!=='string'||email.length>254||email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||
      !Number.isSafeInteger(amountCents)||amountCents<1||amountCents>100000000||
      !['person','cashapp','zelle'].includes(paymentMethod)||string(body,24000)===null||
      !Array.isArray(items)||items.length>2000||!Array.isArray(images)||images.length>6||!images.every(imageRef)||
      !Array.isArray(artwork)||artwork.length>4)throw Error('Invalid pickup order.');
  const cleanItems=items.map(it=>{
    if(!it||typeof it!=='object')throw Error('Invalid item.');
    const result={};
    for(const k of ['size','color','surface','material','placement','name']){
      const value=string(it[k]??'',120);if(value===null)throw Error('Invalid item details.');
      result[k]=value;
    }
    return result;
  });
  const cleanArtwork=artwork.map(a=>{
    if(!a||typeof a!=='object')throw Error('Invalid artwork.');
    const filename=string(a.filename??'',220),mime=string(a.mime??'',100);
    if(filename===null||mime===null)throw Error('Invalid artwork details.');
    const asset={filename,mime};
    if(Number.isSafeInteger(a.bytes)&&a.bytes>=0)asset.bytes=a.bytes;
    if(Number.isInteger(a.imageIndex)&&a.imageIndex>=0&&a.imageIndex<images.length)asset.imageIndex=a.imageIndex;
    else if(imageRef(a.ref))asset.ref=a.ref;
    else throw Error('Missing artwork reference.');
    return asset;
  });
  const phonePretty='('+phone.slice(0,3)+') '+phone.slice(3,6)+'-'+phone.slice(6);
  return {
    id,type:input.type==='DTF'?'DTF':'NOTE',title:'🏬 Website order · '+phonePretty,custName:'',
    customerId:'',custPhone:phone,custEmail:email,contact:phone,body,urgency:'asap',
    designReady:false,stage:'New',payStatus:'unpaid',payLocked:false,
    balanceDue:(amountCents/100).toFixed(2),fulfillment:'pickup',items:cleanItems,
    images,artwork:cleanArtwork,due:'',duePreset:'',trashed:false,trashedAt:null,
    source:'online',paidCents:0,paymentId:'',receipt:'',customerEmail:email,createdAt:now,updatedAt:now
  };
}
export async function pickupOrderHandler(req,res,{append=appendCloudOrder}={}){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).json({ok:false,error:'Method not allowed.'});
  const origin=req.headers?.origin, host=req.headers?.host;
  if(origin&&origin!=='https://'+host)return res.status(403).json({ok:false,error:'Invalid origin.'});
  let order;
  try{order=normalizePickup(req.body?.order);}catch{return res.status(400).json({ok:false,error:'Invalid or oversized pickup order. No order submitted.'});}
  try{await append(order);return res.status(200).json({ok:true,orderId:order.id});}
  catch{return res.status(503).json({ok:false,error:'Order could not be confirmed. Retry the same checkout.'});}
}
