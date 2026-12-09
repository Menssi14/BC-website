// ============================================================
//  Broch Custom — Quote intake (Vercel Function)
//  This file lives at  api/quote.js  — a NEW file. It does NOT
//  touch api/pay.js or anything about payments.
//
//  What it does with every quote request:
//    1. Saves the customer's artwork (full quality) into the
//       File tab of the Tools app — same place your own
//       uploads live, named  {time}_QUOTE_{name}_{file}.
//    2. Drops a quote card into the Orders app (same Supabase
//       file the orders app reads, appended safely).
//    3. Emails the shop (GMAIL_USER) a heads-up.
//
//  Uses the SAME environment variables pay.js already uses:
//    SUPABASE_URL, SUPABASE_KEY, GMAIL_USER, GMAIL_APP_PASSWORD
//  Nothing new to configure. Just upload this file to /api.
// ============================================================

import nodemailer from 'nodemailer';
import sendText from './send-text.js';
import {createHash} from 'node:crypto';
export const config={maxDuration:60};
const EMPLOYEE_SMS_KEY="e8da5309c4bbdc927f0b80443f85950b70ecfca2b60c4ba5";

import { stashOrderImages } from '../lib/nas-art.js';

export default async function handler(req, res) {
  if(req.method==='GET'&&req.query?.employeeAlerts==='1'){res.setHeader('Cache-Control','no-store');return res.status(200).json({employeeAlerts:true,sms:!!EMPLOYEE_SMS_KEY,email:!!(process.env.GMAIL_USER&&process.env.GMAIL_APP_PASSWORD)});}
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const b = req.body || {};
  const name    = String(b.name || '').slice(0, 120).trim();
  const phone   = String(b.phone || '').replace(/\D/g, '').slice(-10);
  const email   = (b.email && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email)) ? String(b.email).slice(0, 200) : '';
  const message = String(b.message || '').slice(0, 3000).trim();
  const details = String(b.details || '').slice(0, 2000).trim();   // e.g. shirt size/color from the builder
  const source  = (b.source === 'store') ? 'store' : 'homepage';

  // artwork: { filename, dataUrl } — full quality, goes to the email only
  // preview: a small dataUrl image — goes on the order card only
  // NOTE: never .slice() the dataUrl — a truncated base64 image saves as a
  // CORRUPTED file. Too big (shouldn't happen; the store caps uploads at 3 MB)
  // → drop the artwork and say so on the order card, keep the quote itself.
  const rawArt = (b.artwork && typeof b.artwork.dataUrl === 'string' && b.artwork.dataUrl.startsWith('data:')) ? b.artwork : null;
  const art = (rawArt && rawArt.dataUrl.length <= 4200000)
    ? { filename: String(rawArt.filename || 'artwork').slice(0, 120), dataUrl: rawArt.dataUrl }
    : null;
  const artTooBig = !!(rawArt && !art);
  const preview = (typeof b.preview === 'string' && b.preview.startsWith('data:image')) ? b.preview.slice(0, 400000) : '';

  // A quote needs at least a way to reach the person and something to quote
  if (!name && !phone && !email) {
    return res.status(400).json({ ok: false, error: 'Please include a name and a phone number or email.' });
  }
  if (!phone && !email) {
    return res.status(400).json({ ok: false, error: 'Please include a phone number or an email so we can reach you.' });
  }

  const now = Date.now();
  const quoteId = 'q' + now.toString(36) + Math.random().toString(36).slice(2, 6);
  const phonePretty = phone ? '(' + phone.slice(0, 3) + ') ' + phone.slice(3, 6) + '-' + phone.slice(6) : '';

  const lines = [];
  lines.push(source === 'store' ? '🎨 QUOTE — customer artwork from the shop' : '💬 QUOTE — from the website');
  lines.push('');
  if (name)        lines.push('👤 ' + name);
  if (phonePretty) lines.push('📞 ' + phonePretty);
  if (email)       lines.push('✉️ ' + email);
  lines.push('');
  if (details) { lines.push('— What they built —'); lines.push(details); lines.push(''); }
  if (message) { lines.push('— Their message —'); lines.push(message); lines.push(''); }
  // (filled in below once we know where the artwork landed)
  const body = lines.join('\n');

  let logged = false, mailed = false, artFileName = '';

  // ── 1) Customer artwork → the File tab of the Tools app ──
  // The File tab lists everything at the top of the "files" storage
  // (and hides names that start with "_"), so a plain upload there
  // makes the artwork appear in the app with download + share buttons.
  try {
    const SB = process.env.SUPABASE_URL;
    const KEY = process.env.SUPABASE_KEY;
    if (SB && KEY && art) {
      const m = art.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (m) {
        const safeName = (name || 'customer').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'customer';
        const safeFile = art.filename.replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '-').slice(0, 80) || 'artwork';
        artFileName = now + '_QUOTE_' + safeName + '_' + safeFile;
        const up = await fetch(`${SB}/storage/v1/object/files/${encodeURIComponent(artFileName)}`, {
          method: 'POST',
          headers: {
            'apikey': KEY, 'Authorization': `Bearer ${KEY}`,
            'Content-Type': m[1], 'x-upsert': 'true'
          },
          body: Buffer.from(m[2], 'base64')
        });
        if (!up.ok) artFileName = '';
      }
    }
  } catch (e) {
    console.error('[quote] could not store artwork:', e);
    artFileName = '';
  }
  if (artFileName) lines.push('📎 Artwork saved to the File tab: ' + artFileName);
  else if (art) lines.push('⚠️ Artwork upload failed — ask the customer to text it to you.');
  else if (artTooBig) lines.push('⚠️ Their artwork file was too large to come through — ask them to text it to you.');
  const body2 = lines.join('\n');

  // ── 2) Drop the quote onto the Orders app ──
  try {
    const SB = process.env.SUPABASE_URL;
    const KEY = process.env.SUPABASE_KEY;
    if (SB && KEY) {
      const FILE = '_orders/orders.json';
      const base = `${SB}/storage/v1/object/files/${FILE}`;
      const hdr = { 'apikey': KEY, 'Authorization': `Bearer ${KEY}` };

      let store = { v: 10, orders: [] };
      try {
        const cur = await fetch(base, { headers: hdr });
        if (cur.ok) {
          const parsed = await cur.json();
          if (parsed && Array.isArray(parsed.orders)) store = parsed;
        }
      } catch (_) { /* file may not exist yet */ }

      // Same as paid orders: the preview goes to the NAS, the quote keeps a
      // reference. Falls back to storing it inline if the NAS is unreachable.
      const quoteImages = await stashOrderImages(preview ? [preview] : [], quoteId);

      store.orders.push({
        id: quoteId,
        type: 'NOTE',
        isQuote: true,
        title: '💬 Quote' + (name ? ' · ' + name : (phonePretty ? ' · ' + phonePretty : '')),
        custName: name || 'Quote request',
        custPhone: phone,
        custEmail: email,
        contact: phone,
        body: body2,
        urgency: 'norush',   // must be a real urgency key — blank crashed older card code
        designReady: false,
        stage: 'New',
        payStatus: '',
        payLocked: false,
        balanceDue: '',
        fulfillment: 'pickup',
        items: [],
        images: quoteImages,
        due: '', duePreset: '',
        trashed: false, trashedAt: null,
        source: 'quote',
        createdAt: now, updatedAt: now
      });

      const up = await fetch(base, {
        method: 'POST',
        headers: { ...hdr, 'Content-Type': 'application/json', 'x-upsert': 'true' },
        body: JSON.stringify(store)
      });
      logged = up.ok;
    }
  } catch (e) {
    console.error('[quote] could not log:', e);
  }

  // ── 3) Email the shop a heads-up ──
  try {
    const MAIL_USER = process.env.GMAIL_USER;
    const MAIL_PASS = process.env.GMAIL_APP_PASSWORD;
    if (MAIL_USER && MAIL_PASS) {
      const mailer = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: MAIL_USER, pass: MAIL_PASS }
      });

      await mailer.sendMail({
        from: `"Broch Custom" <${MAIL_USER}>`,
        to: MAIL_USER,
        subject: (source === 'store' ? '🎨 Quote with artwork' : '💬 New quote request') + (name ? ' — ' + name : ''),
        text: body2 + '\n\nThis quote is on your Orders app under the 💬 button' + (artFileName ? ', and the artwork is in the File tab of the Tools app.' : '.')
      });
      mailed = true;
    }
  } catch (e) {
    console.error('[quote] could not email:', e);
  }

  if (!logged && !mailed) {
    return res.status(500).json({ ok: false, error: "We couldn't send that right now — please call or text us at (956) 225-5859." });
  }
  try{await notifyEmployees({id:quoteId,name:name});}catch(_){console.error('[quote] employee alerts could not be completed');}
  return res.status(200).json({ ok: true });
}

