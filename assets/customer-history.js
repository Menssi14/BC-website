/* Broch customer history v2. Text-only facts; original records own all files. */
(function(root,factory){
  var api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BrochCustomerHistory=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  var DAY=86400000, MESSAGE_DAYS=90, TRASH_DAYS=10;
  function text(value,max){
    return String(value==null?'':value).replace(/data:[^\s]+/gi,'[file omitted]').replace(/\s+/g,' ').trim().slice(0,max||160);
  }
  function stamp(value){return Number.isFinite(value)&&value>0?Math.trunc(value):0;}
  function amount(value){return Number.isSafeInteger(value)&&value>=0?value:0;}
  function snapshot(input){
    if(!input||!['order','invoice'].includes(input.kind)||!input.id)return null;
    var row={v:2,kind:input.kind,id:text(input.id,100),customerId:'',
      title:text(input.title)||'Untitled order',revision:stamp(input.revision),createdAt:stamp(input.createdAt)};
    if(input.kind==='order')Object.assign(row,{stage:text(input.stage,50),quote:!!input.quote,
      trashed:!!input.trashed,deleted:!!input.deleted,completed:!!input.completed});
    else Object.assign(row,{total:amount(input.total),paid:amount(input.paid),deleted:!!input.deleted});
    return row;
  }
  function valid(event){
    var h=event&&event.patch&&event.patch.history;
    return !!(event&&event.v===2&&/^ch-[a-f0-9]{64}$/.test(event.eid)&&stamp(event.at)&&h&&
      h.v===2&&['order','invoice'].includes(h.kind)&&h.id&&h.customerId===''&&event.customerId===''&&
      Number.isFinite(h.revision)&&typeof h.summary==='string'&&h.summary.length<=300);
  }
  function signature(h){
    if(h.kind==='order'&&h.deleted)return '["deleted"]';
    return JSON.stringify(h.kind==='order'?[h.stage,h.quote,h.trashed,h.deleted,h.completed]:[h.total,h.paid,h.deleted]);
  }
  function latest(events,row){
    return Object.values(events||{}).filter(valid).filter(function(e){var h=e.patch.history;
      return h.kind===row.kind&&h.id===row.id&&h.customerId===row.customerId;
    }).sort(function(a,b){return b.patch.history.revision-a.patch.history.revision||b.at-a.at||b.eid.localeCompare(a.eid);})[0];
  }
  function summary(row,previous){
    if(row.kind==='invoice'){
      if(row.deleted)return 'Invoice deleted · summary kept';
      if(!previous)return 'Invoice on file';
      if(row.paid!==previous.paid)return 'Paid amount updated on invoice';
      return 'Invoice total updated';
    }
    if(row.deleted)return 'Cleared from Trash · summary kept';
    if(!previous)return (row.quote?'Quote':'Order')+' on file'+(row.trashed?' · '+(row.completed?'Completed':'In Trash'):row.stage?' · '+row.stage:'');
    if(row.trashed&&!previous.trashed)return row.completed?'Completed · moved to Trash':'Moved to Trash';
    if(!row.trashed&&previous.trashed)return 'Restored to orders';
    if(previous.quote&&!row.quote)return 'Quote became an order';
    if(row.stage!==previous.stage)return 'Moved to '+(row.stage||'New');
    return 'Order status updated';
  }
  async function plan(input,events,now,cryptoAPI){
    var row=snapshot(input);if(!row)return null;
    var old=latest(events,row),previous=old&&old.patch.history;
    if(row.kind==='invoice'&&row.deleted&&previous){row.total=previous.total;row.paid=previous.paid;}
    if(previous&&(row.revision<previous.revision||signature(row)===signature(previous)))return null;
    // Same source revision/state on two devices has one immutable event ID.
    var key=JSON.stringify([2,row.kind,row.id,row.customerId,row.revision,signature(row)]);
    var bytes=await cryptoAPI.subtle.digest('SHA-256',new TextEncoder().encode(key));
    var eid='ch-'+Array.from(new Uint8Array(bytes)).map(function(b){return b.toString(16).padStart(2,'0');}).join('');
    if(events[eid])return null;
    row.summary=summary(row,previous);
    return {v:2,eid:eid,customerId:row.customerId,at:stamp(now),patch:{history:row}};
  }
  function expiredMessage(e,now){
    return !!(e&&e.patch&&Object.keys(e.patch).length===1&&typeof e.patch.activity==='string'&&stamp(e.at)&&e.at+MESSAGE_DAYS*DAY<=now);
  }
  function photosAvailable(order,now){
    return !!(order&&!order.deleted&&(!order.trashed||(stamp(order.trashedAt)&&now<order.trashedAt+TRASH_DAYS*DAY)));
  }
  function page(events,customerId,resolveOwner,limit,before){
    limit=Math.max(1,Math.min(100,Math.trunc(Number(limit)||40)));
    var seen=new Set(),rows=Object.values(events||{}).filter(valid).filter(function(e){return resolveOwner(e)===customerId;})
      .sort(function(a,b){return a.at-b.at||a.eid.localeCompare(b.eid);}).filter(function(e){
        var h=e.patch.history,key=JSON.stringify([h.kind,h.id,h.revision,signature(h)]);
        if(seen.has(key))return false;seen.add(key);return true;
      }).reverse();
    if(before){var start=rows.findIndex(function(e){return e.eid===before;});if(start<0)return {records:[],next:null,total:rows.length};rows=rows.slice(start+1);}
    return {records:rows.slice(0,limit),next:rows.length>limit?rows[limit-1].eid:null,total:rows.length};
  }
  return {version:2,messageDays:MESSAGE_DAYS,trashDays:TRASH_DAYS,snapshot:snapshot,valid:valid,latest:latest,plan:plan,
    signature:signature,expiredMessage:expiredMessage,photosAvailable:photosAvailable,page:page,text:text};
});

// Load the shared directory interaction module on the two existing customer
// screens. Keep the history engine pure in Node and other nonbrowser consumers.
if(typeof document!=='undefined'&&document.currentScript&&document.head){
  var customerActionsStyle=document.createElement('link');
  customerActionsStyle.rel='stylesheet';customerActionsStyle.href='/assets/customer-profile.css?v=20261222-hold';
  document.head.appendChild(customerActionsStyle);
  var customerActionsScript=document.createElement('script');
  customerActionsScript.src='/assets/customer-profile-actions.js?v=20261222-hold';
  customerActionsScript.async=true;
  document.head.appendChild(customerActionsScript);
}
