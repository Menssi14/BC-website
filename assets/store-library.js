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

/* Storefront intake adapter. Installed after the classic store script has
   defined its checkout handler. Keep this in the shared asset until the
   legacy embedded admin setup can be removed without interrupting the shop. */
(function(root){
  'use strict';
  // Keep a stable order reference across a failed or interrupted pickup submission.
  // Only the digest and random order ID are retained on this device.
  let pendingPickup = null;
  const PICKUP_ATTEMPT_KEY = 'bc-pickup-attempt-v1';
  async function pickupAttempt(signature) {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(signature));
    const fingerprint = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2,'0')).join('');
    if (pendingPickup && pendingPickup.fingerprint === fingerprint) return pendingPickup;
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(PICKUP_ATTEMPT_KEY) || 'null'); } catch (_) {}
    const id = saved && saved.fingerprint === fingerprint && /^o[a-z0-9-]{8,80}$/i.test(saved.id) &&
      Date.now() - saved.at < 86400000 ? saved.id : 'o' + crypto.randomUUID();
    pendingPickup = { fingerprint, id, at: Date.now(), order: null };
    try { sessionStorage.setItem(PICKUP_ATTEMPT_KEY, JSON.stringify({fingerprint,id,at:pendingPickup.at})); } catch (_) {}
    return pendingPickup;
  }

  async function placeUnpaidOrder(phone) {
    const btn = $('co-pay-btn');
    btn.disabled = true;
    btn.textContent = 'Placing order\u2026';
    $('co-status').textContent = '';
    try {
      const phone10 = phone.slice(-10);
      const phonePretty = '(' + phone10.slice(0,3) + ') ' + phone10.slice(3,6) + '-' + phone10.slice(6);
      const emailVal = ($('co-email').value || '').trim();
      const custEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailVal) ? emailVal : '';
      const t = checkoutTotals();
      const pmName = { person: 'IN PERSON at pickup', cashapp: 'CASH APP', zelle: 'ZELLE' }[payMethod] || payMethod;
      const attempt = await pickupAttempt(JSON.stringify([phone10,custEmail,payMethod,Math.round(t.total*100),cart]));
      const oid = attempt.id;

      if (!attempt.order) {
        const lines = [];
        lines.push('\ud83d\uded2 ONLINE ORDER \u2014 \ud83c\udfec PICKUP');
        lines.push('\u26a0\ufe0f NOT PAID YET \u2014 paying by ' + pmName);
        lines.push('');
        if (phonePretty) lines.push('\ud83d\udcde ' + phonePretty);
        if (custEmail) lines.push('\u2709\ufe0f ' + custEmail);
        lines.push('');
        lines.push('\u2014 Items \u2014');
        lines.push(cartItemsText());
        lines.push('');
        lines.push('\ud83d\udcb5 Total due: ' + fmt(t.total));

        // Store original artwork once on the NAS, rather than duplicating
        // its full data URL in the order manifest. Small inline fallbacks
        // are retained if the NAS is unreachable; no picture is silently lost.
        const originals = builtOriginals();
        const previewRefs = await dropStashImages(builtMockups(), oid);
        const originalRefs = await dropStashImages(originals.map(a=>a.dataUrl), oid);
        if (originalRefs.length !== originals.length) throw new Error('Artwork upload incomplete');
        const images = previewRefs.concat(originalRefs).slice(0,6);
        const artwork = originals.map((a,i)=>{
          const ref=originalRefs[i], imageIndex=images.indexOf(ref);
          return {filename:a.filename||a.name||'',mime:a.mime||a.type||'',bytes:Number(a.bytes)||undefined,
            ...(imageIndex>=0?{imageIndex}:{ref})};
        });
        attempt.order = {id:oid,type:dropOrderType()||(hasDtfInCart()?'DTF':'NOTE'),
          phone:phone10,email:custEmail,amountCents:Math.round(t.total*100),paymentMethod:payMethod,
          body:lines.join('\n'),items:dropOrderItems(),images,artwork};
      }

      const response = await fetch(PAYMENT_ENDPOINT,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'recordPickup',order:attempt.order})
      });
      const result = await response.json();
      if (!response.ok || !result.ok || result.orderId !== oid) throw new Error('Order was not confirmed');

      // The existing DTF email behavior is unchanged; the order is confirmed first.
      const dtfSent = await sendDtfOrderEmails(oid, 'unpaid');
      showPickupSuccess(coTotalCents, payMethod, oid);
      pendingPickup=null;
      try { sessionStorage.removeItem(PICKUP_ATTEMPT_KEY); } catch (_) {}
      if (!dtfSent) showDtfEmailWarning();
    } catch (e) {
      console.error('[pickup order]', e);
      $('co-status').textContent = 'Couldn\u2019t confirm the order \u2014 please try the same checkout again, or call the shop.';
      btn.disabled = false;
      refreshCheckout();
    }
  }

  function installPickupWriter(){
    if(typeof root.placeUnpaidOrder!=='function'||typeof PAYMENT_ENDPOINT==='undefined'||typeof checkoutTotals!=='function')return;
    root.placeUnpaidOrder=placeUnpaidOrder;
  }
  if(typeof document!=='undefined'){
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installPickupWriter,{once:true});
    else installPickupWriter();
    root.addEventListener('load',installPickupWriter,{once:true});
  }
})(typeof window!=='undefined'?window:this);

