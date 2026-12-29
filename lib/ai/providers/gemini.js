import {ProviderError} from './errors.js';

// The rest of Broch uses lower-case JSON Schema types, not a provider SDK.
// Translate only at this boundary. Model transport must never own business logic.
function geminiSchema(value) {
  if(Array.isArray(value))return value.map(geminiSchema);
  if(!value||typeof value!=='object')return value;
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,k==='type'&&typeof v==='string'?v.toUpperCase():geminiSchema(v)]));
}
function geminiTool(tool){return {...tool,parameters:geminiSchema(tool.parameters)};}

export const gemini = {configured:()=>!!process.env.GEMINI_API_KEY?.trim(),generate:async({messages,system,tools})=>{
    const model=/^gemini-[a-z0-9.-]{1,90}$/.test(process.env.GEMINI_MODEL||'')?process.env.GEMINI_MODEL:'gemini-3.5-flash-lite';
    const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY.trim()},
      body:JSON.stringify({systemInstruction:{parts:[{text:system}]},contents:messages,tools:[{functionDeclarations:tools.map(geminiTool)}],generationConfig:{maxOutputTokens:4096,temperature:0.2}}),signal:AbortSignal.timeout(45000)
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok){
      if(response.status===429){
        const retryInfo=data.error?.details?.find(d=>d?.['@type']==='type.googleapis.com/google.rpc.RetryInfo');
        const configured=Number(response.headers?.get('Retry-After'))||Number(String(retryInfo?.retryDelay||'').replace(/s$/,''))||60;
        throw new ProviderError('AI usage limit reached. Your request is kept; save the order directly or try again after the wait.',429,'quota_exceeded',true,Math.max(1,Math.min(3600,Math.ceil(configured))));
      }
      if(response.status===400)throw new ProviderError('AI could not accept that request. Your notes are kept; try sending them again or save the order directly.',400,'provider_request_rejected',true);
      if([401,403].includes(response.status))throw new ProviderError('The AI connection needs attention. Your regular tools are available.',502,'provider_connection',false);
      if(response.status===404)throw new ProviderError('The configured AI model is unavailable. Your regular tools are available.',502,'model_unavailable',false);
      throw new ProviderError('AI is temporarily unavailable. Use the regular tools or retry your saved request.',502,'provider_unavailable',true,30);
    }
    const candidate=data.candidates?.[0];
    if(!candidate?.content?.parts?.length)throw new ProviderError('The AI did not return an answer. Your request is kept.',502,'empty_response',true);
    if(candidate.finishReason&&candidate.finishReason!=='STOP')throw new ProviderError(candidate.finishReason==='MAX_TOKENS'?'That request was too large. Ask for one task at a time.':'The AI could not complete that request.',502,'incomplete_response',false);
    return {content:candidate.content,model,usage:{inputTokens:data.usageMetadata?.promptTokenCount||0,outputTokens:data.usageMetadata?.candidatesTokenCount||0}};
  }};
