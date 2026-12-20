(function(root){
  'use strict';
  function install(options){
    var dialog,frame,previous;
    function send(data){if(frame&&frame.contentWindow)frame.contentWindow.postMessage(data,location.origin);}
    function close(){if(dialog&&dialog.open)dialog.close();if(previous&&previous.isConnected)previous.focus();}
    function mount(){
      if(dialog)return;
      dialog=document.createElement('dialog');dialog.className='sl-dialog';dialog.id='store-library-dialog';dialog.setAttribute('aria-labelledby','sl-title');
      var head=document.createElement('header');head.className='sl-head';
      var title=document.createElement('div'),label=document.createElement('small');label.textContent='STORE ADMIN';
      var heading=document.createElement('h2');heading.id='sl-title';heading.textContent='Product catalog';title.append(label,heading);
      var back=document.createElement('button');back.type='button';back.className='sl-button sl-quiet';back.textContent='Back to store';back.onclick=close;head.append(title,back);
      var note=document.createElement('p');note.className='sl-note';note.textContent='Your designs are your products. Show or hide each collection in the store.';
      frame=document.createElement('iframe');frame.className='sl-frame';frame.title='Product catalog';
      frame.onload=function(){if(options.isAdmin())send('bc-admin-on');};
      dialog.append(head,note,frame);document.body.append(dialog);dialog.addEventListener('cancel',function(e){e.preventDefault();close();});
      frame.src='/assets/store-design-library.html';
      window.addEventListener('message',function(e){
        if(e.origin!==location.origin||e.source!==frame.contentWindow)return;
        if(e.data&&e.data.type==='bc-library-changed'){Promise.resolve(options.onChanged()).catch(function(){note.textContent='Catalog saved. Reopen the store to see the latest products.';});return;}
        if(!options.isAdmin())return;
        if(e.data&&e.data.type==='bc-library-ready')send('bc-admin-on');
        if(e.data&&e.data.type==='bc-library-close')close();
        if(e.data&&e.data.type==='bc-catalog-appearance')Promise.resolve(options.appearance(e.data.id)).catch(function(){note.textContent='Could not open collection settings. Reopen the catalog and retry.';});
      });
    }
    return{open:function(){if(!options.isAdmin())return;mount();previous=document.activeElement;if(!dialog.open)dialog.showModal();send('bc-admin-on');},lock:function(){send('bc-admin-off');close();},refresh:function(){send('bc-library-reload');}};
  }
  var api={install:install};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BrochStoreLibrary=api;
})(typeof window!=='undefined'?window:this);
