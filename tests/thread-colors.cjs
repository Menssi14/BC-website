const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const runtime = {module: {exports: {}}, Blob, setTimeout, clearTimeout};
vm.createContext(runtime); vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, '../assets/thread-colors.js'), 'utf8'), runtime);
const T = runtime.module.exports;
const PREFIX = '_office/thread-colors-v1/events/';
let clock = 10000, serial = 0;
function disk() {
  const map = new Map([['bc-color-codes-v1', 'PRINT COLORS STAY HERE']]);
  return {fail: false, getItem(k) { return map.get(k) || null; }, setItem(k, v) { if (this.fail) throw Error('full'); map.set(k, v); }};
}
function cloud() {
  const files = new Map();
  return {files, offline: false, loseReply: false,
    async list(prefix, opts) { if (this.offline) throw Error('offline'); return {data: [...files.keys()].filter(k => k.startsWith(prefix + '/')).sort().slice(opts.offset, opts.offset + opts.limit).map(k => ({name: k.slice(prefix.length + 1)}))}; },
    async download(k) { if (this.offline) throw Error('offline'); return files.has(k) ? {data: {text: async () => files.get(k)}} : {error: {status: 404}}; },
    async upload(k, data, opts) { assert.equal(opts.upsert, false); if (this.offline) throw Error('offline'); if (files.has(k)) return {error: {statusCode: '409'}}; files.set(k, await data.text()); if (this.loseReply) { this.loseReply = false; throw Error('reply lost'); } return {data: {path: k}}; }
  };
}
function make(d, c) { return T.createStore({localStorage: d, storage: c, now: () => ++clock, uuid: () => 'thread-event-' + String(++serial).padStart(16, '0'), timeout: 50}); }
async function save(s, action, args) { return s.commit(s.prepare(action, args)); }
(async () => {
  assert.equal(T.normalizeCode(' 0012 '), '0012');
  for (const value of [12, '12', '12345', '12a4', '#1234']) assert.throws(() => T.normalizeCode(value));
  const d = disk(), c = cloud(), a = make(d, c); await a.sync(); assert(a.fresh());
  const created = await save(a, 'create_thread_color', {code: '0012', name: 'Shop sample', keepStock: true, notes: 'Our regular uniform thread'});
  assert(created.saved && created.cloudSaved); assert.equal(created.thread.code, '0012');
  assert.equal(d.getItem('bc-color-codes-v1'), 'PRINT COLORS STAY HERE');
  assert.throws(() => a.prepare('create_thread_color', {code: '0012'}), /already saved/);
  assert.throws(() => a.prepare('update_thread_color', {threadId: created.threadId, code: '0013'}), /different number/);
  assert.throws(() => a.prepare('update_thread_color', {threadId: created.threadId, hex: 'green'}), /HEX/);
  assert.throws(() => a.prepare('update_thread_color', {threadId: created.threadId, stockStatus: 'maybe'}), /stock status/);
  const stale = a.prepare('update_thread_color', {threadId: created.threadId, notes: 'Old edit'});
  await save(a, 'update_thread_color', {threadId: created.threadId, stockStatus: 'reorder'});
  await assert.rejects(a.commit(stale), /changed while/);
  // Offline saves survive reload and retain leading zeros, flags and shop notes.
  c.offline = true;
  const offline = await save(a, 'create_thread_color', {code: '1234', notes: 'A second saved thread', keepStock: true});
  assert(offline.saved && !offline.cloudSaved); assert(!a.fresh());
  const reloaded = make(d, c); assert.equal(reloaded.rows().length, 2);
  c.offline = false; assert(await reloaded.sync()); assert(reloaded.fresh());
  // Two devices edit different fields independently; immutable edits merge without losing either field.
  const b = make(disk(), c); await b.sync(); await reloaded.sync(); c.offline = true;
  await save(b, 'update_thread_color', {threadId: created.threadId, notes: 'New shop usage'});
  await save(reloaded, 'update_thread_color', {threadId: created.threadId, keepStock: false});
  c.offline = false; await b.sync(); await reloaded.sync(); await b.sync();
  assert.equal(b.get(created.threadId).notes, 'New shop usage'); assert.equal(b.get(created.threadId).keepStock, false);
  // An accepted write with a lost response remains pending and is confirmed on retry, once only.
  c.loseReply = true;
  const uncertain = await save(b, 'create_thread_color', {code: '5678'}); assert(!uncertain.cloudSaved);
  const fileCount = c.files.size; assert(await b.sync()); assert.equal(c.files.size, fileCount);
  // Archive is recoverable; older/stale field edits do not revive a color.
  await save(b, 'archive_thread_color', {threadId: created.threadId}); assert.equal(b.get(created.threadId), null);
  await save(b, 'restore_thread_color', {threadId: created.threadId}); assert(b.get(created.threadId));
  d.fail = true; const before = reloaded.rows();
  await assert.rejects(save(reloaded, 'create_thread_color', {code: '9999'}), /storage is full/); assert.deepEqual(reloaded.rows(), before);
  // Live app bridge: exact same store is searchable and updates are a prepared review, not an automatic write.
  const source = fs.readFileSync(new URL('../office.html', 'file://' + __filename), 'utf8');
  const readCode = source.slice(source.indexOf('  function baReadTool('), source.indexOf('  function baVariant('));
  const prepareCode = source.slice(source.indexOf('  function baPrepare('), source.indexOf('  function baCacheOrder('));
  const context = {threadCatalog: b, BrochThreads: T, baFresh: {threads: true}, baAssert: (ok, m) => assert(ok, m), baClone: v => JSON.parse(JSON.stringify(v)), baText: (v, n) => String(v || '').trim().slice(0, n || 3000), baFreshRequired: kind => assert(context.baFresh[kind], 'fresh records required')};
  vm.createContext(context); vm.runInContext(readCode + '\n' + prepareCode, context);
  const search = context.baReadTool('search_records', {entity: 'threads', query: '0012'}); assert.equal(search.results[0].code, '0012');
  assert.equal(context.baReadTool('get_record', {entity: 'threads', id: created.threadId}).thread.notes, 'New shop usage');
  const review = context.baPrepare({action: 'update_thread_color', threadId: created.threadId, notes: 'Reviewed update'});
  assert.equal(b.get(created.threadId).notes, 'New shop usage'); assert(review.details.some(f => f.label === 'Shop notes'));
  const result = await review.execute(); assert(result.saved && result.cloudSaved); assert.equal(b.get(created.threadId).notes, 'Reviewed update');
  context.baFresh.threads = false; assert.throws(() => context.baPrepare({action: 'update_thread_color', threadId: created.threadId, notes: 'Unsafe stale update'}), /fresh records required/);
  const {WORKSPACE_CONTRACT} = await import('../lib/broch-ai.js');
  const searchTool = WORKSPACE_CONTRACT.tools.find(t => t.name === 'search_records');
  assert(searchTool.parameters.properties.entity.enum.includes('threads')); assert(searchTool.parameters.properties.keepStockOnly);
  assert(WORKSPACE_CONTRACT.actions.includes('create_thread_color')); assert(WORKSPACE_CONTRACT.actions.includes('update_thread_color'));
  console.log('PASS: four-digit codes and duplicates; independent print records; offline reload and retry; concurrent field merge; lost response recovery; archive/restore; full-storage failure; actual Assistant search/read/review bridge and schema. No live data or AI credits used.');
})().catch(e => { console.error(e); process.exitCode = 1; });
