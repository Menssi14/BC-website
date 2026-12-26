/* Staff-recorded payments are append-only. An exclusive Storage upload reserves
   the next slot on an invoice, even when two staff devices try at once. */
(function(root){
  'use strict';
  var methods=Object.freeze({cash:'Cash',cashapp:'Cash App',zelle:'Zelle',card:'Card',bank:'Bank transfer / ACH'});
  var dir='_invoices/recorded-payments-v1', cacheKey='bc-invoice-payments-v1';
  var filenamePattern=/^[a-f0-9]+-[1-9][0-9]*\.json$/;
  function file(invoice,slot){
    return Array.from(new TextEncoder().encode(invoice),function(byte){return byte.toString(16).padStart(2,'0');}).join('')+'-'+slot+'.json';
  }
  function valid(row){
    return row&&row.version===1&&typeof row.invoice==='string'&&row.invoice.length>0&&row.invoice.length<=100&&
      Number.isSafeInteger(row.slot)&&row.slot>0&&typeof row.id==='string'&&/^[a-f0-9-]{36}$/.test(row.id)&&
      Object.hasOwn(methods,row.method)&&Number.isSafeInteger(row.amount)&&row.amount>0&&Number.isFinite(row.at);
  }
  function cents(value){
    var match=/^(?:([0-9]+)(?:\.([0-9]{0,2}))?|\.([0-9]{1,2}))$/.exec(String(value).trim());
    if(!match)return 0;
    var amount=Number(match[1]||0)*100+Number((match[2]||match[3]||'').padEnd(2,'0'));
    return Number.isSafeInteger(amount)?amount:0;
  }
  function create(options){
    var records=new Map(), pendingRead;
    try{
      var saved=JSON.parse(options.local.getItem(cacheKey)||'[]');
      saved.filter(valid).forEach(function(row){records.set(file(row.invoice,row.slot),row);});
    }catch(_){}
    function remember(name,row){
      records.set(name,row);
      try{options.local.setItem(cacheKey,JSON.stringify(Array.from(records.values())));}catch(_){}
    }
    function rows(invoice){
      return Array.from(records.values()).filter(function(row){return invoice===undefined||row.invoice===invoice;});
    }
    function requestKey(invoice){return cacheKey+':pending:'+invoice;}
    function pending(invoice){
      try{var row=JSON.parse(options.local.getItem(requestKey(invoice))||'null');return valid(row)&&row.invoice===invoice?row:null;}catch(_){return null;}
    }
    async function read(storage,name){
      var result=await storage.download(dir+'/'+name);
      if(!result||result.error||!result.data)throw Error('Could not read recorded payments.');
      var row=JSON.parse(await result.data.text());
      if(!valid(row)||file(row.invoice,row.slot)!==name)throw Error('A payment record could not be verified.');
      return row;
    }
    function refresh(){
      if(pendingRead)return pendingRead;
      pendingRead=(async function(){
        var storage=options.storage();
        if(!storage)throw Error('Connect to the cloud to check recorded payments.');
        var limit=250, offset=0;
        while(true){
          var page=await storage.list(dir,{limit:limit,offset:offset,sortBy:{column:'name',order:'asc'}});
          if(!page||page.error||!Array.isArray(page.data))throw Error('Could not check recorded payments.');
          var files=page.data.filter(function(item){return filenamePattern.test(item.name)&&!records.has(item.name);});
          for(var i=0;i<files.length;i+=8){
            await Promise.all(files.slice(i,i+8).map(async function(item){remember(item.name,await read(storage,item.name));}));
          }
          if(page.data.length<limit)return;
          offset+=limit;
        }
      })().finally(function(){pendingRead=null;});
      return pendingRead;
    }
    async function save(invoice,method,amount,balanceBeforeRecordedPayments){
      await refresh();
      var previous=pending(invoice), existing=rows(invoice);
      var balance=balanceBeforeRecordedPayments-existing.reduce(function(total,row){return total+row.amount;},0);
      if(previous&&(previous.method!==method||previous.amount!==amount))throw Error('Check the previous payment before recording another.');
      if(!previous){
        if(!Object.hasOwn(methods,method)||!Number.isSafeInteger(amount)||amount<=0||amount>balance)throw Error('Enter an amount within the current balance.');
        var slot=existing.reduce(function(last,row){return Math.max(last,row.slot);},0)+1;
        previous={version:1,invoice:invoice,slot:slot,id:options.id(),method:method,amount:amount,at:Date.now()};
        if(!valid(previous))throw Error('This invoice number cannot be used to record a payment.');
        options.local.setItem(requestKey(invoice),JSON.stringify(previous));
      }
      var storage=options.storage(), name=file(invoice,previous.slot), confirmed=records.get(name);
      if(!confirmed){
        if(previous.amount>balance)throw Error('The balance changed. Verify the previous payment before recording another.');
        try{
          var result=await storage.upload(dir+'/'+name,new Blob([JSON.stringify(previous)],{type:'application/json'}),{upsert:false,cacheControl:'0'});
          if(result&&!result.error)confirmed=previous;
        }catch(_){}
        if(!confirmed){
          try{confirmed=await read(storage,name);}catch(_){throw Error('Save could not be confirmed. Retry the same payment to check it safely.');}
        }
      }
      remember(name,confirmed);
      options.local.removeItem(requestKey(invoice));
      if(confirmed.id!==previous.id)throw Error('Another device recorded a payment first. Check the new balance and review this payment again.');
      return confirmed;
    }
    return {refresh:refresh,rows:rows,pending:pending,save:save};
  }
  root.BrochInvoicePayments=Object.freeze({create:create,cents:cents,methods:methods});
})(globalThis);
