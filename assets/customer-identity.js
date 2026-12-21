/* Identity v1: a job label and a legacy customerId are never identity proof. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BrochIdentity=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function text(v){return String(v==null?'':v).trim().replace(/\s+/g,' ').slice(0,300);}
  function phone(v){var raw=text(v),n=raw.replace(/\D/g,'');if(n.length===11&&n[0]==='1')n=n.slice(1);return n.length===10?n:/^\+[1-9]/.test(raw)&&n.length>=7&&n.length<=15?n:'';}
  function email(v){var e=text(v).toLowerCase();return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)?e:'';}
  function unique(a,normalize){return Array.from(new Set((a||[]).map(normalize).filter(Boolean)));}
  function source(record,kind){
    record=record||{};
    var c=kind==='invoice'?record.cust||{}:record.customerInput||{name:record.custName,company:'',phones:[record.custPhone,record.contact],emails:[record.custEmail,record.customerEmail]};
    return {name:text(c.name),company:text(c.company),phones:unique(c.phones||[c.phone],phone),emails:unique(c.emails||[c.email],email)};
  }
  function confirmed(link,kind,id){
    return !!(link&&link.kind===kind&&link.recordId===String(id)&&link.customerId&&link.identityVersion===1&&link.confirmed===true&&link.method==='staff'&&link.confirmationId);
  }
  function conflicts(identity,person,profiles){
    var ids=new Set();(profiles||[]).forEach(function(p){if((p.phones||[]).some(function(v){return identity.phones.includes(phone(v));})||(p.emails||[]).some(function(v){return identity.emails.includes(email(v));}))ids.add(p.id);});
    var other=[...ids].some(function(id){return id!==person.id;});
    var phoneMismatch=identity.phones.length&&(person.phones||[]).some(phone)&&!identity.phones.some(function(v){return (person.phones||[]).some(function(n){return phone(n)===v;});});
    var emailMismatch=identity.emails.length&&(person.emails||[]).some(email)&&!identity.emails.some(function(v){return (person.emails||[]).some(function(n){return email(n)===v;});});
    var names=[person.name,person.company].concat(person.aliases||[]).map(function(n){return text(n).toLowerCase();}).filter(Boolean);
    var nameMismatch=!!(identity.name&&names.length&&!names.includes(identity.name.toLowerCase())&&!identity.company);
    return {otherCustomer:other,phoneMismatch:!!phoneMismatch,emailMismatch:!!emailMismatch,nameMismatch:nameMismatch,
      needsReview:other||!!phoneMismatch||!!emailMismatch||nameMismatch};
  }
  return {version:1,text:text,phone:phone,email:email,source:source,confirmed:confirmed,conflicts:conflicts};
});
