const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const ctx={TextEncoder,Blob};
vm.runInNewContext(fs.readFileSync('assets/invoice-payments.js','utf8'),ctx);
const api=ctx.BrochInvoicePayments;
const cloud=new Map();
let loseResponse=false, temporarilyOffline=false;
const storage={
  async list(dir,{limit,offset}){
    if(temporarilyOffline)throw Error('Offline');
    return {data:[...cloud.keys()].filter(key=>key.startsWith(dir+'/')).sort().slice(offset,offset+limit).map(key=>({name:key.split('/').at(-1)}))};
  },
  async download(name){
    if(temporarilyOffline)throw Error('Offline');
    return cloud.has(name)?{data:cloud.get(name)}:{error:{statusCode:'404'}};
  },
  async upload(name,data,options){
    assert.equal(options.upsert,false);
    if(cloud.has(name))return {error:{statusCode:'409'}};
    cloud.set(name,data);
    if(loseResponse){temporarilyOffline=true;loseResponse=false;throw Error('Network disconnected');}
    return {data:{}};
  }
};
function local(){
  const entries=new Map();
  return {getItem:key=>entries.get(key),setItem:(key,value)=>entries.set(key,value),removeItem:key=>entries.delete(key)};
}
const client=cache=>api.create({storage:()=>storage,local:cache,id:randomUUID});
(async()=>{
  assert.equal(api.cents('12.50'),1250);
  assert.equal(api.cents('.5'),50);
  for(const bad of ['1.005','-1','1abc','1e2',''])assert.equal(api.cents(bad),0);
  const cache=local(), staff=client(cache), other=client(local());
  await assert.rejects(()=>staff.save('INV-01','cash',10001,10000),/current balance/);
  await staff.save('INV-01','cash',2500,10000);
  loseResponse=true;
  await assert.rejects(()=>staff.save('INV-01','zelle',1500,10000),/Retry the same payment/);
  assert.equal(staff.pending('INV-01').amount,1500);
  temporarilyOffline=false;
  const restarted=client(cache);
  await restarted.save('INV-01','zelle',1500,10000);
  assert.equal(restarted.pending('INV-01'),null);
  assert.equal(cloud.size,2);
  const simultaneous=await Promise.allSettled([
    restarted.save('INV-01','cashapp',6000,10000),
    other.save('INV-01','cashapp',6000,10000)
  ]);
  assert.equal(simultaneous.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(simultaneous.filter(x=>x.status==='rejected').length,1);
  await other.refresh();
  assert.equal(other.rows('INV-01').reduce((sum,row)=>sum+row.amount,0),10000);
  await assert.rejects(()=>other.save('INV-01','cash',1,10000),/current balance/);
  assert.equal(cloud.size,3);
  console.log('PASS: recorded payment validation, split amounts, cross-device reads, lost-response retry and concurrent writes.');
})().catch(e=>{console.error(e);process.exitCode=1});
