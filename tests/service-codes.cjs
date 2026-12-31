const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

for (const page of ['orders.html', 'office.html']) {
  const html = fs.readFileSync(page, 'utf8');
  const ctx = {};
  const take = (start, end) => {
    const a = html.indexOf(start), b = html.indexOf(end, a);
    assert(a >= 0 && b > a, page + ': ' + start);
    return html.slice(a,b);
  };
  const visible = take('  function smartVisibleId(', page === 'orders.html' ? '  function smartDisplayCode(' : '  function historyPaint(');
  const invoice = take('  function ivmServiceCode(', '  function ivmNumber(');
  vm.runInNewContext(visible + invoice, ctx);
  const old = {orderId:'EN-20261230-1020',type:'Engraving'};
  assert.equal(ctx.smartVisibleId(old.orderId, old.type),'L-20261230-1020');
  assert.equal(old.orderId,'EN-20261230-1020','stored number stays unchanged');
  assert.equal(ctx.smartVisibleId('ON-EM-20261230-1030','Embroidery'),'ON-E-20261230-1030');
  assert.equal(ctx.smartVisibleId('P-20261230-1030','Printed'),'P-20261230-1030');
  assert.equal(ctx.smartVisibleId('EN-CUSTOM-9','Engraving'),'EN-CUSTOM-9','preserve custom references');
  assert.equal(ctx.ivmServiceLabel('Engraving'),'L · Laser engraving');
  assert.equal(ctx.ivmServiceLabel('Embroidery'),'E · Embroidery');
  assert.equal(ctx.ivmServiceLabel('EN · Engraving'),'L · Laser engraving');
  assert.equal(ctx.ivmServiceLabel('Printed T-shirt'),'Printed T-shirt');
  const savedInvoice={no:'INV-261230-1030',items:[{desc:'Embroidery'},{desc:'Laser engraving'},{desc:'Printing'},{desc:'Engraving'}]};
  const snapshot=JSON.stringify(savedInvoice);
  assert.equal(ctx.ivmServiceCodes(savedInvoice),'E · L');
  assert.equal(JSON.stringify(savedInvoice),snapshot,'invoice number, description, and payments remain untouched');
  assert(html.includes('smartVisibleId(r.orderId,r.type)'),page+' historic display and search integration');
  assert(html.includes('ivmWrap(ctx,ivmServiceLabel(it.desc)'),page+' preview/PDF integration');
  assert(html.includes('ivmServiceCodes(x)'),page+' invoice list integration');
  if(page==='orders.html'){
    vm.runInNewContext(take('  var _smartMigrated=false;', '  function smartQty('),ctx);
    assert.equal(ctx.smartTypeCode({type:'Engraving'}),'L');
    assert.equal(ctx.smartTypeCode({type:'Embroidery'}),'E');
    assert.equal(ctx.smartTypeCode({type:'Printed'}),'P');
    const o={id:'stable-internal-id',type:'Embroidery',createdAt:1798646400000,isNew:true,drafting:true};
    ctx.smartEnsure(o);
    assert.match(o.smartId,/^E-/);
    const prior=o.smartId;
    ctx.editing=o;ctx.wz={type:'Engraving'};ctx.clearNewDraft=()=>{};ctx.livePersist=()=>{};
    vm.runInNewContext(take('  function wzBegin(){','  function wzSizes(){'),ctx);
    ctx.wzBegin();
    assert.match(o.smartId,/^L-/);
    assert.equal(o.id,'stable-internal-id');
    assert(o.smart.aliases.includes(prior));
    const existing={id:'existing-id',type:'Engraving',createdAt:1798646400000,smartId:'EN-20261230-1020'};
    ctx.smartEnsure(existing);
    assert.equal(existing.smartId,'EN-20261230-1020');
  }
}
console.log('PASS: E/L order badges and new numbers, existing/archived IDs with legacy references intact, new order service changes, invoice service codes and unchanged invoice identity.');
