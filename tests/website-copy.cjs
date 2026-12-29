const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const home = fs.readFileSync('index.html','utf8');
const shop = fs.readFileSync('store.html','utf8');
assert.match(home,/>Custom printing, embroidery, and laser engraving<\/span>/);
assert.match(home,/>Impresión, bordado y grabado láser personalizados<\/span>/);
const branding = home.match(/<section class="design-callout reveal" aria-labelledby="design-training-title">[\s\S]*?<\/section>/)[0];
assert.match(branding,/Branding &amp; Training/);
assert.match(branding,/We help businesses develop a consistent identity across their uniforms, merchandise, storefronts, websites and social media\./);
assert.match(branding,/For those looking to start or grow their own customization business, we also offer hands-on training/);
assert.equal((branding.match(/<p data-es=/g)||[]).length,2);
assert.equal((home.match(/id="design-training-title"/g)||[]).length,1);
assert.match(home,/compatible hard surfaces, including flat, curved and cylindrical items/);
assert.match(home,/Cups, mugs, tumblers &amp; water bottles/);
assert.match(home,/<textarea[^>]+placeholder="Orders: item, quantity, due date\. Branding: where you'll use your logo\. Training: what you want to learn\."/);
assert.match(home,/data-es-ph="Pedidos: artículo, cantidad y fecha\. Marca: dónde usarás tu logo\. Clases: qué quieres aprender\."/);
assert.match(home,/data-es="Enviar solicitud">Send request/);
assert.match(home,/Todos los derechos reservados/);
assert.match(home,/one-time \$10 fee per new logo/);
assert.doesNotMatch(home,/built to last decades/);
assert.match(shop,/>Your cart</);
assert.match(shop,/>Add to cart</);
assert.doesNotMatch(shop,/>Add to Bag<|>Add to bag<|>Your bag<|Your bag is empty/);

const script = home.match(/<script>\s*\/\/ ── Quote form → \/api\/quote ──[\s\S]*?<\/script>/)[0].replace(/^<script>|<\/script>$/g,'');
function stub(lang, phone, email, message, response) {
  const nodes = {}, requests = [], timers = [];
  const elem = () => ({
    value:'', textContent:'', className:'', disabled:false, open:false,
    classList:{add(){}}, handlers:{}, addEventListener(name,fn){this.handlers[name]=fn;},
    querySelector(){return null;}, close(){this.open=false;}, reset(){}
  });
  for(const id of ['quote-form','qf-note','qf-pick','qf-file','qf-name','qf-phone','qf-email','qf-msg','quote-dialog']) nodes[id]=elem();
  nodes['qf-name'].value='Test';
  nodes['qf-phone'].value=phone;
  nodes['qf-email'].value=email;
  nodes['qf-msg'].value=message;
  nodes['quote-dialog'].open=true;
  const btn=elem(), wrap=elem();
  nodes['quote-form'].querySelector=()=>btn;
  const doc={documentElement:{lang},getElementById:id=>nodes[id],querySelector:()=>wrap};
  vm.runInNewContext(script,{
    document:doc,fetch:(url,opt)=>{
      requests.push({url,body:JSON.parse(opt.body)});
      return Promise.resolve({json:()=>Promise.resolve(response)});
    },setTimeout:fn=>{timers.push(fn);}
  });
  nodes['quote-form'].handlers.submit({preventDefault(){}});
  return {nodes,requests,timers,btn,doc};
}
(async()=>{
  for(const [lang,phone,email,msg,success,reset] of [
    ['en','9565550100','','12 work shirts due Friday','Request sent ✓','Send request'],
    ['es','','example@example.invalid','Necesito un logo para mi negocio','Solicitud enviada ✓','Enviar solicitud'],
    ['en','','example@example.invalid','I want to learn embroidery','Request sent ✓','Send request']
  ]) {
    const t=stub(lang,phone,email,msg,{ok:true});
    await new Promise(setImmediate);
    assert.equal(t.requests.length,1);
    assert.equal(t.requests[0].url,'/api/quote');
    assert.equal(t.requests[0].body.message,msg);
    assert.equal(t.requests[0].body.source,'homepage');
    assert.equal(t.btn.textContent,success);
    assert.equal(t.btn.disabled,true);
    t.timers[0]();
    assert.equal(t.btn.textContent,reset);
    assert.equal(t.btn.disabled,false);
  }
  const err=stub('en','9565550100','','Test',{ok:false,error:'Not sent'});
  await new Promise(setImmediate);
  assert.equal(err.nodes['qf-note'].textContent,'Not sent');
  assert.equal(err.btn.disabled,false);
  const noContact=stub('es','','','Quiero una clase',{ok:true});
  assert.equal(noContact.requests.length,0);
  assert.match(noContact.nodes['qf-note'].textContent,/teléfono o correo/);
  console.log('PASS: approved bilingual copy, service coverage, cart labels and mocked quote success/error states.');
})().catch(error=>{console.error(error);process.exitCode=1;});
