const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context={module:{exports:{}}};vm.runInNewContext(fs.readFileSync(new URL('../assets/store-library.js',`file://${__filename}`),'utf8'),context);
const {listing,publish}=context.module.exports;
const d={id:'d-new',png:'_designs/new.webp'}, rows=[{id:'old',name:'Existing',src:'_designs/old.webp',thumb:'keep'}];
assert.equal(listing(d,rows,' New shirt ')[1].name,'New shirt');assert.equal(rows.length,1);
assert.throws(()=>listing(d,rows,''),/shirt name/);
assert.throws(()=>listing({...d,id:'old'},rows,'Duplicate'),/already/);
assert.throws(()=>listing({...d,png:'https://untrusted.example/a.png'},rows,'Invalid'),/saved image/);
assert.throws(()=>listing(d,[{name:'Unreadable'}],'Invalid'),/could not be read/);
(async()=>{
 let wrote=0;
 const next=await publish(d,'New',{read:async()=>rows,thumbnail:async row=>row.thumb='new-thumb',write:async out=>{assert.equal(out[0],rows[0]);assert.equal(out[1].thumb,'new-thumb');wrote++}});
 assert.equal(next.length,2);assert.equal(rows.length,1);assert.equal(wrote,1);
 await assert.rejects(publish(d,'New',{read:async()=>{throw Error('offline')},thumbnail:async()=>{},write:async()=>wrote++}),/offline/);
 await assert.rejects(publish(d,'New',{read:async()=>rows,thumbnail:async()=>{throw Error('missing art')},write:async()=>wrote++}),/missing art/);
 await assert.rejects(publish(d,'New',{read:async()=>rows,thumbnail:async()=>{},write:async()=>{throw Error('save failed')}}),/save failed/);
 assert.equal(wrote,1);assert.equal(rows.length,1);
 console.log('Store library: fresh reads, preserved listings, duplicate protection and save failures passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
