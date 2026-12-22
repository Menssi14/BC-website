const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let document;
class Node{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.listeners={};this.style={};this.hidden=false;this.disabled=false;this.value='';this.className='';this._text='';}
 append(...nodes){for(const n of nodes){n.parentNode=this;this.children.push(n);}}set textContent(v){this._text=String(v);}get textContent(){return this._text+this.children.map(n=>n.textContent).join(' ');}
 setAttribute(k,v){this.attrs[k]=v;}focus(){document.activeElement=this;}contains(n){return n===this||this.children.some(c=>c.contains(n));}
 addEventListener(k,fn){(this.listeners[k]||=[]).push(fn);}getClientRects(){return this.hidden||this.parentNode&&!this.parentNode.getClientRects().length?[]:[{}];}
 querySelectorAll(q){return descendants(this).filter(n=>q.split(',').some(s=>s[0]==='.'?n.className.split(' ').includes(s.slice(1)):n.tagName===s.toUpperCase()));}querySelector(q){return this.querySelectorAll(q)[0]||null;}
}
const descendants=n=>n.children.flatMap(c=>[c,...descendants(c)]);
(async()=>{
 document={body:new Node('body'),createElement:t=>new Node(t),activeElement:null,addEventListener(){},getElementById(id){return descendants(this.body).find(n=>n.id===id);}};
 const window={},ctx={window,document};vm.createContext(ctx);vm.runInContext(fs.readFileSync('assets/quick-message.js','utf8'),ctx);
 const api=window.BrochQuickMessage,cache={},calls=[],reviews=[];let approve=false,number=0,storageFull=false,result={accepted:true},networkFailure=false;
 const storage={getItem:k=>cache[k],setItem(k,v){if(storageFull)throw Error('full');cache[k]=v;}};
 const focus=new Node('button'),config={storage,id:()=>`fictional-request-${++number}`,returnFocus:()=>focus,confirm:async(message,options)=>{reviews.push({message,options});return approve;},send:async payload=>{calls.push(payload);if(networkFailure)throw Error('lost response');return result;}};
 let composer=api.create(config);assert(composer.open('text'));let form=document.body.querySelector('form'),to=document.getElementById('quickMessageTo'),subject=document.getElementById('quickMessageSubject'),body=document.getElementById('quickMessageBody'),status=document.body.querySelector('.office-message-status'),submit=()=>form.onsubmit({preventDefault(){}});
 assert(subject.parentNode.hidden);to.value='not a phone';body.value='Fictional test';await submit();assert.equal(calls.length,0);assert.equal(reviews.length,0);
 to.value='(555) 555-0123';await submit();assert.equal(calls.length,0);assert.equal(number,0,'Cancelling the review must not create a send');
 approve=true;await submit();assert.equal(calls.length,1);assert.equal(calls[0].to,'+15555550123');assert.equal(calls[0].channel,'text');assert.equal(calls[0].message,'Fictional test');assert.equal(calls[0].requestId,'fictional-request-1');assert(reviews.at(-1).message.includes('To: +15555550123'));await submit();assert.equal(calls.length,1,'An accepted message cannot send twice');
 body.value='Fictional uncertain test';networkFailure=true;await submit();assert.equal(calls.length,2);assert(status.textContent.includes('could not be confirmed'));await submit();assert.equal(calls.length,2,'No automatic retry after an uncertain result');assert(composer.close());assert.equal(document.activeElement,focus);
 composer.open('text');assert.equal(body.value,'Fictional uncertain test');await submit();assert.equal(calls.length,2);assert(composer.close());
 networkFailure=false;composer.open('email');assert(!subject.parentNode.hidden);to.value='reader@example.invalid';subject.value='Fictional subject';body.value='Fictional email body';await submit();assert.equal(calls.length,3);assert.equal(calls[2].channel,'email');assert.equal(calls[2].to,'reader@example.invalid');assert.equal(calls[2].subject,'Fictional subject');assert.equal(reviews.at(-1).options.confirmLabel,'Send email');assert(reviews.at(-1).message.includes('Subject: Fictional subject'));
 body.value='A changed email';subject.value='Bad\r\nheader';await submit();assert.equal(calls.length,3);subject.value='A subject';storageFull=true;await submit();assert.equal(calls.length,3,'No transmission without a durable send record');assert(status.textContent.includes('Nothing was sent'));storageFull=false;
 assert.equal(api.recipient('text','555abc5550123'),'');assert.equal(api.recipient('email','x@example.invalid\nBcc:y@example.invalid'),'');
 composer.close();const saved=JSON.parse(cache['bc-quick-messages-v1']);assert.equal(saved.drafts.text.phase,'uncertain');assert(!('customerId' in saved.drafts.text));
 // Reopening a persisted pending request must require checking the external send.
 saved.drafts.text.phase='pending';cache['bc-quick-messages-v1']=JSON.stringify(saved);const restored=api.create(config);restored.open('text');const forms=document.body.querySelectorAll('form');await forms.at(-1).onsubmit({preventDefault(){}});assert.equal(calls.length,3);
 console.log('PASS: direct phone/email entry, exact cancelled/accepted Send review, normalized recipients, durable request IDs, no duplicate or uncertain retry, restored drafts, full-storage block, invalid recipients/headers, no customer creation. All sends mocked.');
})().catch(e=>{console.error(e);process.exitCode=1;});
