/* Saved order edits, owned by the order itself. No secondary persistence. */
(function(root){
  'use strict';
  var fields=[
    ['Title','title'],['Service','type'],['Notes','body'],['Customer name','custName'],
    ['Company','company'],['Due date','due'],['Due preset','duePreset'],['Priority','urgency'],['Stage','stage'],
    ['Design ready','designReady'],['Payment status','payStatus'],['Balance due','balanceDue'],
    ['Payment locked','payLocked'],['Quote','isQuote'],['Read first','minimalist'],
    ['Purchasing status','buyStatus'],['Trash','trashed'],['Trash reason','trashReason']
  ];
  var itemFields=['surface','size','color','material','placement','name'];
  function value(v){return v==null?'':typeof v==='boolean'?v:String(v);}
  function text(v){
    v=value(v);
    if(typeof v!=='string')return v;
    // Never persist embedded photo data as an edit value.
    return v.replace(/data:[^\s"'<>]+/gi,'[embedded data omitted]');
  }
  function itemGroups(o){
    var groups=new Map();
    (Array.isArray(o.items)?o.items:[]).forEach(function(it){
      if(!it)return;
      var row=itemFields.map(function(k){return text(it[k]);});
      if(!row.some(Boolean))return;
      var key=JSON.stringify(row);
      groups.set(key,(groups.get(key)||0)+1);
    });
    return groups;
  }
  function project(o){
    var values=fields.map(function(f){
      var v=o[f[1]];
      if(['trashed','designReady','payLocked','isQuote','minimalist'].includes(f[1]))return !!v;
      if(f[1]==='trashReason'&&!o.trashed)return '';
      return value(v);
    });
    return {values:values,items:itemGroups(o),contacts:[value(o.customerId),value(o.custPhone||o.contact),value(o.custEmail)],images:(o.images||[]).slice()};
  }
  function entries(o){return o&&Array.isArray(o.editLog)?o.editLog.filter(function(e){return e&&typeof e.id==='string'&&Number.isFinite(e.at)&&Array.isArray(e.changes);}):[];}
  function combined(){
    var map=new Map();
    Array.from(arguments).forEach(function(o){entries(o).forEach(function(e){if(!map.has(e.id))map.set(e.id,e);});});
    return Array.from(map.values()).sort(function(a,b){return a.at-b.at||a.id.localeCompare(b.id);});
  }
  function merge(target){
    // Local and remote edits can be unioned without replacing the content winner.
    var list=combined.apply(null,arguments);
    if(list.length)target.editLog=list;else delete target.editLog;
    return target;
  }
  function without(o){var copy=Object.assign({},o);delete copy.editLog;return copy;}
  function capture(orders,normalize){
    var map=new Map();
    if(!Array.isArray(orders))return null;
    orders.forEach(function(o){
      if(!o||!o.id)return;
      var normalized=normalize?normalize(Object.assign({},o)):o;
      map.set(o.id,{snapshot:project(normalized),editLog:entries(o).slice()});
    });
    return map;
  }
  function delta(a,b){
    var out=[];
    function add(field,before,after){out.push({field:field,before:before,after:after});}
    fields.forEach(function(f,i){
      var old=a.values[i],now=b.values[i];
      if(old===now)return;
      // For unusually long notes, record the changed text, not a copy of the entire note.
      if(typeof old==='string'&&typeof now==='string'&&old.length+now.length>1200){
        var start=0,end=0;
        while(start<old.length&&start<now.length&&old[start]===now[start])start++;
        while(end<old.length-start&&end<now.length-start&&old[old.length-1-end]===now[now.length-1-end])end++;
        var clipped=function(s){s=text(s);return s.length>8000?s.slice(0,8000)+' [remaining changed text omitted]':s;};
        add(f[0]+' (change at character '+(start+1)+')',clipped(old.slice(start,old.length-end)),clipped(now.slice(start,now.length-end)));
      }else add(f[0],text(old),text(now));
    });
    var count=function(g){return Array.from(g.values()).reduce(function(n,v){return n+v;},0);};
    var oldCount=count(a.items),newCount=count(b.items);
    if(oldCount!==newCount)add('Quantity',oldCount,newCount);
    new Set(Array.from(a.items.keys()).concat(Array.from(b.items.keys()))).forEach(function(k){
      var old=a.items.get(k)||0,now=b.items.get(k)||0;
      if(old!==now)add('Item · '+JSON.parse(k).map(function(v,i){return v?itemFields[i]+': '+v:'';}).filter(Boolean).join(' / '),old,now);
    });
    ['Customer link','Phone','Email'].forEach(function(label,i){if(a.contacts[i]!==b.contacts[i])add(label,a.contacts[i]?'Set':'Not set',b.contacts[i]?'Changed / set':'Removed');});
    if(JSON.stringify(a.images)!==JSON.stringify(b.images))add('Attachments',a.images.length+' attached',b.images.length+' attached'+(a.images.length===b.images.length?' (changed)':''));
    return out;
  }
  function eventId(){return root.crypto&&typeof root.crypto.randomUUID==='function'?root.crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);}
  function prepare(before,orders,at,source){
    return orders.map(function(o){
      var copy=Object.assign({},o);
      if(!before)return copy;
      var previous=before.get(o.id);
      merge(copy,previous);
      var changes=previous?delta(previous.snapshot,project(o)):[];
      if(!previous||changes.length){
        var e={id:eventId(),at:at,source:source,kind:previous?'edited':'created',changes:changes};
        copy.editLog=entries(copy).concat(e).sort(function(a,b){return a.at-b.at||a.id.localeCompare(b.id);});
      }
      return copy;
    });
  }
  function commit(orders,saved){
    var map=new Map(saved.map(function(o){return [o.id,o];}));
    orders.forEach(function(o){if(map.has(o.id))merge(o,map.get(o.id));});
  }
  function page(o,limit,before){
    var all=combined(o).reverse();
    var start=before?all.findIndex(function(e){return e.id===before;})+1:0;
    if(before&&start===0)throw Error('That edit history page is no longer available. Start again.');
    var size=Math.max(1,Math.min(25,Math.floor(Number(limit)||15)));
    var records=all.slice(start,start+size);
    return {records:records,total:all.length,next:start+size<all.length?records[records.length-1].id:null,startedAt:all.length?all[all.length-1].at:null,note:'Recorded saved changes only. Older edits may predate tracking. The save time is the device time; individual staff identity is not available.'};
  }
  root.BrochOrderAudit={capture:capture,prepare:prepare,merge:merge,commit:commit,without:without,page:page};
})(typeof globalThis!=='undefined'?globalThis:this);
