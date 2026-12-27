import {readProtectedOrderManifest} from '../lib/order-intake.js';
// api/minio-file.js
// Hands out short-lived, signed links so the browser can talk to MinIO directly
// without ever seeing the MinIO username or password.
//
// POST { action: "upload-url", key, contentType }  -> { ok, url, key, expiresIn }
// POST { action: "view-urls",  keys: [ ... ] }     -> { ok, urls: { key: url } }
// GET  ?action=download-share&key=...              -> redirect to signed attachment
// POST { action: "share-video-url", key }          -> signed, inline video URL
// POST { action: "delete", key }                   -> { ok, key }
// POST { action: "list",    prefix }                -> { ok, files: [ {key,size,updated} ] }
//
// Uploads go browser -> MinIO directly, so Vercel's ~4.5MB request limit does
// not apply to the artwork itself.

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { scanStorage } from '../lib/storage-stats.js';

const UPLOAD_TTL = 900;    // 15 minutes to finish an upload
const VIEW_TTL = 21600;    // 6 hours for a viewable image link
const MAX_KEYS_PER_CALL = 500;
const MAX_CLEANUP_KEYS = 20;
const CANDIDATE_PREFIXES = ['_designs/', '_store/art/', '_orders/art/'];
const HISTORY_PREFIX = '_history/deletions/';
const SUPABASE_URL = 'https://ixuxzdaevbytnznxmtal.supabase.co';
const SUPABASE_BUCKET = 'files';

// Only these prefixes may be written to, so a stray call cannot overwrite
// settings files or other people's folders.
const ALLOWED_PREFIXES = ['_catalog/', '_designs/', '_fonts/', '_share/', '_store/', '_orders/'];

function badKey(key) {
  if (typeof key !== 'string' || !key.length || key.length > 512) return true;
  if (key.includes('..') || key.startsWith('/')) return true;
  return !ALLOWED_PREFIXES.some((p) => key.startsWith(p));
}

// Public File Share files only; never expose a new download route for orders,
// fonts, private metadata, or other storage areas.
function isSharedFile(key) {
  if (badKey(key) || !key.startsWith('_share/')) return false;
  const name = key.slice('_share/'.length);
  return !!name && !name.startsWith('_') && !/[\/\\\x00-\x1f\x7f]/.test(name) &&
    !/^kiosk_[a-f0-9]{48}_state\.json$/.test(name) && !/\.pending$/i.test(name);
}

