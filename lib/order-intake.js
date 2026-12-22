import {databaseHeaders} from './database-connection.js';

// Used by NAS cleanup, which must never decide that an artwork file is
// unreferenced using a stale legacy snapshot after switching storage.
export async function readProtectedOrderManifest({env=process.env,fetcher=fetch}={}){
  const base=env.SUPABASE_URL?.replace(/\/$/,''),key=env.BROCH_DB_SERVICE_KEY;
  if(env.BROCH_RECORDS_MODE!=='database'||!base||!key)throw Error('Protected records unavailable.');
  const response=await fetcher(base+'/rest/v1/rpc/bc_workspace_document',{
    method:'POST',headers:databaseHeaders(key),body:JSON.stringify({p_action:'read',p_document:'orders'}),
    signal:AbortSignal.timeout(8500)
  });
  if(!response.ok)throw Error('Protected records unavailable.');
  const data=await response.json();
  if(data?.missing||!Number.isSafeInteger(data?.revision)||data.revision<1||!Array.isArray(data?.body?.orders))
    throw Error('Protected orders incomplete.');
  return {parsed:data.body,txt:JSON.stringify(data.body)};
}

// All public entry points append unassigned orders; none can replace a board
// in database mode. Never fall back after a protected record request fails.
export async function appendCloudOrder(input, {env=process.env,fetcher=fetch}={}) {
  const mode=env.BROCH_RECORDS_MODE;
  const base=env.SUPABASE_URL?.replace(/\/$/,'');
  const key=mode==='database'?env.BROCH_DB_SERVICE_KEY:env.SUPABASE_KEY;
  if(!['legacy','database'].includes(mode)||!base||!key||typeof input?.id!=='string'||!input.id)
    throw Error('Order storage is not configured.');
  const order={...input,customerId:''};
  const headers={...databaseHeaders(key),'Cache-Control':'no-cache'};
  const call=(url,options={})=>fetcher(url,{...options,signal:AbortSignal.timeout(15000)});
  const same=o=>o.id===order.id||!!(order.paymentId&&o.paymentId===order.paymentId);
  if(mode==='database'){
    const response=await call(base+'/rest/v1/rpc/bc_workspace_document',{
      method:'POST',headers,body:JSON.stringify({p_action:'appendOrder',p_document:'orders',p_expected:null,p_body:order})
    });
    if(!response.ok)throw Error('Protected order append failed.');
    const result=await response.json();
    if(!result||result.missing||result.conflict||!Number.isSafeInteger(result.revision)||result.revision<1)
      throw Error('Protected order append could not be verified.');
    return true;
  }
  const url=base+'/storage/v1/object/files/_orders/orders.json';
  const read=async()=>{
    const r=await call(url+'?t='+Date.now(),{headers});
    if(r.ok){
      const doc=await r.json();
      if(!doc||!Array.isArray(doc.orders)||doc.orders.some(o=>!o||typeof o.id!=='string'))throw Error('Malformed order file.');
      return {doc,missing:false};
    }
    let detail={};try{detail=await r.json();}catch{}
    if(r.status!==404&&String(detail.statusCode)!=='404')throw Error('Could not read current orders.');
    const list=await call(base+'/storage/v1/object/list/files',{method:'POST',headers,
      body:JSON.stringify({prefix:'_orders',search:'orders.json',limit:100})});
    if(!list.ok)throw Error('Could not verify missing order file.');
    const files=await list.json();
    if(!Array.isArray(files)||files.some(f=>f?.name==='orders.json'))throw Error('Could not verify missing order file.');
    return {doc:{v:11,orders:[]},missing:true};
  };
  // The old shared object has no atomic compare-and-swap; this compatibility
  // branch preserves existing metadata and refuses to write after a failed read.
  for(let i=0;i<3;i++){
    const {doc,missing}=await read();
    if(doc.orders.some(same))return true;
    const next={...doc,orders:[...doc.orders,order]};
    const saved=await call(url,{method:'POST',headers:{...headers,'x-upsert':String(!missing)},body:JSON.stringify(next)});
    if(saved.status===409)continue;
    if(!saved.ok)throw Error('Could not save incoming order.');
    const verify=await read();
    if(verify.doc.orders.some(same))return true;
  }
  throw Error('Could not verify incoming order.');
}
