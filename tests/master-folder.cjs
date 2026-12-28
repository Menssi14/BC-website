const fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const {validAssetPath}=await import('../assets/office-admin-master.js');
 const manifest=JSON.parse(fs.readFileSync('assets/brand/manifest.json','utf8'));
 assert.equal(manifest.schemaVersion,1);
 const files=manifest.groups.flatMap(g=>g.files),paths=new Set();
 for(const f of files){assert(validAssetPath(f.path),f.path);assert(!paths.has(f.path),'Duplicate asset path');paths.add(f.path);assert(fs.statSync(f.path).isFile(),f.path);assert(f.purpose);}
 for(const p of ['https://external.invalid/file','../secrets','.env','assets/brand/../secret.txt','api/pay.js','docs/private-credentials.md'])assert(!validAssetPath(p),p);
 for(const p of ['docs/AI-GUIDE.md','AGENTS.md','AUTOMATION.md','docs/ARCHITECTURE.md','docs/BRAND-KIT.md','docs/UI-DESIGN.md','docs/UI-AUDIT-2026-12-22.md','assets/brand/logo-light.svg','assets/brand/logo-dark.svg','assets/brand/logo-light.png','assets/brand/logo-dark.png','assets/brand/palette.json','assets/qr/broch-qr-texture.png'])assert(paths.has(p),p);
 const homepage=fs.readFileSync('index.html','utf8');
 function exact(path,regex){
   if(homepage.includes('/'+path))return; // when the site adopts the shared asset directly
   const m=homepage.match(regex);assert(m,'Original asset or shared path missing: '+path);assert(fs.readFileSync(path).equals(Buffer.from(m[1],'base64')),path+' differs from current website asset');
 }
 exact('assets/brand/fonts/schadow.woff2',/font-family:\s*'Schadow';\s*src: url\(data:font\/woff2;base64,([A-Za-z0-9+/=]+)/);
 exact('assets/brand/fonts/vintage-signature.otf',/font-family: "Vintage Signature";\s*src: url\("data:font\/otf;base64,([A-Za-z0-9+/=]+)/);
 function exactInlineVector(path, cssClass) {
   const original=fs.readFileSync(path,'utf8').match(/<svg\b[^>]*>([\s\S]*?)<\/svg>/);
   const live=homepage.match(new RegExp('<svg\\b[^>]*class="'+cssClass+'"[^>]*>([\\s\\S]*?)<\\/svg>'));
   assert(original && live,'Missing original inline artwork: '+path);
   assert.equal(live[1],original[1],path+' inner artwork changed');
   assert.equal(live[0].match(/viewBox="([^"]+)"/)[1],original[0].match(/viewBox="([^"]+)"/)[1],path+' viewBox changed');
 }
 exactInlineVector('assets/brand/pine-tree.svg','nav-brand-tree');
 exactInlineVector('assets/brand/logo-light.svg','hero-wordmark');
 exact('assets/brand/pine-favicon.png',/<link rel="icon" type="image\/png" sizes="512x512" href="data:image\/png;base64,([A-Za-z0-9+/=]+)/);
 for(const [file,selector] of [['paper','body.brand-refresh'],['embroidery','body.brand-refresh .svc-item.service-embroidery'],['printing','body.brand-refresh .svc-item.service-printing'],['engraving','body.brand-refresh .svc-item.service-engraving']]){
   const escaped=selector.replace(/\./g,'\\.');
   exact('assets/brand/backgrounds/'+file+'.jpg',new RegExp(escaped+'\\s*\\{[^}]*?background-image:\\s*url\\("data:image/jpeg;base64,([A-Za-z0-9+/=]+)'));
 }
 const palette=JSON.parse(fs.readFileSync('assets/brand/palette.json','utf8'));
 const office=fs.readFileSync('office.html','utf8');
 for(const [key,source] of [['publicWebsite',homepage],['ordersAndOffice',office]])for(const color of palette[key])assert(source.toLowerCase().includes(color.hex.toLowerCase()),color.name);
 assert(office.includes('/assets/thread-colors.js'),'Existing Office bootstrap must load');
 assert(fs.readFileSync('assets/thread-colors.js','utf8').includes("import('/assets/office-admin-master.js')"));
 assert(fs.readFileSync('AGENTS.md','utf8').includes('assets/brand/manifest.json'));
 assert(fs.readFileSync('AGENTS.md','utf8').includes('docs/UI-DESIGN.md'),'Agent entry point must reference the UI contract');
 assert(fs.readFileSync('docs/AI-GUIDE.md','utf8').includes('(UI-DESIGN.md)'),'AI master guide must link the UI contract');
 assert(fs.readFileSync('docs/BRAND-KIT.md','utf8').includes('(UI-DESIGN.md)'),'Brand kit must link the UI contract');
 console.log('PASS: every master folder asset and guide exists, original font/texture/icon bytes match website, palette matches existing CSS, safe paths and Office entry wiring.');
})().catch(e=>{console.error(e);process.exitCode=1;});