function shareAttachmentName(key) {
  const name = key.slice('_share/'.length)
    .replace(/^kiosk_[a-f0-9]{48}_[a-f0-9]{32}_/, '').replace(/^\d+_/, '') || 'download';
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const utf8 = encodeURIComponent(name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  return 'attachment; filename="' + ascii + '"; filename*=UTF-8\'\'' + utf8;
}

const SHARE_VIDEO_TYPES = { mp4:'video/mp4', m4v:'video/mp4', mov:'video/quicktime',
  webm:'video/webm', ogv:'video/ogg', avi:'video/x-msvideo', mkv:'video/x-matroska' };

function makeClient() {
  const endpoint = process.env.MINIO_ENDPOINT;
  const accessKeyId = process.env.MINIO_ACCESS_KEY;
  const secretAccessKey = process.env.MINIO_SECRET_KEY;
  const bucket = process.env.MINIO_BUCKET;
  const region = process.env.MINIO_REGION || 'us-east-1';
  const forcePathStyle =
    String(process.env.MINIO_FORCE_PATH_STYLE || 'true').toLowerCase() !== 'false';

  const missing = [];
  if (!endpoint) missing.push('MINIO_ENDPOINT');
  if (!accessKeyId) missing.push('MINIO_ACCESS_KEY');
  if (!secretAccessKey) missing.push('MINIO_SECRET_KEY');
  if (!bucket) missing.push('MINIO_BUCKET');
  if (missing.length) return { missing };

  return {
    bucket,
    client: new S3Client({
      endpoint,
      region,
      forcePathStyle,
      credentials: { accessKeyId, secretAccessKey },
    }),
  };
}


// Read the CURRENT Supabase records before releasing an uploaded image.
// This must fail CLOSED if the cloud is unavailable or a document cannot be parsed.
// We use the same read-only anon token already used by the frontends; a server-side
// SUPABASE_ANON_KEY environment variable is preferred if configured.
async function readCloud(path, token, required = false) {
  if(path==='_orders/orders.json'){
    if(process.env.BROCH_RECORDS_MODE==='database')return readProtectedOrderManifest();
    if(process.env.BROCH_RECORDS_MODE!=='legacy')throw new Error('Order storage mode unavailable; cleanup skipped.');
  }
  const uri = SUPABASE_URL + '/storage/v1/object/authenticated/' +
    SUPABASE_BUCKET + '/' + path.split('/').map(encodeURIComponent).join('/') +
    '?cleanupCheck=' + Date.now();
  const resp = await fetch(uri, { headers: {
    apikey: token, Authorization: 'Bearer ' + token,
    'Cache-Control': 'no-cache',
  }, signal: AbortSignal.timeout(8500) });
  if (!resp.ok) {
    // 404 is allowed only for OPTIONAL metadata that has never been created.
    if (resp.status === 404 && !required) return null;
    throw new Error('Could not verify ' + path + ' (' + resp.status + '). No files deleted.');
  }
  const txt = await resp.text();
  // Reject garbled or unexpected content rather than treating it as no references.
  const parsed = JSON.parse(txt);
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid cloud manifest: ' + path);
  return { parsed, txt };
}

async function currentReferences(token) {
  if (!token || typeof token !== 'string' || token.length > 3000) {
    throw new Error('Supabase read token unavailable; cleanup skipped safely.');
  }
  const files = [
    ['_catalog/catalog.json', true],
    ['_store/products.json', true],
    ['_orders/orders.json', true],
    ['_store/collections.json', false],
    ['_store/utrgv.json', false],
    ['_store/collection-utrgv.json', false],
  ];
  const docs = [];
  for (const [path, required] of files) {
    const result = await readCloud(path, token, required);
    if (result) docs.push({ path, text: result.txt, value: result.parsed });
  }
  const coll = docs.find(d => d.path === '_store/collections.json');
  if (coll) {
    if (!Array.isArray(coll.value.collections)) throw new Error('Invalid collections list. No files deleted.');
    if (coll.value.collections.length > 100) throw new Error('Too many collections to check safely.');
    for (const c of coll.value.collections) {
      if (!c || typeof c.id !== 'string' || !/^[a-z0-9-]{1,40}$/i.test(c.id)) {
        throw new Error('Invalid collection identifier; cleanup skipped.');
      }
      if (c.id === 'utrgv') continue;
      const path = '_store/collection-' + c.id + '.json';
      const result = await readCloud(path, token, true);
      docs.push({ path, text: result.txt, value: result.parsed });
    }
  }
  // Required document shapes: a successful but empty JSON object is NOT proof
  // that a file is no longer used.
  const catalog = docs.find(d => d.path === '_catalog/catalog.json');
  const products = docs.find(d => d.path === '_store/products.json');
  const orders = docs.find(d => d.path === '_orders/orders.json');
  if (!Array.isArray(catalog?.value.designs) || !Array.isArray(catalog?.value.folders) ||
      !Array.isArray(products?.value) || !Array.isArray(orders?.value.orders)) {
    throw new Error('Cloud manifests incomplete; cleanup skipped.');
  }
  return docs;
}

// Immutable, very small TXT events rather than a shared append-only file:
// two simultaneous serverless deletes cannot overwrite one another's history.
async function deleteWithHistory(client, bucket, key, reason) {
  let bytes = 0;
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    bytes = Number(head.ContentLength || 0);
  } catch (err) {
    if (err?.$metadata?.httpStatusCode === 404 || err?.name === 'NotFound') {
      return { key, status: 'not-found', bytes: 0 };
    }
    throw err;
  }
  const when = new Date();
  const stamp = when.toISOString().replace(/[:.]/g, '-');
  const rand = Math.random().toString(36).slice(2, 12);
  const logKey = HISTORY_PREFIX + when.toISOString().slice(0, 10) + '/' + stamp + '-' + rand + '.txt';
  const detail = 'Time UTC: ' + when.toISOString() + '\nReason: ' + reason +
    '\nFile key: ' + key + '\nPrevious size: ' + bytes + ' bytes\n';
  // Reserve a TXT audit record first. If history cannot be written (permissions,
  // NAS outage), do not delete the artwork and lose the audit trail.
  await client.send(new PutObjectCommand({
    Bucket: bucket, Key: logKey, Body: detail + 'Status: PENDING\n',
    ContentType: 'text/plain; charset=utf-8',
  }));
  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  } catch (err) {
    try {
      await client.send(new PutObjectCommand({
        Bucket: bucket, Key: logKey, Body: detail + 'Status: DELETE FAILED\n',
        ContentType: 'text/plain; charset=utf-8',
      }));
    } catch (_) { /* the PENDING record still exists */ }
    throw err;
  }
  let historySaved = false;
  try {
    await client.send(new PutObjectCommand({
      Bucket: bucket, Key: logKey, Body: detail + 'Status: DELETED\n',
      ContentType: 'text/plain; charset=utf-8',
    }));
    historySaved = true;
  } catch (err) {
    console.error('[storage] Deleted, but could not finalize history:', key, err);
    // The PENDING record remains for an administrator to inspect.
  }

  return { key, status: 'deleted', bytes, historySaved };
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

