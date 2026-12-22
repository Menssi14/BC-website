/* Customer directory options. Shared by Office and Orders.
   Enhances the existing directory markup without changing its action callbacks. */
(function(root){
  'use strict';
  function install(workspace){
    if(workspace.classList.contains('cx-hold-ready'))return false;
    var scope=workspace.closest('.cx-overlay'),brand=workspace.querySelector('.cx-directory-title'),
      details=workspace.querySelector('.cx-head-actions>.cx-more'),heading=brand&&brand.querySelector('h2'),
      summary=details&&details.querySelector('summary'),menu=details&&details.querySelector('.cx-more-menu');
    if(!scope||!brand||!heading||!details||!summary||!menu)return false;
    var trigger=document.createElement('button');trigger.type='button';trigger.className='cx-hold-title';
    trigger.textContent=heading.textContent;trigger.title='Hold for customer options';
    trigger.setAttribute('aria-label','Customers — hold for options');trigger.setAttribute('aria-expanded','false');
    menu.id='cxDirectoryOptions';trigger.setAttribute('aria-controls',menu.id);
    var timer=null,start=null;
    function cancel(){
      if(timer!==null)clearTimeout(timer);
      timer=null;start=null;trigger.classList.remove('is-holding');
    }
    function close(restoreFocus){
      var wasOpen=details.open;cancel();details.open=false;trigger.setAttribute('aria-expanded','false');
      if(wasOpen&&restoreFocus)trigger.focus();
    }
    function open(){
      cancel();
      if(scope.hidden||scope.classList.contains('cx-profile-open')||scope.classList.contains('cx-editor-open'))return;
      details.open=true;trigger.setAttribute('aria-expanded','true');
      var first=menu.querySelector('button');if(first)first.focus();
    }
    trigger.addEventListener('pointerdown',function(e){
      if(e.button!==0||e.isPrimary===false)return;
      if(details.open){close(true);return;}
      cancel();start={x:e.clientX,y:e.clientY,id:e.pointerId};trigger.classList.add('is-holding');
      timer=setTimeout(open,650);
    });
    function move(e){if(start&&e.pointerId===start.id&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>10)cancel();}
    function release(e){if(start&&e.pointerId===start.id)cancel();}
    trigger.addEventListener('pointermove',move);
    trigger.addEventListener('pointerleave',release);
    document.addEventListener('pointerup',release,true);
    document.addEventListener('pointercancel',release,true);
    trigger.addEventListener('contextmenu',function(e){e.preventDefault();});
    trigger.addEventListener('click',function(e){
      e.preventDefault();
      // Physical short taps do nothing. Keyboard/assistive technology can activate.
      if(e.detail===0){if(details.open)close(true);else open();}
    });
    document.addEventListener('pointerdown',function(e){if(details.open&&!trigger.contains(e.target)&&!menu.contains(e.target))close(false);},true);
    // Registered on window capture, before the existing directory Escape handler.
    window.addEventListener('keydown',function(e){
      if(details.open&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close(true);}
    },true);
    window.addEventListener('blur',function(){close(false);});
    details.addEventListener('toggle',function(){
      trigger.setAttribute('aria-expanded',String(details.open));
      if(!details.open&&menu.contains(document.activeElement))trigger.focus();
    });
    new MutationObserver(function(){
      if(scope.hidden||scope.classList.contains('cx-profile-open')||scope.classList.contains('cx-editor-open'))close(false);
    }).observe(scope,{attributes:true,attributeFilter:['hidden','class']});
    // Preserve the native details instance and every existing click handler. Its
    // hidden, empty summary suppresses the browser's default disclosure widget.
    details.open=false;summary.textContent='';summary.hidden=true;summary.setAttribute('aria-hidden','true');
    details.classList.add('cx-hold-options');brand.append(details);
    heading.replaceChildren(trigger);workspace.classList.add('cx-hold-ready');
    return true;
  }
  function scan(){
    var found=false;document.querySelectorAll('.cx-customer-workspace').forEach(function(workspace){if(install(workspace)||workspace.classList.contains('cx-hold-ready'))found=true;});
    return found;
  }
  function start(){
    if(scan())return;
    var observer=new MutationObserver(function(){if(scan())observer.disconnect();});
    observer.observe(document.body,{childList:true,subtree:true});
  }
  root.BrochCustomerActions={install:install};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(typeof globalThis!=='undefined'?globalThis:this);
