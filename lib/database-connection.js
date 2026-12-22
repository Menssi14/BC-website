// Server-only connection diagnostics; no record contents or credentials are returned.
export function databaseHeaders(key) {
  if (!key) throw new Error('Missing database credential');
  // The gateway converts modern secret API keys to short-lived service JWTs.
  // Legacy service-role JWTs still require their Authorization header.
  return {
    apikey: key,
    ...(key.startsWith('sb_secret_') ? {} : {Authorization: 'Bearer ' + key}),
    'Content-Type': 'application/json'
  };
}
export async function privateDatabaseCheck({fetcher=fetch,env=process.env}={}) {
  const base=env.SUPABASE_URL, key=env.BROCH_DB_SERVICE_KEY;
  const checks={orders:false,invoices:false,paymentLedger:false};
  if(!base||!key)return {ok:false,configured:false,checks};
  const rpc=async(name,body,valid)=>{
    try{
      const r=await fetcher(base.replace(/\/$/,'')+'/rest/v1/rpc/'+name,{
        method:'POST',headers:databaseHeaders(key),body:JSON.stringify(body),
        signal:AbortSignal.timeout(6000)
      });
      return r.ok&&valid(await r.json());
    }catch{return false;}
  };
  const validMeta=d=>!!d&&Number.isSafeInteger(d.revision)&&d.revision>=0;
  const validLedger=d=>!!d&&Object.prototype.hasOwnProperty.call(d,'active');
  const [orders,invoices,paymentLedger]=await Promise.all([
    rpc('bc_workspace_document',{p_action:'meta',p_document:'orders'},validMeta),
    rpc('bc_workspace_document',{p_action:'meta',p_document:'invoices'},validMeta),
    rpc('bc_card_ledger',{p_action:'active'},validLedger)
  ]);
  return {ok:orders&&invoices&&paymentLedger,configured:true,checks:{orders,invoices,paymentLedger}};
}
