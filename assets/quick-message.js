/* Direct staff messaging. No customer records are created or inferred. */
(function(root){
  'use strict';
  var KEY='bc-quick-messages-v1';
  function recipient(channel,value){
    value=String(value||'').trim();
    if(channel==='email')return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)&&value.length<=254?value:'';
    var phone=value.replace(/[\s().-]/g,'');if(/^\d{10}$/.test(phone))phone='+1'+phone;else if(/^1\d{10}$/.test(phone))phone='+'+phone;
    return /^\+[1-9]\d{6,14}$/.test(phone)?phone:'';
  }
  function create(config){
    var drafts={},channel='text',busy=false,overlay=null,to,subject,subjectField,message,status,sendButton,closeButton,form,title,previousOverflow='';
    try{var saved=JSON.parse(config.storage.getItem(KEY)||'{}');if(saved.v===1)drafts=saved.drafts||{};}catch(_){}
    function draft(){var d=drafts[channel];if(!d||typeof d!=='object')d=drafts[channel]={};return d;}
    function signature(d){return JSON.stringify([channel,recipient(channel,d.to),channel==='email'?String(d.subject||'').trim():'',String(d.message||'').trim()]);}
    function blocked(d){return d.fingerprint===signature(d)&&['pending','accepted','uncertain'].includes(d.phase);}
    function persist(){try{config.storage.setItem(KEY,JSON.stringify({v:1,drafts:drafts}));return true;}catch(_){return false;}}
    function text(tag,cls,value){var n=document.createElement(tag);if(cls)n.className=cls;if(value!==undefined)n.textContent=value;return n;}
    function field(label,input){var row=text('label','cx-field');row.append(text('span','',label),input);return row;}
    function paint(){var d=draft();sendButton.disabled=busy||blocked(d);closeButton.disabled=busy;to.disabled=busy;subject.disabled=busy;message.disabled=busy;
      if(blocked(d))status.textContent=d.phase==='accepted'?(channel==='text'?'Text accepted by your gateway.':'Email sent.'):'This send could not be confirmed. Check '+(channel==='text'?'your gateway':'Sent mail')+' before sending this message again.';
    }
    function capture(){var d=draft();d.to=to.value;d.subject=subject.value;d.message=message.value;if(!persist())status.textContent='This draft could not be saved on this device.';else if(!busy)status.textContent='';paint();}
    function close(){if(!overlay||overlay.hidden)return true;if(busy)return false;capture();overlay.hidden=true;document.body.style.overflow=previousOverflow;var focus=config.returnFocus();if(focus)focus.focus();return true;}
    async function submit(event){
      if(event)event.preventDefault();if(busy)return;capture();var d=draft(),dest=recipient(channel,d.to),body=String(d.message||'').trim(),sub=String(d.subject||'').trim();
      if(!dest){status.textContent=channel==='text'?'Enter a valid phone number.':'Enter a valid email address.';to.focus();return;}
      if(!body||body.length>(channel==='text'?1600:8000)){status.textContent='Enter a message'+(body?' within the character limit.':'.');message.focus();return;}
      if(channel==='email'&&(!sub||sub.length>180||/[\r\n]/.test(sub))){status.textContent='Enter a subject of up to 180 characters.';subject.focus();return;}
      if(blocked(d)){paint();return;}
      var fingerprint=signature(d),attempted=false;busy=true;paint();
      try{
        var review='To: '+dest+(channel==='email'?'\nSubject: '+sub:'')+'\n\n'+body;
        if(!(await config.confirm(review,{title:channel==='text'?'Send text?':'Send email?',confirmLabel:channel==='text'?'Send text':'Send email',cancelLabel:'Keep editing'})))return;
        if(signature(d)!==fingerprint){status.textContent='The message changed. Review it again.';return;}
        if(d.fingerprint!==fingerprint||!d.requestId){d.requestId=config.id();d.fingerprint=fingerprint;}
        d.phase='pending';if(!persist()){d.phase='failed';status.textContent='Could not save the send record. Nothing was sent.';return;}
        attempted=true;status.textContent='Sending…';
        var result=await config.send({channel:channel,to:dest,subject:sub,message:body,requestId:d.requestId});
        d.phase=result.accepted?'accepted':result.uncertain?'uncertain':'failed';persist();
        status.textContent=result.accepted?(channel==='text'?'Text accepted by your gateway.':'Email sent.'):(result.error||'Could not send the message.');
      }catch(error){if(attempted){d.phase='uncertain';persist();}status.textContent=attempted?'Could not confirm the send. Check '+(channel==='text'?'your gateway':'Sent mail')+' before retrying.':'Could not open the Send review. Nothing was sent.';
      }finally{busy=false;paint();if(!overlay.hidden)(sendButton.disabled?closeButton:sendButton).focus();}
    }
    function mount(){
      if(overlay)return;overlay=text('div','cx-overlay office-quick-message');overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','quickMessageTitle');
      var box=text('div','cx-workspace'),head=text('header','cx-head');title=text('h2');title.id='quickMessageTitle';closeButton=text('button','cx-button cx-quiet','Cancel');closeButton.type='button';closeButton.setAttribute('aria-label','Close quick message');closeButton.onclick=close;head.append(title,closeButton);
      form=text('form','office-quick-form');form.noValidate=true;to=text('input');to.id='quickMessageTo';to.autocomplete='off';to.maxLength=254;
      subject=text('input');subject.id='quickMessageSubject';subject.type='text';subject.maxLength=180;subjectField=field('Subject',subject);
      message=text('textarea');message.id='quickMessageBody';message.rows=6;status=text('p','office-message-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');sendButton=text('button','cx-button cx-primary');sendButton.type='submit';
      var destination=field('To',to);form.append(destination,subjectField,field('Message',message),status,sendButton);form.addEventListener('input',capture);form.onsubmit=submit;box.append(head,form);overlay.append(box);document.body.append(overlay);
      overlay.onclick=function(e){if(e.target===overlay)close();};
      document.addEventListener('keydown',function(e){if(overlay.hidden||!overlay.contains(e.target))return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}else if(e.key==='Tab'){var nodes=Array.from(overlay.querySelectorAll('button,input,textarea')).filter(function(n){return !n.disabled&&n.getClientRects().length;});if(!nodes.length)return;var first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}},true);
    }
    function open(kind){
      if(busy||!['text','email'].includes(kind))return false;mount();if(!overlay.hidden)capture();channel=kind;var d=draft();
      to.type=kind==='text'?'tel':'email';to.inputMode=kind==='text'?'tel':'email';to.setAttribute('aria-label',kind==='text'?'Phone number':'Email address');to.placeholder=kind==='text'?'(956) 555-0123':'name@example.com';
      to.value=String(d.to||'');subject.value=String(d.subject||'');message.value=String(d.message||'');message.maxLength=kind==='text'?1600:8000;subjectField.hidden=kind!=='email';title.textContent=kind==='text'?'Send text':'Send email';sendButton.textContent=title.textContent;status.textContent='';
      if(overlay.hidden)previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';overlay.hidden=false;paint();to.focus();return true;
    }
    return {open:open,close:close};
  }
  root.BrochQuickMessage=Object.freeze({create:create,recipient:recipient});
})(window);
