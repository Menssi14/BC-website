// Stable HTTP entry point for /api/broch-ai. Provider transport lives in lib/ai/providers/.
// Configuration is server-side; disabling AI never disables manual Office tools.
import {createHash} from 'node:crypto';
import {SYSTEM,WORKSPACE_CONTRACT,validateContents} from './ai/contract.js';
import {ProviderError} from './ai/providers/errors.js';
import {AI_PROVIDERS,providerConfig} from './ai/providers/index.js';

// Preserve the public module exports for existing clients/tests/integrations.
export {AI_PROVIDERS,WORKSPACE_CONTRACT};
const buckets=new Map();

function rate(req) {
  const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
  const id=createHash('sha256').update(ip).digest('hex').slice(0,20),now=Date.now(),old=buckets.get(id);
  const row=old&&now-old.start<60000?old:{start:now,count:0};row.count++;buckets.set(id,row);
  if(buckets.size>2000)for(const [key,value] of buckets)if(now-value.start>60000)buckets.delete(key);
  return row.count<=30;
}
export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const provider=providerConfig();
  if(req.method==='GET')return res.status(200).json({ready:provider.ready,needsConnection:!provider.ready,needsAccessCode:false,manualAvailable:true,mode:'hybrid',contractVersion:1,provider:provider.name});
  if(req.method!=='POST'){res.setHeader('Allow','GET, POST');return res.status(405).json({error:'Use the assistant inside Office.'});}
  const origin=req.headers.origin;
  if(req.headers['sec-fetch-site']==='cross-site')return res.status(403).json({error:'Open the assistant from your shop app.'});
  if(origin){try{if(new URL(origin).host!==req.headers.host)return res.status(403).json({error:'Open the assistant from your shop app.'});}catch{return res.status(403).json({error:'Invalid origin.'});}}
  let body,payload;
  try{body=typeof req.body==='string'?JSON.parse(req.body):req.body;if(!body||Buffer.byteLength(JSON.stringify(body),'utf8')>480000)throw Error('Conversation is too long. Start a new chat.');}
  catch(e){return res.status(400).json({error:e.message||'Invalid request.'});}
  // Connection/contract checks do not spend AI credits, including outages.
  if(body.operation==='capabilities')return res.status(200).json({passwordRequired:false,aiAvailable:provider.ready,provider:provider.name,contract:WORKSPACE_CONTRACT});
  if(body.contractVersion!==undefined&&body.contractVersion!==1)return res.status(409).json({error:'Refresh Office to use the current assistant controls.',code:'contract_mismatch',manualAvailable:true});
  if(!provider.ready)return res.status(503).json({error:'AI is not connected right now. Your regular tools still work; your request is kept.',code:'ai_unavailable',manualAvailable:true,retryable:false});
  if(!rate(req))return res.status(429).json({error:'Give the assistant a moment, then try again. Your request is kept.',code:'rate_limited',manualAvailable:true,retryable:true,retryAfter:60});
  try{payload=validateContents(body.contents);}catch(e){return res.status(400).json({error:e.message||'Invalid request.'});}
  const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  try{
    const result=await provider.adapter.generate({messages:payload,system:SYSTEM+`\nCurrent shop date: ${today}.`,tools:WORKSPACE_CONTRACT.tools});
    // Providers cannot expand the command allowlist or return executable code.
    const validated=validateContents([result.content])[0];
    if(validated.role!=='model')throw Error('Invalid provider role.');
    return res.status(200).json({...result,content:validated,contractVersion:1,provider:provider.name});
  }catch(e){
    const timeout=e.name==='TimeoutError'||e.name==='AbortError',status=e.status||(timeout?504:502);
    if(e.retryAfter)res.setHeader('Retry-After',String(e.retryAfter));
    return res.status(status).json({error:e instanceof ProviderError?e.message:timeout?'AI took too long. Your request is kept; regular tools are available.':'AI is temporarily unavailable. Your request is kept; regular tools are available.',code:e.code||(timeout?'timeout':'provider_unavailable'),manualAvailable:true,retryable:e.retryable!==false,retryAfter:e.retryAfter||30});
  }
}
