const assert=require('node:assert/strict');
(async()=>{
 const {default:handler,AI_PROVIDERS,WORKSPACE_CONTRACT}=await import('../lib/broch-ai.js');
 const {gemini}=await import('../lib/ai/providers/gemini.js');
 assert.equal(AI_PROVIDERS.gemini,gemini);
 const {ProviderError}=await import('../lib/ai/providers/errors.js');
 const reply=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}});
 const req=(body)=>({method:'POST',headers:{host:'broch.test',origin:'https://broch.test'},body});
 const messages=[{role:'user',parts:[{text:'Fictional order lookup'}]},{role:'model',parts:[{functionCall:{name:'get_workspace_overview',args:{},id:'call-1'},thoughtSignature:'mock-signature'}]},{role:'user',parts:[{functionResponse:{name:'get_workspace_overview',response:{orders:0},id:'call-1'}}]}];
 process.env.GEMINI_API_KEY='mock-key';process.env.GEMINI_MODEL='gemini-test-model';process.env.BROCH_AI_PROVIDER='gemini';delete process.env.BROCH_AI_ENABLED;
 let calls=0;
 const canonical=JSON.stringify(WORKSPACE_CONTRACT);
 const checkGoogleSchema=(value)=>{
   if(!value||typeof value!=='object')return;
   if(Array.isArray(value)){value.forEach(checkGoogleSchema);return;}
   for(const [k,v] of Object.entries(value)) {
     if(k==='type')assert.equal(v,v.toUpperCase());
     else checkGoogleSchema(v);
   }
 };
 global.fetch=async(url,opt)=>{
   calls++;
   assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-test-model:generateContent');
   assert.equal(opt.headers['x-goog-api-key'],'mock-key');
   const body=JSON.parse(opt.body);
   assert.deepEqual(body.contents,messages);
   assert(body.systemInstruction.parts[0].text.includes('Broch Assistant'));
   const declarations=body.tools[0].functionDeclarations;
   assert.equal(declarations.length,WORKSPACE_CONTRACT.tools.length);
   assert.deepEqual(declarations.map(t=>t.name),WORKSPACE_CONTRACT.tools.map(t=>t.name));
   declarations.forEach(t=>checkGoogleSchema(t.parameters));
   assert.equal(declarations.find(t=>t.name==='propose_change').parameters.properties.invoiceItems.items.properties.quantity.type,'NUMBER');
   assert.equal(body.generationConfig.maxOutputTokens,4096);
   return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{role:'model',parts:[{text:'No orders in the fictional workspace.'}]}}],usageMetadata:{promptTokenCount:20,candidatesTokenCount:10}})};
 };
 let r=reply();await handler(req({operation:'capabilities'}),r);assert.equal(r.body.aiAvailable,true);assert.equal(calls,0);
 r=reply();await handler(req({contractVersion:1,contents:messages}),r);
 assert.equal(r.code,200);assert.equal(r.body.provider,'gemini');assert.equal(r.body.model,'gemini-test-model');assert.deepEqual(r.body.usage,{inputTokens:20,outputTokens:10});
 assert.equal(JSON.stringify(WORKSPACE_CONTRACT),canonical,'Provider translation must not mutate the common contract.');
 assert.equal(calls,1);
 // A new provider receives standard JSON Schema, not Google's transport format.
 AI_PROVIDERS['fictional-local']={configured:()=>true,generate:async({messages:m,tools})=>{
   assert.deepEqual(m,messages);assert(tools.every(t=>t.parameters.type==='object'));
   return {content:{role:'model',parts:[{text:'Local fictional answer'}]},model:'local-test',usage:{inputTokens:0,outputTokens:0}};
 }};
 process.env.BROCH_AI_PROVIDER='fictional-local';
 r=reply();await handler(req({contents:messages}),r);assert.equal(r.code,200);assert.equal(r.body.provider,'fictional-local');assert.equal(calls,1);
 // No implicit fallback to a paid or external provider on outage.
 AI_PROVIDERS['fictional-local'].generate=async()=>{throw new ProviderError('Local model unavailable',502,'provider_unavailable',true,30);};
 r=reply();await handler(req({contents:messages}),r);assert.equal(r.code,502);assert(r.body.manualAvailable);assert.equal(calls,1);
 process.env.BROCH_AI_PROVIDER='constructor';
 r=reply();await handler(req({contents:messages}),r);assert.equal(r.code,503);assert(r.body.manualAvailable);assert.equal(calls,1);
 process.env.BROCH_AI_PROVIDER='gemini';process.env.BROCH_AI_ENABLED='false';
 r=reply();await handler(req({contents:messages}),r);assert.equal(r.code,503);assert(r.body.manualAvailable);assert.equal(calls,1);
 delete process.env.BROCH_AI_ENABLED;
 global.fetch=async()=>{calls++;return {ok:false,status:429,json:async()=>({error:{message:'upstream-private-details'}})};};
 r=reply();await handler(req({contents:messages}),r);assert.equal(r.code,429);assert.equal(r.headers['Retry-After'],'60');assert.equal(r.body.code,'quota_exceeded');assert(r.body.manualAvailable);assert(!JSON.stringify(r.body).includes('upstream-private-details'));assert.equal(calls,2);
 const {validateContents}=await import('../lib/ai/contract.js');
 assert.deepEqual(validateContents([{role:'model',parts:[{functionCall:{name:'get_workspace_overview'},thoughtSignature:'retain-this'}]}])[0].parts[0],{functionCall:{name:'get_workspace_overview',args:{}},thoughtSignature:'retain-this'});
 assert.throws(()=>validateContents([{role:'model',parts:[{functionCall:{name:'propose_change'}}]}]),/Invalid tool request/);
 global.fetch=async()=>({ok:false,status:400,json:async()=>({error:{message:'private upstream details'}})});
 r=reply();await handler(req({contents:messages}),r);assert.equal(r.code,400);assert.equal(r.body.code,'provider_request_rejected');assert(!JSON.stringify(r.body).includes('private upstream details'));
 global.fetch=async()=>({ok:false,status:429,headers:{get:()=>null},json:async()=>({error:{details:[{'@type':'type.googleapis.com/google.rpc.RetryInfo',retryDelay:'17s'}]}})});
 r=reply();await handler(req({contents:messages}),r);assert.equal(r.code,429);assert.equal(r.headers['Retry-After'],'17');
 console.log('PASS: replaceable Gemini and local test adapters, canonical nested schemas, preserved conversation metadata, zero-credit readiness, missing/disabled providers, quota failures, no automatic fallback; all transports mocked.');
})().catch(e=>{console.error(e);process.exitCode=1});
