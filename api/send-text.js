import {createCipheriv,createDecipheriv,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
// Kept inside the server function, never returned to the browser.
const BOOT_REFRESH="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzbXMtZ2F0ZS5hcHAiLCJzdWIiOiJaVklJVEsiLCJleHAiOjE3OTkzNTk1MDgsImlhdCI6MTc5Njc2NzUwOCwianRpIjoiMWZJcExrUUQtTWR0WXhyTVFteUoyIiwidXNlcl9pZCI6IlpWSUlUSyIsInNjb3BlcyI6WyJ0b2tlbnM6cmVmcmVzaCJdLCJvcmlnaW5hbF9zY29wZXMiOlsibWVzc2FnZXM6c2VuZCJdfQ.Oowr-GwTcLO-BT15VTKLlRWvb5KYmizMj_vMtSAgA3w";
const VAULT_KEY=Buffer.from("b7e4678e27a5d20f9c17afe490693f713241080860f4359acc3f1cb19a0f4d0b",'hex');
const UI_KEY="e8da5309c4bbdc927f0b80443f85950b70ecfca2b60c4ba5";
const STORE_URL="https://ixuxzdaevbytnznxmtal.supabase.co",STORE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml4dXh6ZGFldmJ5dG56bnhtdGFsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY0NzIyNjMsImV4cCI6MjA5MjA0ODI2M30.9FxQ47kbShuIehy2aqRkG11fewLjHxX1RvoPtCYPTIE",BUCKET='files';
const ROOT='_office/sms-v1',API='https://api.sms-gate.app/3rdparty/v1';
export const config={maxDuration:60};
function same(a,b){const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&timingSafeEqual(x,y);}
function seal(data){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',VAULT_KEY,iv),body=Buffer.concat([cipher.update(JSON.stringify(data),'utf8'),cipher.final()]);return {iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),body:body.toString('base64')};}
function unseal(x){const d=createDecipheriv('aes-256-gcm',VAULT_KEY,Buffer.from(x.iv,'base64'));d.setAuthTag(Buffer.from(x.tag,'base64'));return JSON.parse(Buffer.concat([d.update(Buffer.from(x.body,'base64')),d.final()]).toString('utf8'));}
async function store(path,method='GET',body,upsert=true){
 const url=STORE_URL+'/storage/v1/object/'+BUCKET+'/'+path.split('/').map(encodeURIComponent).join('/');
 const r=await fetch(url,{method,headers:{apikey:STORE_KEY,Authorization:'Bearer '+STORE_KEY,'Content-Type':'application/json','x-upsert':String(upsert)},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
 if(r.status===404)return null;
 if(r.status===409)return {conflict:true};
 if(!r.ok){let x={};try{x=await r.json();}catch{}if(String(x.statusCode)==='404')return null;if(String(x.statusCode)==='409')return {conflict:true};throw new Error('Could not save SMS connection state');}
 return method==='GET'?r.json():{ok:true};
}
async function remove(path){await fetch(STORE_URL+'/storage/v1/object/'+BUCKET,{method:'DELETE',headers:{apikey:STORE_KEY,Authorization:'Bearer '+STORE_KEY,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[path]}),signal:AbortSignal.timeout(10000)});}
function tokenExpiry(token){try{return JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).exp*1000;}catch{return 0;}}
async function readTokens(){const state=await store(ROOT+'/tokens.json');return state?unseal(state):{refresh_token:BOOT_REFRESH};}
async function accessToken(){
 let tokens=await readTokens();if(tokens.access_token&&tokenExpiry(tokens.access_token)>Date.now()+60000)return tokens.access_token;
 const lockPath=ROOT+'/refresh.lock';let acquired=false;
 for(let i=0;i<12;i++){
  const lock=await store(lockPath,'POST',{at:Date.now()},false);
  if(!lock?.conflict){if(!lock?.ok)throw new Error('Could not lock SMS connection');acquired=true;break;}
  const existingLock=await store(lockPath);if(existingLock&&Date.now()-Number(existingLock.at)>120000){await remove(lockPath);continue;}
  await new Promise(r=>setTimeout(r,350));tokens=await readTokens();
  if(tokens.access_token&&tokenExpiry(tokens.access_token)>Date.now()+60000)return tokens.access_token;
 }
 if(!acquired)throw new Error('SMS connection is busy. Try again shortly.');
 try{
  tokens=await readTokens();if(tokens.access_token&&tokenExpiry(tokens.access_token)>Date.now()+60000)return tokens.access_token;
  const r=await fetch(API+'/auth/token/refresh',{method:'POST',headers:{Authorization:'Bearer '+tokens.refresh_token},signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw new Error('SMS connection expired or was revoked. Reconnect the gateway.');
  const next=await r.json();if(!next.access_token||!next.refresh_token)throw new Error('Gateway returned an incomplete connection');
  const saved=await store(ROOT+'/tokens.json','POST',seal(next),true);if(!saved?.ok)throw new Error('Could not retain the renewed SMS connection');return next.access_token;
 }finally{await remove(lockPath);}
}
function normalizePhone(value){let n=String(value||'').replace(/[^0-9+]/g,'');if(/^\d{10}$/.test(n))n='+1'+n;else if(/^1\d{10}$/.test(n))n='+'+n;return /^\+[1-9]\d{6,14}$/.test(n)?n:null;}
// Only expose the gateway's explanation, never echoed request credentials.
async function gatewayError(response){
 let body;try{body=await response.json();}catch{return '';}
 const parts=[];
 function collect(value,depth=0){
  if(depth>3||parts.length>=8)return;
  if(typeof value==='string')parts.push(value);
  else if(Array.isArray(value))value.slice(0,8).forEach(x=>collect(x,depth+1));
  else if(value&&typeof value==='object'){
   for(const key of ['message','error','details','errors'])if(value[key]!==undefined)collect(value[key],depth+1);
  }
 }
 collect(body);
 let detail=[...new Set(parts)].join('; ');
 for(const secret of [BOOT_REFRESH,UI_KEY,STORE_KEY])if(secret)detail=detail.split(secret).join('[redacted]');
 return detail.replace(/Bearer\s+[^\s,;]+/gi,'Bearer [redacted]').replace(/eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,'[redacted]').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,500);
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Use POST'});}
 if(!same(req.headers['x-broch-sms-key'],UI_KEY))return res.status(403).json({error:'Open Send Text in Office to send a message'});
 const origin=req.headers.origin;if(origin&&!/^https:\/\/(www\.)?brochcustom\.com$/.test(origin)&&origin!=='https://'+req.headers.host)return res.status(403).json({error:'Origin not allowed'});
 let body;try{body=typeof req.body==='string'?JSON.parse(req.body):req.body;}catch{return res.status(400).json({error:'Invalid request'});}
 const phone=normalizePhone(body?.phone),message=String(body?.message||'').trim(),id=String(body?.id||'');
 if(!phone||!message||message.length>1600||!/^[-a-zA-Z0-9]{16,80}$/.test(id))return res.status(400).json({error:'Enter a valid phone number and a message up to 1,600 characters'});
 // Keep the gateway ID within its 36-character limit, with stable retry identity.
 const gatewayId=createHash('sha256').update('broch-sms:'+id).digest('hex').slice(0,32);
 const fingerprint=createHash('sha256').update(phone+'\n'+message).digest('hex'),path=ROOT+'/requests/'+id+'.json';let claimed=false;
 try{
  const claim=await store(path,'POST',{fingerprint,state:'pending',at:Date.now()},false);
  if(claim?.conflict){const old=await store(path);if(old?.fingerprint===fingerprint&&old.state==='accepted')return res.status(200).json({accepted:true,id:old.id,repeated:true});return res.status(409).json({uncertain:true,error:'This send was already attempted. Check your gateway or phone before trying again.'});}
  if(!claim?.ok)throw new Error('Could not record SMS request');claimed=true;
  let token;try{token=await accessToken();}catch(e){await remove(path);claimed=false;throw e;}
  const r=await fetch(API+'/messages',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({id:gatewayId,textMessage:{text:message},phoneNumbers:[phone],ttl:3600}),signal:AbortSignal.timeout(18000)});
  if(!r.ok){
   if(r.status===409)return res.status(409).json({uncertain:true,error:'Gateway already has this message. Check your phone before sending again.'});
   if(r.status>=500)throw new Error('Gateway response uncertain');
   const detail=await gatewayError(r);
   await remove(path);claimed=false;
   return res.status(r.status===401||r.status===403?502:400).json({gatewayStatus:r.status,error:r.status===401||r.status===403?'Gateway authorization failed. Reconnect SMS.':'Gateway rejected the message ('+r.status+').'+(detail?' '+detail:' No error details were returned.')});
  }
  let result;try{result=await r.json();}catch{throw new Error('Gateway response uncertain');}
  const messageId=String(result.id||gatewayId);await store(path,'POST',{fingerprint,state:'accepted',id:messageId,at:Date.now()},true);
  return res.status(200).json({accepted:true,id:messageId});
 }catch(e){return res.status(claimed?502:503).json({uncertain:claimed,error:claimed?'Could not confirm the send. Check your gateway or phone before retrying.':String(e.message||'SMS connection unavailable')});}
}