export default async function handler(req, res) {
  const directDownload = req.method === 'GET' && req.query?.action === 'download-share';
  if (req.method !== 'POST' && !directDownload) {
    return res.status(405).json({ ok: false, error: 'Use POST.' });
  }
  if (directDownload && !isSharedFile(req.query.key)) {
    return res.status(400).json({ ok: false, error: 'Invalid File Share download.' });
  }

  const setup = makeClient();
  if (setup.missing) {
    return res.status(500).json({
      ok: false,
      step: 'environment-variables',
      error: 'Missing required environment variables in Vercel.',
      missing: setup.missing,
    });
  }
  const { client, bucket } = setup;

  // A normal browser download follows this redirect. The large file goes
  // directly from MinIO to the browser download manager, not through Vercel
  // or a JavaScript Blob. The signed headers preserve the original filename.
  if (directDownload) {
    try {
      const key = req.query.key;
      const url = await getSignedUrl(client, new GetObjectCommand({
        Bucket: bucket, Key: key, ResponseContentDisposition: shareAttachmentName(key),
        ResponseContentType: 'application/octet-stream',
      }), { expiresIn: VIEW_TTL });
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Location', url);
      return res.status(302).end();
    } catch (err) {
      return res.status(502).json({ ok: false, error: 'Could not prepare download. Please go back and try again.' });
    }
  }

  let body;
  try {
    body = await readBody(req);
  } catch {
    return res.status(400).json({ ok: false, error: 'Body was not valid JSON.' });
  }

  const action = body && body.action;

  try {
    // Compact order photos can upload through Vercel. This avoids CORS and
    // direct MinIO network problems on iPhones while keeping the artwork on NAS.
    // Restrict the route to small image objects and the order-photo prefix.
    if (action === 'upload-photo') {
      const key = body.key;
      if (badKey(key) || !/^_orders\/art\/[a-zA-Z0-9._-]{6,120}\.(webp|jpg|jpeg|png)$/.test(key)) {
        return res.status(400).json({ ok: false, error: 'Invalid order photo key.' });
      }
      const data = body.data;
      if (typeof data !== 'string' || data.length > 3000100) {
        return res.status(413).json({ ok: false, error: 'Photo is too large for website upload.' });
      }
      const match = /^data:(image\/(?:webp|jpeg|png));base64,/.exec(data);
      if (!match) return res.status(400).json({ ok: false, error: 'Unsupported order photo type.' });
      const encoded = data.slice(match[0].length);
      if (!encoded || encoded.length > 3000000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) {
        return res.status(400).json({ ok: false, error: 'Invalid photo encoding.' });
      }
      const raw = Buffer.from(encoded, 'base64');
      if (!raw.length || raw.length > 2250000) {
        return res.status(413).json({ ok: false, error: 'Photo is too large.' });
      }
      const mime = match[1];
      const validImage = mime === 'image/jpeg'
        ? raw[0] === 0xff && raw[1] === 0xd8 && raw[2] === 0xff
        : mime === 'image/png'
          ? raw.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
          : raw.subarray(0, 4).toString('ascii') === 'RIFF' && raw.subarray(8, 12).toString('ascii') === 'WEBP';
      if (!validImage) return res.status(400).json({ ok: false, error: 'Invalid image data.' });
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: raw,
        ContentType: mime }));
      const confirm = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      if (Number(confirm.ContentLength || 0) !== raw.length) {
        return res.status(502).json({ ok: false, error: 'NAS did not retain the complete photo.' });
      }
      return res.status(200).json({ ok: true, key, bytes: raw.length });
    }

    // This checks an actual stored object, not merely whether MinIO responds
    // to a health request. The Orders app saves a photo reference only after
    // this verification confirms its complete byte count.
    if (action === 'verify-photo') {
      const key = body.key;
      const expected = Number(body.bytes);
      if (badKey(key) || !/^_orders\/art\/[a-zA-Z0-9._-]{6,120}\.(webp|jpg|jpeg|png)$/.test(key) ||
          !Number.isInteger(expected) || expected < 1 || expected > 2250000) {
        return res.status(400).json({ ok: false, error: 'Invalid photo verification request.' });
      }
      let size;
      try {
        const info = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
        size = Number(info.ContentLength || 0);
      } catch (err) {
        if (err?.$metadata?.httpStatusCode === 404 || err?.name === 'NotFound') {
          return res.status(404).json({ ok: false, error: 'Photo does not exist on NAS.' });
        }
        throw err;
      }
      if (size !== expected) {
        return res.status(409).json({ ok: false, error: 'Uploaded photo size mismatch.' });
      }
      return res.status(200).json({ ok: true, key, bytes: size });
    }

    if (action === 'upload-url') {
      const key = body.key;
      if (badKey(key)) {
        return res.status(400).json({ ok: false, error: 'Bad or disallowed key.', key });
      }
      const url = await getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          ContentType: body.contentType || 'application/octet-stream',
        }),
        { expiresIn: UPLOAD_TTL }
      );
      return res.status(200).json({ ok: true, url, key, expiresIn: UPLOAD_TTL });
    }

    if (action === 'share-video-url') {
      const key = body.key;
      const ext = typeof key === 'string' ? key.split('.').pop().toLowerCase() : '';
      if (!isSharedFile(key) || !Object.hasOwn(SHARE_VIDEO_TYPES, ext)) {
        return res.status(400).json({ ok: false, error: 'Invalid File Share video.' });
      }
      // Supply a reliable media MIME even for older uploads stored as octet-stream.
      // Native video requests can seek using byte ranges against the signed object.
      const url = await getSignedUrl(client, new GetObjectCommand({
        Bucket: bucket, Key: key, ResponseContentType: SHARE_VIDEO_TYPES[ext],
        ResponseContentDisposition: 'inline',
      }), { expiresIn: VIEW_TTL });
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ ok: true, url, expiresIn: VIEW_TTL });
    }

    if (action === 'view-urls') {
      const keys = Array.isArray(body.keys) ? body.keys : [];
      if (!keys.length) {
        return res.status(400).json({ ok: false, error: 'No keys given.' });
      }
      if (keys.length > MAX_KEYS_PER_CALL) {
        return res.status(400).json({
          ok: false,
          error: 'Too many keys in one call.',
          max: MAX_KEYS_PER_CALL,
          got: keys.length,
        });
      }
      const urls = {};
      const skipped = [];
      await Promise.all(
        keys.map(async (key) => {
          if (badKey(key)) { skipped.push(key); return; }
          urls[key] = await getSignedUrl(
            client,
            new GetObjectCommand({ Bucket: bucket, Key: key }),
            { expiresIn: VIEW_TTL }
          );
        })
      );
      return res.status(200).json({ ok: true, urls, skipped, expiresIn: VIEW_TTL });
    }

    if (action === 'list') {
      const prefix = typeof body.prefix === 'string' ? body.prefix : '';
      if (!prefix || !ALLOWED_PREFIXES.some((p) => prefix.startsWith(p))) {
        return res.status(400).json({ ok: false, error: 'Disallowed prefix.', prefix });
      }
      const files = [];
      let token;
      do {
        const out = await client.send(
          new ListObjectsV2Command({
            Bucket: bucket,
            Prefix: prefix,
            MaxKeys: 1000,
            ContinuationToken: token,
          })
        );
        (out.Contents || []).forEach((o) => {
          files.push({
            key: o.Key,
            size: o.Size,
            updated: o.LastModified ? new Date(o.LastModified).getTime() : 0,
          });
        });
        token = out.IsTruncated ? out.NextContinuationToken : undefined;
      } while (token && files.length < 5000);

      files.sort((a, b) => b.updated - a.updated);
      return res.status(200).json({ ok: true, prefix, files });
    }

    if (action === 'delete') {
      const key = body.key;
      if (badKey(key)) {
        return res.status(400).json({ ok: false, error: 'Bad or disallowed key.', key });
      }
      // Direct deletes are for standalone shared files and fonts only.
      // Artwork needs the reference check below.
      if (!['_share/', '_fonts/'].some(p => key.startsWith(p))) {
        return res.status(403).json({ ok: false, error: 'Artwork requires cleanup-unused reference verification.' });
      }
      const result = await deleteWithHistory(client, bucket, key, 'manual removal');
      return res.status(200).json({ ok: true, ...result });
    }

    if (action === 'storage-stats') {
      const summary = await scanStorage((token, signal) => client.send(
        new ListObjectsV2Command({
          Bucket: bucket, MaxKeys: 1000, ContinuationToken: token,
        }), { abortSignal: signal }
      ));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ ok: true, ...summary });
    }

    if (action === 'cleanup-unused') {
      const keys = Array.isArray(body.keys) ? [...new Set(body.keys)] : [];
      if (!keys.length || keys.length > MAX_CLEANUP_KEYS ||
          keys.some(k => badKey(k) || !CANDIDATE_PREFIXES.some(p => k.startsWith(p)))) {
        return res.status(400).json({ ok: false, error: 'Invalid cleanup keys (max 20).' });
      }
      let refs;
      try {
        refs = await currentReferences(process.env.SUPABASE_ANON_KEY || body.supabaseKey);
      } catch (err) {
        // Fail closed: NEVER assume a file is orphaned during a cloud outage.
        return res.status(503).json({ ok: false, error: 'Reference check failed; nothing deleted.', message: err.message });
      }
      const results = [];
      for (const key of keys) {
        // A conservative text search also counts legacy references anywhere in
        // the metadata (including storefront collections and saved order data).
        const found = refs.find(doc => doc.text.includes(key));
        if (found) {
          results.push({ key, status: 'in-use', source: found.path });
          continue;
        }
        try {
          results.push(await deleteWithHistory(client, bucket, key, 'unreferenced artwork cleanup'));
        } catch (err) {
          results.push({ key, status: 'error', message: err.message || String(err) });
        }
      }
      return res.status(200).json({ ok: true, results });
    }

    return res.status(400).json({
      ok: false,
      error: 'Unknown action.',
      allowed: ['upload-photo', 'verify-photo', 'upload-url', 'view-urls', 'share-video-url', 'list', 'delete', 'cleanup-unused', 'storage-stats'],
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      step: action || 'unknown',
      error: err && err.name ? err.name : 'UnknownError',
      message: err && err.message ? err.message : String(err),
    });
  }
}