// New submissions only: never scan historical orders to produce alerts.
const EMPLOYEES_DIR='_office/employees-v1';
function employeePhone(v){let n=String(v||'').replace(/\D/g,'');if(n.length===10)n='1'+n;return /^[1-9]\d{6,14}$/.test(n)?'+'+n:'';}
function employeeEmail(v){const s=String(v||'').trim().toLowerCase();return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:'';}
function employeeRecipients(events){
 const by={};events.filter(e=>e&&e.v===1&&/^[-a-zA-Z0-9]{8,100}$/.test(e.id)&&e.employee?.id===e.id&&Number.isFinite(e.at)).sort((a,b)=>a.at-b.at||String(a.eid).localeCompare(String(b.eid))).forEach(e=>{by[e.id]=e.employee;});
 const phones=new Set(),emails=new Set(),owners={};for(const p of Object.values(by)){if(!p.active)continue;const phone=employeePhone(p.phone),email=employeeEmail(p.email);if(p.quoteSms&&phone){phones.add(phone);(owners['sms:'+phone]||=[]).push(p.id);}if(p.quoteEmail&&email){emails.add(email);(owners['email:'+email]||=[]).push(p.id);}}
 return {phones:[...phones],emails:[...emails],owners};
}
async function employeeStore(path,method='GET',body,upsert=false){
 const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_KEY;if(!base||!key)throw Error('Employee storage not configured');
 const r=await fetch(base+'/storage/v1/object/files/'+path.split('/').map(encodeURIComponent).join('/'),{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json','x-upsert':String(upsert)},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(8000)});
 if(r.status===409)return {conflict:true};if(!r.ok)throw Error('Employee storage failed');return method==='GET'?r.json():{ok:true};
}
async function employeeEvents(){
 const base=process.env.SUPABASE_URL,key=process.env.SUPABASE_KEY;if(!base||!key)return [];
 const events=[];let offset=0;while(true){const r=await fetch(base+'/storage/v1/object/list/files',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({prefix:EMPLOYEES_DIR,limit:1000,offset}),signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('Employee list unavailable');const files=await r.json();if(!Array.isArray(files))throw Error('Invalid employee list');
  await employeeBatches(files.filter(f=>/^[-a-zA-Z0-9]{8,100}\.json$/.test(f.name)),async f=>{const e=await employeeStore(EMPLOYEES_DIR+'/'+f.name);if(e?.eid===f.name.slice(0,-5))events.push(e);});if(files.length<1000)break;offset+=1000;
 }return events;
}
async function employeeBatches(items,fn){for(let i=0;i<items.length;i+=4)await Promise.all(items.slice(i,i+4).map(fn));}
async function notifyEmployees(quote){
 const recipients=employeeRecipients(await employeeEvents()),name=String(quote.name||'a customer').replace(/[\r\n]+/g,' ').slice(0,120),message='Broch Custom: New quote from '+name+'. Open Orders: https://brochcustom.com/orders';
 const jobs=recipients.phones.map(phone=>({kind:'sms',to:phone})).concat(recipients.emails.filter(email=>email!==employeeEmail(process.env.GMAIL_USER)).map(email=>({kind:'email',to:email})));
 let mailer;const user=process.env.GMAIL_USER,pass=process.env.GMAIL_APP_PASSWORD;
 if(user&&pass)mailer=nodemailer.createTransport({service:'gmail',auth:{user,pass},connectionTimeout:8000,greetingTimeout:8000,socketTimeout:12000});
 // One SMS at a time avoids competing refreshes and device queue submissions.
 for(const job of jobs){
  const id=createHash('sha256').update('employee-quote:'+quote.id+':'+job.kind+':'+job.to).digest('hex').slice(0,40),path='_office/employee-alerts-v1/'+id+'.json';
  const report={v:1,id,quoteId:quote.id,employeeIds:recipients.owners[job.kind+':'+job.to]||[],channel:job.kind,at:Date.now()};
  async function record(fields){try{await employeeStore(path,'POST',{...report,...fields,at:Date.now()},true);}catch(_){console.error('[quote] could not record an employee alert result');}}
  try{if(job.kind==='sms'){
   let status=500,result;
   async function submit(){const response={setHeader(){},status(code){status=code;return this;},json(data){result=data;return this;}};await sendText({method:'POST',headers:{'x-broch-sms-key':EMPLOYEE_SMS_KEY,host:'brochcustom.com'},body:{phone:job.to,message,id}},response);}
   await submit();
   // Only retry a definite pre-submission failure. Never retry an uncertain send.
   if(status===503&&result?.uncertain===false){await new Promise(resolve=>setTimeout(resolve,350));await submit();}
   if(status<400&&result?.accepted){await record({state:'accepted',gatewayMessageId:result.id||'',httpStatus:status});}
   else{await record({state:result?.uncertain?'uncertain':'rejected',httpStatus:status,gatewayStatus:result?.gatewayStatus||null,reason:String(result?.error||'SMS submission could not be confirmed').slice(0,500)});console.error('[quote] employee SMS '+id+' was not confirmed ('+status+')');}
  }else{
   if(!mailer){await record({state:'rejected',reason:'Shop email is not configured'});continue;}
   const claim=await employeeStore(path,'POST',{...report,state:'attempted'});if(claim.conflict)continue;
   await mailer.sendMail({from:'"Broch Custom" <'+user+'>',to:job.to,subject:'New quote — Broch Custom',text:message,messageId:'<'+id+'@brochcustom.com>'});await record({state:'accepted'});
  }}catch(_){await record({state:'uncertain',reason:'Could not confirm the alert. Check the SMS gateway or email before retrying.'});console.error('[quote] an employee '+job.kind+' alert was not confirmed');}
 }
}
