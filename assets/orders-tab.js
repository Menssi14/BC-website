(function(root){
  'use strict';
  var mounted=new WeakSet();
  function mount(button,openOrders,openTrash){
    if(!button||mounted.has(button))return;mounted.add(button);
    var timer=null,start=null,key=null,fired=false,skipClick=false;
    button.setAttribute('aria-label','Orders. Press and hold for Trash');
    button.title='Press and hold for Trash';
    function cancel(){if(timer!==null)clearTimeout(timer);timer=null;start=null;key=null;button.classList.remove('is-holding');}
    function begin(){button.classList.add('is-holding');timer=setTimeout(function(){timer=null;fired=true;skipClick=true;button.classList.remove('is-holding');openTrash();},650);}
    button.addEventListener('pointerdown',function(e){if(e.button!==0||e.isPrimary===false)return;cancel();fired=false;skipClick=false;start={x:e.clientX,y:e.clientY,id:e.pointerId};begin();});
    button.addEventListener('pointermove',function(e){if(start&&e.pointerId===start.id&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10){skipClick=true;cancel();}});
    ['pointerup','pointerleave','pointercancel','lostpointercapture','blur'].forEach(function(type){button.addEventListener(type,cancel);});
    button.addEventListener('contextmenu',function(e){e.preventDefault();});
    button.addEventListener('click',function(e){if(skipClick&&e.detail!==0){skipClick=false;e.preventDefault();e.stopImmediatePropagation();return;}cancel();openOrders();});
    button.addEventListener('keydown',function(e){
      if(e.key==='F10'&&e.shiftKey){e.preventDefault();cancel();openTrash();return;}
      if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();if(e.repeat||key)return;cancel();fired=false;skipClick=false;key=e.key;begin();
    });
    button.addEventListener('keyup',function(e){if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();if(key!==e.key)return;var held=fired;cancel();skipClick=false;if(!held)openOrders();});
    root.addEventListener('blur',cancel);
    document.addEventListener('visibilitychange',function(){if(document.hidden)cancel();});
    document.addEventListener('scroll',function(){if(start){skipClick=true;cancel();}},true);
  }
  root.BrochOrdersTab=Object.freeze({mount:mount});
})(window);
