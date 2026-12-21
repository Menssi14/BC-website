/* Identity v1: explicit selection or conservative capture from dedicated, usable fields. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BrochIdentity=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function text(v){return String(v==null?'':v).trim().replace(/\s+/g,' ').slice(0,300);}
  function phone(v){var raw=text(v);if(!/^\+?[\d().\s-]+$/.test(raw))return '';var n=raw.replace(/\D/g,'');if(n.length===11&&n[0]==='1')n=n.slice(1);return n.length===10?n:/^\+[1-9]/.test(raw)&&n.length>=7&&n.length<=15?n:'';}
  function email(v){var e=text(v).toLowerCase();return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)?e:'';}
  function unique(a,normalize){return Array.from(new Set((Array.isArray(a)?a:[]).map(normalize).filter(Boolean)));}
  function source(record,kind){
    record=record||{};
    var c=kind==='invoice'?record.cust||{}:record.customerInput||{name:record.custName===record.title&&record.source!=='quote'&&record.source!=='online'?'':record.custName,company:'',phones:[record.custPhone,record.contact],emails:[record.custEmail,record.customerEmail]};
    return {name:text(c.name),company:text(c.company),phones:unique(c.phones||[c.phone],phone),emails:unique(c.emails||[c.email],email)};
  }
  function quote(record){
    return !!(record&&(record.isQuote===true||record.quote===true||record.source==='quote'&&!(record.isQuote===false&&record.quoteAcceptedAt)||['quote','quotation','estimate'].includes(text(record.type).toLowerCase())||['quote','quotation','estimate'].includes(text(record.status).toLowerCase())));
  }
  function usableName(v){
    return /\p{L}/u.test(v)&&!/^(?:unknown|anonymous|n\/?a|none|no name|name needed|customer|guest|walk[ -]?in|not provided|sin nombre|test|sample|quote|order|invoice)$/i.test(v);
  }
  function captureSource(record,kind){
    if(!record||quote(record)||record.deleted||record.trashed||record.drafting||record.isNew||record.customerUnlinked)return null;
    var c=source(record,kind);
    if(kind==='order'){
      // Pre-migration custName often meant job title. Never recover a title as a person.
      var submitted=record.customerInput;
      if(!submitted&&!(record.source==='quote'&&record.quoteAcceptedAt))return null;
      if(submitted&&!record.quoteAcceptedAt&&(submitted.submitted||text(record.title).toLowerCase()===c.name.toLowerCase()&&!c.company))return null;
      if(!submitted&&record.source==='online')return null;
    }
    if(!usableName(c.name))c.name='';
    if(!usableName(c.company))c.company='';
    if(!c.name&&!c.company||!c.phones.length&&!c.emails.length)return null;
    return c;
  }
  function shares(a,b){
    return a.phones.some(function(v){return b.phones.includes(v);})||a.emails.some(function(v){return b.emails.includes(v);});
  }
  function sameName(a,b){
    var n=text(a.name).toLowerCase(),m=text(b.name).toLowerCase(),c=text(a.company).toLowerCase(),d=text(b.company).toLowerCase();
    return (!n||!m||n===m)&&(!c||!d||c===d)&&!!(n&&n===m||c&&c===d);
  }
  function compatible(a,b){return sameName(a,b)&&(!a.phones.length||!b.phones.length||a.phones.some(function(v){return b.phones.includes(v);}))&&(!a.emails.length||!b.emails.length||a.emails.some(function(v){return b.emails.includes(v);}));}
  function capturePlan(identity,profiles){
    if(!identity)return {action:'ignore'};
    var matches=[],same=[];
    (profiles||[]).forEach(function(p){
      if(p.mergedInto)return;
      var fields={name:p.name,company:p.company,phones:unique(p.phones,phone),emails:unique(p.emails,email)};
      if(shares(identity,fields))matches.push({p:p,fields:fields});
      else if(!p.deletedAt&&(fields.phones.length||fields.emails.length)&&sameName(identity,fields))same.push(p);
    });
    if(matches.some(function(m){return m.p.deletedAt;}))return {action:'ignore'};
    var owners=matches.map(function(m){return m.p;});
    if(matches.length>1)return {action:'review',reason:'Contact details are shared by multiple customers.',matches:owners};
    if(matches.length===1){
      var m=matches[0];
      if(!sameName(identity,m.fields)||!identity.phones.every(function(v){return m.fields.phones.includes(v);})||!identity.emails.every(function(v){return m.fields.emails.includes(v);}))return {action:'review',reason:'The supplied name or contact details differ from the saved customer.',matches:owners};
      return {action:'link',customerId:m.p.id};
    }
    if(same.length)return {action:'review',reason:'A customer with this name has different contact details.',matches:same};
    return {action:'create'};
  }
  function confirmed(link,kind,id){
    if(!(link&&link.kind===kind&&link.recordId===String(id)&&link.customerId&&link.identityVersion===1&&link.confirmed===true&&link.confirmationId))return false;
    if(link.method==='staff')return true;
    var e=link.evidence;
    return link.method==='structured-fields'&&!!e&&(usableName(text(e.name))||usableName(text(e.company)))&&(unique(e.phones,phone).length>0||unique(e.emails,email).length>0)&&['order','invoice'].includes(kind);
  }
  function conflicts(identity,person,profiles){
    var ids=new Set();(profiles||[]).forEach(function(p){if((p.phones||[]).some(function(v){return identity.phones.includes(phone(v));})||(p.emails||[]).some(function(v){return identity.emails.includes(email(v));}))ids.add(p.id);});
    var other=[...ids].some(function(id){return id!==person.id;});
    var phoneMismatch=identity.phones.length&&(person.phones||[]).some(phone)&&!identity.phones.some(function(v){return (person.phones||[]).some(function(n){return phone(n)===v;});});
    var emailMismatch=identity.emails.length&&(person.emails||[]).some(email)&&!identity.emails.some(function(v){return (person.emails||[]).some(function(n){return email(n)===v;});});
    var names=[person.name,person.company].concat(person.aliases||[]).map(function(n){return text(n).toLowerCase();}).filter(Boolean);
    var nameMismatch=!!(identity.name&&names.length&&!names.includes(identity.name.toLowerCase()));
    var companyMismatch=!!(identity.company&&person.company&&text(identity.company).toLowerCase()!==text(person.company).toLowerCase());
    return {otherCustomer:other,phoneMismatch:!!phoneMismatch,emailMismatch:!!emailMismatch,nameMismatch:nameMismatch,companyMismatch:companyMismatch,
      needsReview:other||!!phoneMismatch||!!emailMismatch||nameMismatch||companyMismatch};
  }
  return {version:1,text:text,phone:phone,email:email,source:source,quote:quote,captureSource:captureSource,capturePlan:capturePlan,shares:shares,compatible:compatible,confirmed:confirmed,conflicts:conflicts};
});
