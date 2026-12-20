(function(root){
  'use strict';
  var FILE='_catalog/catalog.json';
  function copy(x){return JSON.parse(JSON.stringify(x));}
  function same(a,b){return JSON.stringify(a)===JSON.stringify(b);}
  function key(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');}
  function valid(raw){
    if(!raw||!Array.isArray(raw.folders)||!Array.isArray(raw.designs))throw Error('The product catalog could not be read. Nothing was changed.');
    ['folders','designs'].forEach(function(type){var ids=new Set();raw[type].forEach(function(x){if(!x||typeof x.id!=='string'||!x.id||ids.has(x.id))throw Error('The product catalog contains an invalid or duplicate ID. Nothing was changed.');ids.add(x.id);});});
    return raw;
  }
  function normalize(raw){
    var doc=copy(valid(raw));doc.v=2;doc.hashes=doc.hashes||{};
    doc.folders.forEach(function(f){if(f.parentId==null)f.parentId=null;if(f.storeVisible==null)f.storeVisible=true;});
    var byId=new Map(doc.folders.map(function(f){return[f.id,f];}));
    doc.folders.forEach(function(f){var seen=new Set([f.id]),p=f.parentId;while(p){if(seen.has(p)||!byId.has(p))throw Error('A collection has an invalid parent. Nothing was changed.');seen.add(p);p=byId.get(p).parentId;}});
    return doc;
  }
  function path(doc,folderId){var result=[],f=doc.folders.find(function(x){return x.id===folderId;});while(f){result.unshift(f);f=doc.folders.find(function(x){return x.id===f.parentId;});}return result;}
  function source(d){return d.png||d.svg||'';}
  function migrate(raw,index,lists){
    var doc=copy(valid(raw));if(raw.v===2)return normalize(raw);
    var used=new Set(doc.designs.map(function(d){return d.id;}));
    (index&&index.collections||[]).forEach(function(c){
      if(!c||typeof c.id!=='string'||!Array.isArray(lists[c.id]))throw Error('An existing collection could not be read. Nothing was changed.');
      var f=doc.folders.find(function(f){return !f.parentId&&(f.id===c.id||key(f.name)===key(c.name));});
      if(!f){var fid='collection-'+c.id;while(doc.folders.some(function(x){return x.id===fid;}))fid+='-new';f={id:fid,parentId:null,name:c.name||'Collection'};doc.folders.push(f);}
      [['colors','storeColors'],['accent','storeAccent'],['icon','storeIcon'],['kicker','storeKicker']].forEach(function(pair){if(f[pair[1]]==null&&c[pair[0]]!=null)f[pair[1]]=copy(c[pair[0]]);});
      if(f.storeVisible==null)f.storeVisible=c.visible!==false;
      lists[c.id].forEach(function(row){
        if(!row||typeof row.src!=='string'||!row.src)throw Error('An existing product could not be read. Nothing was changed.');
        var d=doc.designs.find(function(d){return d.id===row.id||source(d)===row.src;});
        if(!d){var id=row.id||'product-'+key(c.id)+'-'+used.size;while(used.has(id))id+='-new';used.add(id);d={id:id,folderId:f.id,name:row.name||'Design',tags:['print']};d[/\.svg(?:[?#]|$)/i.test(row.src)||row.src.indexOf('data:image/svg')===0?'svg':'png']=row.src;doc.designs.push(d);}
        var trail=path(doc,d.folderId);
        if(!trail.length)d.folderId=f.id;
        else if(trail[0].id!==f.id){d.extraCollections=d.extraCollections||[];if(d.extraCollections.indexOf(f.id)<0)d.extraCollections.push(f.id);}
        if(!d.storeThumb&&row.thumb)d.storeThumb=row.thumb;
      });
    });
    var orphan=doc.designs.filter(function(d){return !doc.folders.some(function(f){return f.id===d.folderId;});});
    if(orphan.length){var other=doc.folders.find(function(f){return !f.parentId&&key(f.name)==='other';});if(!other){var oid='products-other';while(doc.folders.some(function(f){return f.id===oid;}))oid+='-new';other={id:oid,parentId:null,name:'Other'};doc.folders.push(other);}orphan.forEach(function(d){d.folderId=other.id;});}
    return normalize(doc);
  }
  function designs(doc,id,staff){
    var target=doc.folders.find(function(f){return f.id===id;});if(!target||(!staff&&target.storeVisible===false))return[];
    var seen=new Set();return doc.designs.filter(function(d){
      if(!source(d))return false;
      var trail=path(doc,d.folderId),primary=trail.length&&trail[0].id===id,extra=(d.extraCollections||[]).indexOf(id)>=0;
      if(!primary&&!extra)return false;
      if(!staff&&primary&&trail.some(function(f){return f.storeVisible===false;}))return false;
      var src=source(d);if(seen.has(src))return false;seen.add(src);return true;
    }).map(function(d){return{id:d.id,name:d.name||'Design',src:source(d),thumb:d.storeThumb||''};});
  }
  function collections(doc,staff){
    return doc.folders.filter(function(f){return !f.parentId&&(staff||(f.storeVisible!==false&&designs(doc,f.id,false).length));}).map(function(f){return{id:f.id,name:f.name||'Collection',kicker:f.storeKicker||'',colors:f.storeColors||['white','black','navy'],accent:f.storeAccent||'#1F4D3E',icon:f.storeIcon||f.cover||'',visible:f.storeVisible!==false};});
  }
  function mergeObject(base,mine,remote){
    var out=copy(remote||{});base=base||{};mine=mine||{};
    new Set(Object.keys(base).concat(Object.keys(mine))).forEach(function(k){
      if(same(base[k],mine[k]))return;
      if(!same(remote&&remote[k],base[k])&&!same(remote&&remote[k],mine[k]))throw Error('This product was edited elsewhere. Reopen the catalog before changing it again.');
      if(mine[k]===undefined)delete out[k];else out[k]=copy(mine[k]);
    });return out;
  }
  function mergeRows(base,mine,remote){
    var b=new Map(base.map(function(x){return[x.id,x];})),m=new Map(mine.map(function(x){return[x.id,x];})),out=new Map(remote.map(function(x){return[x.id,copy(x)];}));
    b.forEach(function(old,id){if(!m.has(id)){if(out.has(id)&&!same(out.get(id),old))throw Error('This collection changed elsewhere. Reopen the catalog before deleting it.');out.delete(id);}});
    m.forEach(function(row,id){var old=b.get(id),current=out.get(id);if(!old){if(current&&!same(row,current))throw Error('This product was added elsewhere. Reopen the catalog.');out.set(id,copy(row));}else if(!same(old,row)){if(!current)throw Error('This product was removed elsewhere. Reopen the catalog.');out.set(id,mergeObject(old,row,current));}});
    var common=function(rows){return rows.map(function(x){return x.id;}).filter(function(id){return b.has(id)&&m.has(id);});};
    var order=same(common(base),common(mine))?remote:mine;
    return order.map(function(x){return x.id;}).concat(Array.from(out.keys())).filter(function(id,i,a){return out.has(id)&&a.indexOf(id)===i;}).map(function(id){return out.get(id);});
  }
  function merge(base,mine,remote){
    base=normalize(base);mine=normalize(mine);remote=normalize(remote);
    var next=copy(remote);next.folders=mergeRows(base.folders,mine.folders,remote.folders);next.designs=mergeRows(base.designs,mine.designs,remote.designs);next.hashes=mergeObject(base.hashes,mine.hashes,remote.hashes);return normalize(next);
  }
  function missing(error){var status=Number(error&&(error.statusCode||error.status));return status===404||(status===400&&/^(?:Object not found|The resource was not found)$/i.test(error.message||''));}
  function create(client){
    var tail=Promise.resolve(), needed=false;
    async function readJSON(file,optional){
      var result=await client.storage.from('files').download(file+'?catalogRead='+Date.now());
      if(result.error){if(optional&&missing(result.error))return null;throw Error('Could not read the current products. Check your connection and try again.');}
      if(!result.data)throw Error('The current products are unavailable. Nothing was changed.');
      return JSON.parse(await result.data.text());
    }
    async function load(){
      var raw=await readJSON(FILE,true);if(!raw)raw={v:1,folders:[],designs:[],hashes:{}};
      valid(raw);needed=raw.v!==2;if(raw.v===2)return normalize(raw);
      var index=await readJSON('_store/collections.json',true)||{collections:[]};if(!Array.isArray(index.collections))throw Error('The existing collection list is incomplete.');
      var lists={};await Promise.all(index.collections.map(async function(c){if(!c||!/^[a-z0-9-]{1,40}$/i.test(c.id))throw Error('An existing collection ID is invalid.');var rows=await readJSON('_store/collection-'+c.id+'.json',true);if(!rows&&c.id==='utrgv')rows=await readJSON('_store/utrgv.json',true);if(rows&&!Array.isArray(rows.designs))throw Error('An existing product list is incomplete.');lists[c.id]=rows?rows.designs:[];}));
      return migrate(raw,index,lists);
    }
    function save(base,mine){
      base=copy(base);mine=copy(mine);
      var job=tail.then(async function(){var current=await load(),next=merge(base,mine,current);next.updatedAt=new Date().toISOString();var result=await client.storage.from('files').upload(FILE,new Blob([JSON.stringify(next)],{type:'application/json'}),{upsert:true,cacheControl:'0'});if(result.error)throw Error('Products were not saved. Check your connection and retry.');return next;});tail=job.catch(function(){});return job;
    }
    return{load:load,save:save,needsMigration:function(){return needed;}};
  }
  var api={FILE:FILE,normalize:normalize,migrate:migrate,collections:collections,designs:designs,merge:merge,create:create};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BrochCatalog=api;
})(typeof window!=='undefined'?window:this);
