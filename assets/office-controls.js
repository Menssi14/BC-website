/* Shared control-bar styling and the existing cancellable 650ms hold gesture. */
(function(root){
  'use strict';
  var holds=new WeakSet(),sequence=0;
  function hold(button,action,label){
    if(holds.has(button))return;holds.add(button);var timer=null,start=null,key=null,fired=false,skip=false;
    button.title=label;button.setAttribute('aria-label',label);
    function cancel(){if(timer!==null)clearTimeout(timer);timer=null;start=null;key=null;button.classList.remove('is-holding');}
    function begin(){button.classList.add('is-holding');timer=setTimeout(function(){timer=null;fired=true;skip=true;button.classList.remove('is-holding');action();},650);}
    button.addEventListener('pointerdown',function(e){if(e.button!==0||e.isPrimary===false)return;cancel();fired=false;skip=false;start={x:e.clientX,y:e.clientY,id:e.pointerId};begin();});
    button.addEventListener('pointermove',function(e){if(start&&e.pointerId===start.id&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10){skip=true;cancel();}});
    ['pointerup','pointerleave','pointercancel','lostpointercapture','blur'].forEach(function(type){button.addEventListener(type,cancel);});
    button.addEventListener('contextmenu',function(e){e.preventDefault();});
    button.addEventListener('click',function(e){if(skip&&e.detail!==0){skip=false;e.preventDefault();e.stopImmediatePropagation();}},true);
    button.addEventListener('keydown',function(e){if(e.key==='F10'&&e.shiftKey){e.preventDefault();cancel();action();return;}if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();if(e.repeat||key)return;cancel();fired=false;skip=false;key=e.key;begin();});
    button.addEventListener('keyup',function(e){if(e.key!==' '&&e.key!=='Enter')return;e.preventDefault();if(key!==e.key)return;var held=fired;cancel();skip=false;if(!held)button.click();});
    root.addEventListener('blur',cancel);document.addEventListener('visibilitychange',function(){if(document.hidden)cancel();});
    document.addEventListener('scroll',function(){if(start){skip=true;cancel();}},true);
  }
  function bar(node,config){
    var head=node.querySelector(config.shop?'.ix-header':'.cx-head'),actions=head.querySelector(config.shop?'.ix-header-actions':'.cx-head-actions');
    head.classList.add('office-controls');head.firstElementChild.classList.add('office-heading');
    config.search.classList.add('office-control-search');config.add.classList.add('office-control-add');
    config.search.innerHTML=config.searchIcon;config.add.innerHTML=config.plusIcon;
    actions.append(config.search,config.add,config.assistant);
    config.panel.classList.add('office-search');head.after(config.panel);
    if(!config.panel.id)config.panel.id='officeSearch'+(++sequence);
    config.search.setAttribute('aria-controls',config.panel.id);config.search.setAttribute('aria-expanded',String(!config.panel.hidden));
    config.search.addEventListener('click',function(){config.search.setAttribute('aria-expanded',String(!config.panel.hidden));});
  }
  function customerOptions(node,contact,quickActions){
    var box=node.querySelector('.cx-customer-workspace');
    function move(){
      if(!box.classList.contains('cx-hold-ready'))return false;
      var menu=box.querySelector('.cx-hold-options'),list=menu.querySelector('.cx-more-menu');
      menu.classList.add('office-options');box.append(menu);
      contact.className='cx-button';contact.textContent='Contact customer';list.prepend(contact);
      (quickActions||[]).slice().reverse().forEach(function(button){list.prepend(button);});
      menu.addEventListener('toggle',function(){var tab=document.getElementById('navCustomers');tab.setAttribute('aria-expanded',String(menu.open));if(!menu.open&&!node.hidden&&(menu.contains(document.activeElement)||document.activeElement===box.querySelector('.cx-hold-title')))tab.focus();});
      return true;
    }
    if(move())return;
    var observer=new MutationObserver(function(){if(move())observer.disconnect();});observer.observe(box,{attributes:true,childList:true,subtree:true});
  }
  root.BrochOfficeControls=Object.freeze({bar:bar,hold:hold,customerOptions:customerOptions});
})(window);
