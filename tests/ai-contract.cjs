const assert=require('node:assert/strict');
(async()=>{
 const {default:handler,AI_PROVIDERS,WORKSPACE_CONTRACT}=await import('../lib/broch-ai.js');
 const req=(body,headers={})=>({method:'POST',headers:{host:'broch.test',origin:'https://broch.test','x-broch-ai-access':'test-shop-code-12345',...headers},body});
 const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},status(code){this.code=code;return this;},json(body){this.body=body;return this;}});
 process.env.BROCH_AI_ACCESS_CODE='test-shop-code-12345';delete process.env.GEMINI_API_KEY;let fetches=0;global.fetch=async()=>{fetches++;throw Error('No calls allowed');};
 let r=response();await handler(req({operation:'capabilities'}),r);assert.equal(r.code,200);assert.equal(r.body.passwordRequired,false);assert.equal(r.body.aiAvailable,false);assert.equal(fetches,0,'Connection checks never consumes provider quota');
 assert.equal(WORKSPACE_CONTRACT.mode,'hybrid');assert(WORKSPACE_CONTRACT.reviewRequired);assert(WORKSPACE_CONTRACT.tools.every(t=>t.parameters.type==='object'));assert(WORKSPACE_CONTRACT.actions.includes('link_customer_record'));
 r=response();await handler(req({operation:'capabilities'},{'x-broch-ai-access':'wrong'}),r);assert.equal(r.code,200);assert.equal(r.body.passwordRequired,false);
 process.env.GEMINI_API_KEY='FAKE-KEY';process.env.BROCH_AI_ENABLED='false';r=response();await handler(req({contents:[{role:'user',parts:[{text:'Hello'}]}]}),r);assert.equal(r.code,503);assert(r.body.manualAvailable);assert.equal(fetches,0);
 delete process.env.BROCH_AI_ENABLED;process.env.BROCH_AI_PROVIDER='future-test-provider';AI_PROVIDERS['future-test-provider']={configured:()=>true,generate:async({tools,messages})=>{assert(tools.some(t=>t.name==='get_contact_candidates'));assert.equal(messages[0].parts[0].text,'Hello');return {content:{role:'model',parts:[{functionCall:{name:'get_contact_candidates',args:{}}}]},model:'future-test'};}};
 r=response();await handler(req({contractVersion:1,contents:[{role:'user',parts:[{text:'Hello'}]}]}),r);assert.equal(r.code,200);assert.equal(r.body.provider,'future-test-provider');assert.equal(r.body.content.parts[0].functionCall.name,'get_contact_candidates');assert.equal(fetches,0,'A future adapter needs no Gemini calls or database changes');
 AI_PROVIDERS['future-test-provider'].generate=async()=>({content:{role:'model',parts:[{functionCall:{name:'run_code',args:{}}}]}});r=response();await handler(req({contents:[{role:'user',parts:[{text:'Hello'}]}]}),r);assert.equal(r.code,502,'Future providers cannot invent new powers');
 r=response();await handler(req({contractVersion:2,contents:[]}),r);assert.equal(r.code,409);
 const {validateContents}=await import('../lib/ai/contract.js');
 const jpeg={inlineData:{mimeType:'image/jpeg',data:'/9j/AA=='}};
 const externalImage={fileData:{mimeType:'image/jpeg',fileUri:'https://files.example/order.jpg'}};
 let providerCalls=0;
 AI_PROVIDERS['future-test-provider'].generate=async()=>{
   providerCalls++;
   return {content:{role:'model',parts:[{text:'Received the order notes'}]}};
 };
 for(const attachedPart of [jpeg,externalImage]){
   const withPhoto=[{role:'user',parts:[{text:'Create a photo order'},attachedPart]}];
   assert.throws(()=>validateContents(withPhoto),/Photos are order attachments/);
   r=response();await handler(req({contents:withPhoto}),r);
   assert.equal(r.code,400);
 }
 assert.equal(providerCalls,0,'Order attachment payloads never reach the AI provider');
 r=response();await handler(req({contents:[{role:'user',parts:[{text:'Create a notes order with one attachment'}]}]}),r);
 assert.equal(r.code,200);
 assert.equal(providerCalls,1);
 process.env.BROCH_AI_PROVIDER='unknown-provider';r=response();await handler({method:'GET',headers:{}},r);assert.equal(r.body.ready,false);assert(r.body.manualAvailable);assert.equal(fetches,0);
 console.log('PASS: zero-credit connection checks and manifest; no AI password; provider-neutral schemas; manual availability with AI disabled or missing; simulated future provider uses unchanged tools; unknown actions rejected; contract version guard. Mock provider only.');
})().catch(e=>{console.error(e);process.exitCode=1;});
