/* Read-only edit-log tab for the existing Order History dialog. */
(function(root){
  'use strict';
  function mount(options){
    var list=options.list,status=options.status,search=options.search,active=false,rows=[],serial=0,loading=false,error='';
    function el(tag,label,cls){
      var node=document.createElement(tag);
      if(label!=null)node.textContent=label;
      if(cls)node.className=cls;
      return node;
    }
    function button(label,fn){
      var b=el('button',label,'history-edit-page');b.type='button';b.addEventListener('click',fn);return b;
    }
    function format(v){return v===''?'(empty)':typeof v==='boolean'?(v?'Yes':'No'):String(v);}
    function eventText(e){
      var date=new Date(e.at).toLocaleString('en-US',{timeZone:'America/Chicago',dateStyle:'medium',timeStyle:'short'});
      return [date+' CT · '+e.source,e.kind==='created'?'Order first saved':''].concat(e.changes.map(function(c){return c.field+': '+format(c.before)+' → '+format(c.after);})).filter(Boolean).join('\n');
    }
    function render(){
      if(!active)return;
      list.replaceChildren();
      if(loading){status.textContent='Loading current orders…';return;}
      if(error){status.textContent=error;return;}
      var q=search.value.trim().toLowerCase();
      var matches=rows.filter(function(r){return !options.isDeleted(r.id)&&(!q||[r.title,r.number,r.customer,r.trashed?'trash':''].join(' ').toLowerCase().includes(q));});
      status.textContent=matches.length+' '+(matches.length===1?'order':'orders')+' · Logs are removed when orders are permanently deleted';
      if(!matches.length){list.append(el('p',q?'No matching current orders.':'No current orders.'));return;}
      matches.forEach(function(r){
        var details=el('details',null,'history-record'),summary=el('summary'),body=el('div');
        details.dataset.editOrderId=r.id;
        summary.append(el('span',r.title,'history-edit-title'),el('small',[r.number,r.trashed?'Trash':'',r.count?r.count+' saved '+(r.count===1?'entry':'entries'):'No recorded edits'].filter(Boolean).join(' · '),'history-edit-meta'));
        details.append(summary,body);list.append(details);
        var detailSerial=0;
        async function load(before){
          var seq=++detailSerial,view=serial;
          body.replaceChildren(el('pre','Reading saved changes…'));
          try{
            var order=await options.readOrder(r.id);
            if(!active||view!==serial||seq!==detailSerial||!details.open||!list.contains(details))return;
            if(options.isDeleted(r.id)){remove(r.id);return;}
            var page=root.BrochOrderAudit.page(order,25,before);
            body.replaceChildren();
            if(!page.records.length)body.append(el('pre','No recorded edits yet. Changes from before tracking began are unavailable.'));
            page.records.forEach(function(e){body.append(el('pre',eventText(e),'history-edit-entry'));});
            if(page.next||before){
              var nav=el('div',null,'history-edit-pages');
              if(before)nav.append(button('Latest changes',function(){load(null);}));
              if(page.next)nav.append(button('Earlier changes',function(){load(page.next);}));
              body.append(nav);
            }
          }catch(e){
            if(!active||view!==serial||seq!==detailSerial||!details.open||!list.contains(details))return;
            if(options.isDeleted(r.id)){remove(r.id);return;}
            body.replaceChildren(el('pre',e.message||'Could not read saved changes.'));
          }
        }
        details.addEventListener('toggle',function(){if(details.open)load(null);else{detailSerial++;body.replaceChildren();}});
      });
    }
    async function refresh(){
      if(!active)return;
      var seq=++serial;rows=[];loading=true;error='';render();
      try{
        var orders=await options.readOrders();
        if(!active||seq!==serial)return;
        rows=orders.filter(function(o){return !options.isDeleted(o.id);}).map(function(o){
          return {id:o.id,title:options.title(o),number:options.number(o),customer:o.custName||'',trashed:!!o.trashed,count:root.BrochOrderAudit.page(o,1).total,updated:o.updatedAt||o.createdAt||0};
        }).sort(function(a,b){return b.updated-a.updated;});
      }catch(e){if(!active||seq!==serial)return;error=e.message||'Could not read current orders.';}
      if(active&&seq===serial){loading=false;render();}
    }
    function open(){active=true;return refresh();}
    function close(){if(!active)return;active=false;serial++;rows=[];error='';loading=false;list.replaceChildren();status.textContent='';}
    function remove(id){
      if(!active)return;
      var count=rows.length;rows=rows.filter(function(r){return r.id!==id;});
      if(count!==rows.length)render();
    }
    return {open:open,close:close,refresh:refresh,paint:render,isActive:function(){return active;},remove:remove};
  }
  root.BrochOrderAuditHistory={mount:mount};
})(typeof globalThis!=='undefined'?globalThis:this);
