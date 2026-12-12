const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const jpeg = Buffer.concat([Buffer.from([0xff,0xd8,0xff]),Buffer.alloc(150,42)]).toString('base64');
function res(){return {code:0,body:null,setHeader(){},status(n){this.code=n;return this},json(value){this.body=value;return this}}}
function req(views=[{role:'front',data:jpeg}]){return {method:'POST',headers:{host:'example.vercel.app',origin:'https://example.vercel.app'},body:{views}}}
(async()=>{
 const {default:handler}=await import(pathToFileURL(path.resolve(__dirname,'../lib/blank-vision.js')));
 delete process.env.GEMINI_API_KEY;
 let r=res();await handler({method:'GET',headers:{}},r);assert.equal(r.body.ready,false);
 process.env.GEMINI_API_KEY='test-only-key';
 let calls=0;
 global.fetch=async(_url,options)=>{calls++;const sent=JSON.parse(options.body);assert.equal(sent.contents[0].parts.filter(p=>p.inline_data).length,2);return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({kind:'cap',style:'trucker cap',sleeve:'unknown',color:'red',backColor:'red',mesh:'yes',material:'unknown',sizeGroup:'unknown',size:'unknown',backVisible:'yes'})}]}}],usageMetadata:{promptTokenCount:300,candidatesTokenCount:70}})}};
 r=res();await handler(req([{role:'front',data:jpeg},{role:'detail',data:jpeg}]),r);assert.equal(r.code,200);assert.equal(r.body.result.mesh,'yes');assert.equal(r.body.result.backColor,'red');assert.equal(calls,1);
 r=res();await handler(req([{role:'front',data:'not-an-image'}]),r);assert.equal(r.code,400);assert.equal(calls,1);
 r=res();const cross=req();cross.headers.origin='https://evil.example';await handler(cross,r);assert.equal(r.code,403);assert.equal(calls,1);
 global.fetch=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({kind:'shirt',style:'tee',sleeve:'long sleeve',color:'gray',backColor:'blue',mesh:'yes',material:'polyester',sizeGroup:'adult',size:'L',sleevesVisible:'yes',tagVisible:'yes'})}]}}]})});
 r=res();await handler(req(),r);assert.equal(r.code,200);assert.equal(r.body.result.color,'gray');assert.equal(r.body.result.sleeve,'long sleeve');assert.equal(r.body.result.material,'polyester');assert.equal(r.body.result.mesh,'unknown');
 global.fetch=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({kind:'cap',style:'snapback cap',color:'red',backColor:'red',mesh:'yes',backVisible:'no'})}]}}]})});
 r=res();await handler(req(),r);assert.equal(r.body.result.mesh,'unknown');assert.equal(r.body.result.backColor,'unknown');
 global.fetch=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({kind:'cap',style:'unknown',color:'red',backColor:'blue',mesh:'unknown',backVisible:'no',brand:'Richardson',modelCode:'112',modelTagVisible:'yes'})}]}}]})});
 r=res();await handler(req(),r);assert.equal(r.body.result.modelCode,'112');assert.equal(r.body.result.brand,'Richardson');assert.equal(r.body.result.style,'trucker cap');assert.equal(r.body.result.mesh,'yes');assert.equal(r.body.result.backColor,'unknown');
 global.fetch=async()=>({ok:true,json:async()=>({candidates:[{content:{parts:[{text:JSON.stringify({kind:'cap',style:'unknown',color:'red',brand:'Richardson',modelCode:'112',modelTagVisible:'no'})}]}}]})});
 r=res();await handler(req(),r);assert.equal(r.body.result.modelCode,'unknown');assert.equal(r.body.result.mesh,'unknown');
 console.log('Blank vision route checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
