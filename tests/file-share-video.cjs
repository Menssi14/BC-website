const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('tools.html', 'utf8');
const api = fs.readFileSync('api/minio-file.js', 'utf8');
// Execute the actual handler with no live storage credentials or requests.
let signed = [];
class GetObjectCommand { constructor(input) { this.input = input; } }
const apiCtx = vm.createContext({
  process:{env:{MINIO_ENDPOINT:'https://nas.example.invalid',MINIO_ACCESS_KEY:'mock',MINIO_SECRET_KEY:'mock',MINIO_BUCKET:'mock'}},
  S3Client: class {}, GetObjectCommand,
  getSignedUrl:async(_client, command, opts)=>{signed.push({input:command.input,opts});return 'https://nas.example.invalid/signed';},
  console, Buffer, URL
});
const source = api.replace(/^import\s*\{[\s\S]*?\}\s*from\s*['"][^'"]+['"];\s*/gm, '')
  .replace('export default async function handler','async function handler') + '\nthis.handler = handler;';
vm.runInContext(source, apiCtx);
async function request(method, query, body){
  let result={headers:{}};
  const res={setHeader(k,v){result.headers[k]=v;},status(v){result.status=v;return this;},json(v){result.body=v;return this;},end(){return this;}};
  await apiCtx.handler({method,query,body},res);
  return result;
}
const section = (a,b) => {
  const start=html.indexOf(a),end=html.indexOf(b,start);
  assert.ok(start>=0&&end>start);return html.slice(start,end);
};
function element(tag='div') {
  let inner='';
  return {tagName:tag.toUpperCase(),children:[],attrs:{},listeners:{},textContent:'',hidden:false,paused:false,loadCalled:false,src:'',
    get innerHTML(){return inner;},set innerHTML(v){inner=v;this.children=[];},
    appendChild(child){this.children.push(child);},querySelector(selector){return this.children.find(e=>e.tagName===selector.toUpperCase())||null;},
    setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];if(k==='src')this.src='';},
    addEventListener(k,v){this.listeners[k]=v;},pause(){this.paused=true;},load(){this.loadCalled=true;},
    classList:{add(){},remove(){}},click(){this.clicked=true;},remove(){this.removed=true;}
  };
}
let resolveVideo, resolveOther, blobDownloads=0;
const ctx=vm.createContext({
  previewBody:element(),previewTitle:element(),previewOverlay:element(),_thumbCache:{},
  document:{createElement:element,body:element()},
  share:{
    videoUrl:()=>new Promise(r=>{resolveVideo=r;}),
    downloadUrl:name=>'/api/minio-file?action=download-share&key='+encodeURIComponent('_share/'+name),
    download:()=>{blobDownloads++;return new Promise(r=>{resolveOther=r;});}
  },
  URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},
  console
});
vm.runInContext(section('  function isVideo(ext)', '  function escapeHtml(str)'),ctx);
vm.runInContext(section('  function downloadFile(fileName','  function shareFile('),ctx);
vm.runInContext(section('  var previewRequest = 0;', '  previewClose.addEventListener'),ctx);
const wait=()=>new Promise(r=>setImmediate(r));
let thumbVideo, canvas, draws=0;
const thumbCtx=vm.createContext({
  document:{createElement(tag){
    if(tag==='canvas'){
      canvas={width:0,height:0,getContext:()=>({drawImage(){draws++;}}),toDataURL:()=> 'data:image/jpeg;base64,mock'};
      return canvas;
    }
    thumbVideo=element(tag);
    Object.assign(thumbVideo,{duration:300,videoWidth:1920,videoHeight:1080,readyState:1,seeking:false,currentTime:0});
    return thumbVideo;
  }},
  share:{videoUrl:async()=>({data:{signedUrl:'https://nas.example.invalid/stream'}})},
  setTimeout, clearTimeout, console
});
vm.runInContext(section('  function makeVideoThumb(name)', '  function hydrateThumbs(data)'),thumbCtx);
(async()=>{
  const key='_share/1234_Cumpleaños 2026.mp4';
  let r=await request('GET',{action:'download-share',key});
  assert.equal(r.status,302);
  assert.equal(r.headers.Location,'https://nas.example.invalid/signed');
  assert.equal(signed.at(-1).input.Key,key);
  assert.equal(signed.at(-1).input.ResponseContentType,'application/octet-stream');
  assert.match(signed.at(-1).input.ResponseContentDisposition,/attachment; filename="Cumplea_os 2026.mp4"; filename\*=UTF-8''Cumplea%C3%B1os%202026.mp4/);
  for(const bad of ['_fonts/a.mp4','_orders/a.mp4','_share/_metadata.mp4','_share/video.pending','_share/sub/a.mp4','_share/a..mp4','_share/a\r\n.mp4']){
    assert.equal((await request('GET',{action:'download-share',key:bad})).status,400);
  }
  assert.equal((await request('GET',{action:'list',key})).status,405);
  r=await request('POST',{}, {action:'share-video-url',key});
  assert.equal(r.status,200);
  assert.equal(signed.at(-1).input.ResponseContentType,'video/mp4');
  assert.equal(signed.at(-1).input.ResponseContentDisposition,'inline');
  assert.equal((await request('POST',{}, {action:'share-video-url',key:'_share/thing.html'})).status,400);
  assert.equal((await request('POST',{}, {action:'share-video-url',key:'_orders/clip.mp4'})).status,400);
  assert.equal(ctx.isPreviewable('mp4'),true);
  assert.equal(ctx.isPreviewable('webm'),true);
  assert.equal(ctx.isPreviewable('pdf'),true);
  assert.equal(ctx.isPreviewable('zip'),false);
  const still=thumbCtx.makeVideoThumb('1234_Example.mp4');
  await wait();
  assert.equal(thumbVideo.src,'https://nas.example.invalid/stream#t=0.1');
  assert.equal(thumbVideo.crossOrigin,'anonymous');
  assert.equal(thumbVideo.preload,'metadata');
  thumbVideo.listeners.loadedmetadata();
  assert.equal(thumbVideo.currentTime,0.5);
  thumbVideo.seeking=true;thumbVideo.readyState=2;
  thumbVideo.listeners.loadeddata();
  assert.equal(draws,0);
  thumbVideo.seeking=false;thumbVideo.listeners.seeked();
  assert.equal(await still,'data:image/jpeg;base64,mock');
  assert.equal(draws,1);
  assert.equal(canvas.width,480);assert.equal(canvas.height,270);
  assert.ok(thumbVideo.paused && thumbVideo.loadCalled && thumbVideo.src==='');
  const unavailable=thumbCtx.makeVideoThumb('1234_Example.mkv');
  await wait();thumbVideo.listeners.error();
  assert.equal(await unavailable,'');
  assert.ok(thumbVideo.loadCalled);
  assert.match(section('  function hydrateThumbs(data)', '  // ── Copy an image'),/if \(isVideo[\s\S]*?makeVideoThumb\(name\)[\s\S]*?return;[\s\S]*?share\.download/);
  ctx._thumbCache['1234_Example.mp4']='data:image/jpeg;base64,mock';
  ctx.previewFile('1234_Example.mp4','Example.mp4');
  let video=ctx.previewBody.querySelector('video'), link=ctx.previewBody.querySelector('a');
  assert.ok(video.controls && video.playsInline);
  assert.equal(video.preload,'metadata');
  assert.equal(video.poster,'data:image/jpeg;base64,mock');
  assert.match(link.href,/download-share/);
  resolveVideo({data:{signedUrl:'https://nas.example.invalid/video'},error:null});
  await wait();
  assert.equal(video.src,'https://nas.example.invalid/video');
  assert.equal(blobDownloads,0);
  video.listeners.loadedmetadata();assert.equal(ctx.previewBody.children[1].hidden,true);
  video.listeners.waiting();assert.equal(ctx.previewBody.children[1].hidden,false);
  ctx.closePreview();assert.ok(video.paused&&video.loadCalled&&video.src==='');
  ctx.previewFile('1234_Example.mp4','Example.mp4');
  const stale=resolveVideo;ctx.closePreview();stale({data:{signedUrl:'https://nas.example.invalid/stale'}});
  await wait();assert.equal(ctx.previewBody.children.length,0);
  ctx.previewFile('1234_Example.mkv','Example.mkv');
  resolveVideo({error:'offline'});await wait();
  assert.match(ctx.previewBody.children[0].textContent,/could not be played/);
  assert.match(ctx.previewBody.querySelector('a').href,/download-share/);
  ctx.downloadFile('1234_Example.mp4','Example.mp4');
  assert.equal(ctx.document.body.children[0].clicked,true);
  assert.equal(blobDownloads,0);
  ctx.previewFile('photo.png','photo.png');
  assert.equal(blobDownloads,1);
  resolveOther({data:{},error:null});
  await wait();assert.equal(ctx.previewBody.querySelector('img').src,'blob:test');
  console.log('PASS: streamed video thumbnails, frame seeking, thumbnail fallback and cleanup, signed attachment redirect, Unicode filename, share-only scope, correct inline video MIME, native player controls, direct playback, link fallback, and cleanup. Mock storage only.');
})().catch(e=>{console.error(e);process.exit(1);});
