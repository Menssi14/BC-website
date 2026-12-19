const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

(async () => {
  const { scanStorage } = await import('../lib/storage-stats.js');
  const pages = [
    { Contents: [{ Key: '_orders/art/a.webp', Size: 1024 }, { Key: '_designs/b.svg', Size: 20 }], IsTruncated: true, NextContinuationToken: 'next' },
    { Contents: [{ Key: '_store/c.png', Size: 500 }, { Key: '_share/d.pdf', Size: 200 }, { Key: '_fonts/e.otf', Size: 80 }, { Key: '_history/log.txt', Size: 10 }] },
  ];
  const tokens = [];
  const result = await scanStorage(async (token, signal) => {
    tokens.push(token); assert(signal instanceof AbortSignal); return pages[tokens.length - 1];
  });
  assert.deepEqual(tokens, [undefined, 'next']);
  assert.equal(result.bytes, 1834); assert.equal(result.files, 6); assert.equal(result.complete, true);
  assert.equal(result.groups.length, 6);
  assert.equal(result.groups.reduce((n, g) => n + g.bytes, 0), result.bytes);
  assert.equal(result.excludesVersionsAndSnapshots, true);
  assert.equal(result.scope, 'current-bucket-objects');
  assert(!('freeBytes' in result)); assert(!JSON.stringify(result).includes('a.webp'));
  const empty = await scanStorage(async () => ({})); assert.equal(empty.files, 0); assert(empty.complete);
  const limited = await scanStorage(async () => pages[0], { maxPages: 1 });
  assert.equal(limited.complete, false); assert.equal(limited.partialReason, 'scan_limit');
  assert.equal(limited.bytes, 1044);
  let calls = 0;
  const timed = await scanStorage(async () => { if (calls++) { const e = Error(); e.name = 'TimeoutError'; throw e; } return pages[0]; });
  assert.equal(timed.complete, false); assert.equal(timed.partialReason, 'time_limit');
  assert.equal(timed.files, 2);
  await assert.rejects(scanStorage(async () => pages[0]), /finish listing/);
  await assert.rejects(scanStorage(async () => ({ IsTruncated: true })), /finish listing/);
  await assert.rejects(scanStorage(async () => ({ Contents: [{ Key: 'x', Size: -1 }] })), /invalid file size/);
  await assert.rejects(scanStorage(async () => { throw Error('offline'); }), /offline/);

  const office = fs.readFileSync(path.join(__dirname, '../office.html'), 'utf8');
  const source = office.slice(office.indexOf('var emStorageSummary=')).split('// END ADMIN STORAGE VIEW DATA')[0];
  const timers = new Map(); let timerId = 0, paints = 0, fail = false, fetchCalls = 0;
  const runtime = { AbortController, SyntaxError, setTimeout(fn) { timers.set(++timerId, fn); return timerId; }, clearTimeout(id) { timers.delete(id); }, emStoragePaint() { paints++; },
    async fetch(url, options) {
      fetchCalls++; assert.equal(url, '/api/minio-file'); assert.equal(options.method, 'POST');
      assert.deepEqual(JSON.parse(options.body), { action: 'storage-stats' });
      assert.equal(options.cache, 'no-store'); assert(options.signal instanceof AbortSignal);
      if (fail) throw Error('offline');
      return { ok: true, json: async () => ({ ok: true, ...result }) };
    },
  };
  vm.createContext(runtime); vm.runInContext(source, runtime);
  assert.equal(runtime.emStorageBytes(0), '0 B'); assert.equal(runtime.emStorageBytes(1024), '1 KB');
  for (const data of [{}, { ok: true, bytes: -1, files: 1, complete: true }, { ok: true, bytes: 1, files: 1 }, { ok: true, bytes: 2, files: 1, complete: true, groups: [{ label: 'x', bytes: 1, files: 1 }] }]) {
    assert.throws(() => runtime.emStorageNormalize(data));
  }
  const pending = runtime.emStorageRead(); await runtime.emStorageRead(); await pending;
  assert.equal(fetchCalls, 1); assert.equal(runtime.emStorageBusy, false); assert.equal(runtime.emStorageError, '');
  const last = runtime.emStorageSummary; assert.equal(last.bytes, result.bytes);
  fail = true; await runtime.emStorageRead();
  assert.equal(runtime.emStorageSummary, last); assert.equal(runtime.emStorageError, 'offline');
  assert.equal(timers.size, 0); assert(paints >= 4);
  assert(office.includes("cxButton('Storage',emStorage,'cx-person em-admin-row')"));
  assert(office.includes('Remaining disk space · not connected'));
  for (const match of office.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=|application\/(?:ld\+)?json/.test(match[1])) continue;
    new vm.Script(match[2], { filename: 'office-inline.js' });
  }
  console.log('PASS: paginated read-only totals, breakdown, empty bucket, partial/time limits, invalid data, no invented capacity, refresh deduplication and stale-reading preservation; Office scripts parse. No live data changed.');
})().catch(error => { console.error(error); process.exitCode = 1; });
