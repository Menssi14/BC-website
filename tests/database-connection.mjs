import assert from 'node:assert/strict';
import {databaseHeaders,privateDatabaseCheck} from '../lib/database-connection.js';
assert.deepEqual(databaseHeaders('sb_secret_mock'),{apikey:'sb_secret_mock','Content-Type':'application/json'});
assert.equal(databaseHeaders('legacy-mock').Authorization,'Bearer legacy-mock');
const env={SUPABASE_URL:'https://example.invalid',BROCH_DB_SERVICE_KEY:'sb_secret_mock'};
const calls=[];
const fetcher=async(url,opt)=>{
  const body=JSON.parse(opt.body);calls.push(body);
  assert.equal(opt.headers.apikey,'sb_secret_mock');
  assert.equal(opt.headers.Authorization,undefined);
  return {ok:true,json:async()=>body.p_action==='meta'?{revision:0,missing:true}:{active:{customer_id:'fictional-should-not-leak'}}};
};
const result=await privateDatabaseCheck({fetcher,env});
assert.deepEqual(result,{ok:true,configured:true,checks:{orders:true,invoices:true,paymentLedger:true}});
assert.equal(calls.length,3);
assert.equal(JSON.stringify(result).includes('fictional'),false);
assert.equal((await privateDatabaseCheck({env:{},fetcher})).configured,false);
assert.equal((await privateDatabaseCheck({env,fetcher:async()=>({ok:false})})).ok,false);
console.log('PASS: read-only database RPC probes, modern and legacy credentials, fail-closed, no customer or payment data returned.');
