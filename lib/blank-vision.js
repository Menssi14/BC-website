// Live blank scanner. Camera frames are processed in memory and never persisted.
import { createHash } from 'node:crypto';

const buckets = new Map();
const allowed = {
  kind: ['none', 'shirt', 'cap'],
  style: ['unknown', 'tee', 'polo', 'baseball cap', 'snapback cap', 'trucker cap', 'dad cap'],
  sleeve: ['unknown', 'short sleeve', 'long sleeve'],
  color: ['unknown', 'red', 'burgundy', 'orange', 'yellow', 'green', 'olive', 'blue', 'navy blue', 'purple', 'pink', 'brown', 'tan', 'gray', 'black', 'white'],
  backColor: ['unknown', 'red', 'burgundy', 'orange', 'yellow', 'green', 'olive', 'blue', 'navy blue', 'purple', 'pink', 'brown', 'tan', 'gray', 'black', 'white'],
  mesh: ['unknown', 'yes', 'no'],
  material: ['unknown', 'cotton', 'polyester', 'poly/cotton blend'],
  sizeGroup: ['unknown', 'adult', 'youth', 'toddler'],
  size: ['unknown', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '2T', '3T', '4T', '5T', '6T'],
  brand: ['unknown', 'Richardson'],
  modelTagVisible: ['unknown', 'yes', 'no'],
  backVisible: ['unknown', 'yes', 'no'],
  sleevesVisible: ['unknown', 'yes', 'no'],
  tagVisible: ['unknown', 'yes', 'no']
};
const schema = {type:'object',properties:{...Object.fromEntries(Object.entries(allowed).map(([name,values])=>[name,{type:'string',enum:values}])),modelCode:{type:'string'}},required:[...Object.keys(allowed),'modelCode']};
const instruction = `You are an expert blank apparel inspector for an embroidery and printing shop. Examine the actual physical item centered in the supplied camera views. Return only grounded visual facts. Ignore computer screens, signs, table colors, and objects behind the item. If no shirt or billed cap is clearly present, kind=none and all other fields=unknown. A beanie is not a cap for this scanner.
For shirts, distinguish short sleeves ending near the upper arm from long sleeves extending to the wrist. Set sleevesVisible=yes only when the sleeves can actually be seen. A gray long sleeve tee is not a black short sleeve tee or a hoodie. Only output polo when a collar is visible. Never output material or size from appearance: require legible tag text explicitly naming fabric composition or size. Set tagVisible=yes only if tag text is readable. Adult/youth/toddler group also requires a label or unambiguous sizing such as 3T; otherwise unknown. If a tag is unreadable, leave those fields unknown.
For caps, use the front view for front panel color and shape, and the back view for back panel color and material. The second view may instead be a close-up of the bill sticker or inner label. Read exact model text on the cap's own sticker. Set modelTagVisible=yes and modelCode="112" only if the number 112 is clearly legible on the sticker, not inferred from cap shape. Set brand=Richardson only if Richardson wording or the unmistakable Richardson R logo is visible on that sticker; otherwise brand=unknown. For other model codes, copy only exact visible alphanumeric text. Never copy a number from a computer screen or background. Set backVisible=yes only when the rear panels appear in the second view. Mesh=yes only when you can see repeated open holes/net in rear panels; mesh=no only when the rear panels are visibly continuous cloth; otherwise unknown. A plastic snap closure is not evidence of mesh. Do not confuse blue background showing through black mesh with a blue panel. If only the front is visible, backColor and visually observed mesh must be unknown. Snapback describes a visible plastic closure, not mesh by itself.
Choose gray versus black from the garment fabric under illumination; shadows alone do not make gray black. Use unknown whenever uncertain. Do not carry an earlier answer into a new item.`;
function limit(req){
  const ip=String(req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
  const id=createHash('sha256').update(ip).digest('hex').slice(0,20),now=Date.now(),row=buckets.get(id);
  const bucket=row&&now-row.start<3600000?row:{start:now,count:0};bucket.count++;buckets.set(id,bucket);
  if(buckets.size>1000)for(const [key,value] of buckets)if(now-value.start>=3600000)buckets.delete(key);
  return bucket.count<=180;
}
function sameOrigin(req){
  if(req.headers['sec-fetch-site']==='cross-site')return false;
  if(!req.headers.origin)return true;
  try{return new URL(req.headers.origin).host===req.headers.host}catch{return false}
}
function validFrame(data){
  if(typeof data!=='string'||data.length<100||data.length>650000||!/^[A-Za-z0-9+/]+={0,2}$/.test(data))return false;
  const bytes=Buffer.from(data,'base64');return bytes.length>=100&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff;
}
function clean(value,viewCount){
  const result={};for(const [key,options] of Object.entries(allowed))result[key]=options.includes(value?.[key])?value[key]:'unknown';
  result.modelCode=result.modelTagVisible==='yes'&&/^[A-Z0-9-]{1,16}$/i.test(value?.modelCode||'')?String(value.modelCode).toUpperCase():'unknown';
  if(result.kind==='unknown')result.kind='none';
  if(result.kind==='none')for(const key of Object.keys(result))if(key!=='kind')result[key]='unknown';
  if(result.kind==='shirt'){
    result.mesh=result.backColor='unknown';if(!['tee','polo'].includes(result.style))result.style='unknown';
    if(result.sleevesVisible!=='yes')result.sleeve='unknown';
    if(result.tagVisible!=='yes')result.material=result.sizeGroup=result.size='unknown';
    result.brand=result.modelCode='unknown';
  }
  if(result.kind==='cap'){
    result.sleeve=result.material=result.sizeGroup=result.size='unknown';
    if(!['baseball cap','snapback cap','trucker cap','dad cap'].includes(result.style))result.style='unknown';
    if(viewCount<2||result.backVisible!=='yes')result.mesh=result.backColor='unknown';
    // Verified catalog fact: the exact Richardson 112 is a mesh-back trucker.
    if(result.brand==='Richardson'&&result.modelCode==='112'){
      result.mesh='yes';result.style='trucker cap';
    }
  }
  return result;
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const key=process.env.GEMINI_API_KEY?.trim();
  if(req.method==='GET')return res.status(200).json({ready:!!key,model:'shop vision',maxViews:2});
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});
  if(!sameOrigin(req))return res.status(403).json({error:'Open the scanner from this site.'});
  if(!key||process.env.BROCH_VISION_ENABLED==='false')return res.status(503).json({error:'Shop vision is not connected.'});
  let body;
  try{body=typeof req.body==='string'?JSON.parse(req.body):req.body;if(Buffer.byteLength(JSON.stringify(body),'utf8')>1450000)throw Error('View too large')}
  catch{return res.status(413).json({error:'Camera view is too large.'})}
  const views=body?.views;
  if(!Array.isArray(views)||views.length<1||views.length>2||views.some((v,i)=>!v||v.role!==(i?'detail':'front')||!validFrame(v.data)))return res.status(400).json({error:'Invalid camera views.'});
  if(!limit(req))return res.status(429).json({error:'Scanner usage limit reached for this hour.'});
  const model=/^gemini-[a-z0-9.-]{1,90}$/.test(process.env.BROCH_VISION_MODEL||'')?process.env.BROCH_VISION_MODEL:'gemini-3.8-flash';
  const parts=[{text:instruction}];
  for(const view of views)parts.push({text:view.role==='front'?'View 1: whole item or front.':'View 2: cap back, close cap sticker, or close garment tag.'},{inline_data:{mime_type:'image/jpeg',data:view.data}});
  try{
    const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
      method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{role:'user',parts}],generationConfig:{temperature:0.1,maxOutputTokens:700,responseMimeType:'application/json',responseJsonSchema:schema}}),
      signal:AbortSignal.timeout(45000)
    });
    if(!response.ok)return res.status(response.status===429?429:502).json({error:response.status===429?'Vision quota is temporarily unavailable.':'Vision service could not analyze this view.',code:response.status===404?'model_unavailable':'provider_error'});
    const data=await response.json();const text=data.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'';
    if(!text)return res.status(502).json({error:'Vision did not return a result.'});
    return res.status(200).json({result:clean(JSON.parse(text),views.length),usage:{inputTokens:data.usageMetadata?.promptTokenCount||0,outputTokens:data.usageMetadata?.candidatesTokenCount||0}});
  }catch{return res.status(502).json({error:'Vision could not finish this scan. Try the next view.'})}
}
