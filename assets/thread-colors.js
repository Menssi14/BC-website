/* Broch thread reference: manual-first records shared with the Assistant. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BrochThreads = api;
}(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var PREFIX = '_office/thread-colors-v1/events', LOCAL = 'bc-thread-colors-v1';
  var FIELDS = ['name', 'notes', 'keepStock', 'stockStatus', 'hex', 'archived'];
  var STATUS = {untracked: 'Not tracked', in_stock: 'In stock', reorder: 'To order'};
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function assert(ok, text) { if (!ok) throw Error(text); }
  function code(v) { assert(typeof v === 'string' && /^\d{4}$/.test(v.trim()), 'Use the four-digit thread number, including any leading zero.'); return v.trim(); }
  function recordId(v) { return 'madeira-polyneon-' + code(v); }
  function patch(v) {
    assert(v && typeof v === 'object' && !Array.isArray(v), 'Invalid thread details.');
    var out = {};
    FIELDS.forEach(function (key) {
      if (v[key] === undefined) return;
      if (key === 'keepStock' || key === 'archived') { assert(typeof v[key] === 'boolean', 'Use a yes or no stock option.'); out[key] = v[key]; }
      else if (key === 'stockStatus') { assert(Object.hasOwn(STATUS, v[key]), 'Choose a stock status.'); out[key] = v[key]; }
      else {
        assert(typeof v[key] === 'string', 'Use text for thread details.');
        var text = v[key].trim(), limit = key === 'notes' ? 1500 : key === 'name' ? 100 : 7;
        assert(text.length <= limit, key === 'notes' ? 'Keep notes under 1,500 characters.' : 'That thread detail is too long.');
        if (key === 'hex') assert(!text || /^#[a-f0-9]{6}$/i.test(text), 'Use a six-digit HEX swatch or leave it blank.');
        out[key] = key === 'hex' ? text.toUpperCase() : text;
      }
    });
    return out;
  }
  function event(v) {
    try {
      assert(v && typeof v.id === 'string' && /^[a-z0-9-]{16,80}$/i.test(v.id), 'Invalid event.');
      assert(Number.isSafeInteger(v.at) && v.at > 0, 'Invalid date.');
      var number = code(v.code), clean = patch(v.patch);
      assert(Object.keys(clean).length, 'Empty event.');
      return {v: 1, id: v.id, at: v.at, code: number, patch: clean};
    } catch (_) { return null; }
  }
  function fold(events) {
    var by = new Map();
    Object.values(events || {}).map(event).filter(Boolean).sort(function (a, b) { return a.at - b.at || a.id.localeCompare(b.id); }).forEach(function (e) {
      var id = recordId(e.code), row = by.get(id) || {id: id, brand: 'Madeira', line: 'Polyneon', code: e.code, name: '', notes: '', keepStock: false, stockStatus: 'untracked', hex: '', archived: false, updatedAt: 0};
      Object.assign(row, e.patch); row.updatedAt = e.at; row.revision = e.id; by.set(id, row);
    });
    return Array.from(by.values()).sort(function (a, b) { return Number(b.keepStock) - Number(a.keepStock) || a.code.localeCompare(b.code); });
  }
  function createStore(options) {
    options = options || {};
    var disk = options.localStorage, cloud = options.storage, now = options.now || Date.now;
    var uuid = options.uuid || function () { return crypto.randomUUID(); };
    var events = {}, pending = {}, listeners = [], fresh = false, running = null, again = false, status = 'On this device';
    async function request(promise) {
      var timer;
      try { return await Promise.race([promise, new Promise(function (_, reject) { timer = setTimeout(function () { reject(Error('Thread connection timed out.')); }, options.timeout || 12000); })]); }
      finally { clearTimeout(timer); }
    }
    try {
      var saved = JSON.parse(disk && disk.getItem(LOCAL) || 'null');
      Object.values(saved && saved.events || {}).forEach(function (e) { var x = event(e); if (x) events[x.id] = x; });
      Object.keys(saved && saved.pending || {}).forEach(function (id) { if (events[id]) pending[id] = true; });
    } catch (_) { status = 'Could not read saved threads'; }
    function notify() { listeners.forEach(function (fn) { fn(); }); }
    function persist(nextEvents, nextPending) {
      assert(disk, 'Device storage is unavailable. Keep your notes before closing.');
      try { disk.setItem(LOCAL, JSON.stringify({v: 1, events: nextEvents, pending: nextPending})); }
      catch (_) { throw Error('Device storage is full. The thread change was not saved.'); }
      events = nextEvents; pending = nextPending;
    }
    function rows(includeArchived) { return clone(fold(events).filter(function (r) { return includeArchived || !r.archived; })); }
    function get(id, includeArchived) { return rows(includeArchived).find(function (r) { return r.id === id; }) || null; }
    function prepare(action, args) {
      args = args || {};
      var existing, number, changes, old;
      if (action === 'create_thread_color') {
        number = code(args.code); existing = get(recordId(number), true);
        assert(!existing, 'Thread ' + number + ' is already saved. Edit or restore the existing color.');
        changes = Object.assign({name: '', notes: '', keepStock: false, stockStatus: 'untracked', hex: '', archived: false}, patch(args));
        changes.archived = false;
      } else {
        assert(action === 'update_thread_color' || action === 'archive_thread_color' || action === 'restore_thread_color', 'Unknown thread action.');
        existing = get(args.threadId, true); assert(existing, 'Choose a saved thread color first.'); number = existing.code;
        if (args.code !== undefined) assert(code(args.code) === number, 'Color numbers identify records. Add a new color for a different number.');
        changes = action === 'archive_thread_color' ? {archived: true} : action === 'restore_thread_color' ? {archived: false} : patch(args);
        if (action === 'update_thread_color') { assert(!existing.archived, 'Restore this color before editing it.'); delete changes.archived; }
      }
      assert(Object.keys(changes).length, 'No thread changes were supplied.');
      old = existing || null;
      return {action: action, code: number, id: recordId(number), before: old, patch: changes, stamp: JSON.stringify(old)};
    }
    async function commit(plan) {
      assert(plan && plan.id === recordId(plan.code), 'Invalid thread change.');
      assert(JSON.stringify(get(plan.id, true)) === plan.stamp, 'This thread changed while you were editing. Open it again before saving.');
      // Revalidate the approved patch instead of trusting caller-owned plan objects.
      var clean = patch(plan.patch), latest = fold(events).reduce(function (n, r) { return Math.max(n, r.updatedAt); }, 0);
      var e = event({id: uuid(), at: Math.max(now(), latest + 1), code: plan.code, patch: clean});
      assert(e, 'The thread record could not be prepared.');
      persist(Object.assign({}, events, {[e.id]: e}), Object.assign({}, pending, {[e.id]: true}));
      status = 'Saved on this device · syncing'; notify();
      await sync();
      return {saved: true, cloudSaved: !pending[e.id], threadId: plan.id, thread: get(plan.id, true)};
    }
    async function readCloud() {
      var found = {}, offset = 0;
      for (;;) {
        var result = await request(cloud.list(PREFIX, {limit: 1000, offset: offset, sortBy: {column: 'name', order: 'asc'}}));
        assert(result && !result.error && Array.isArray(result.data), 'Thread cloud list did not load.');
        var names = result.data.filter(function (x) { return /^[a-z0-9-]{16,80}\.json$/i.test(x.name); });
        // Keep requests bounded without changing the independent event identities.
        for (var start = 0; start < names.length; start += 8) {
          await Promise.all(names.slice(start, start + 8).map(async function (file) {
            var knownId=file.name.slice(0,-5);
            if(events[knownId]&&!pending[knownId]){found[knownId]=events[knownId];return;}
            var r = await request(cloud.download(PREFIX + '/' + file.name)); assert(r && !r.error && r.data, 'A thread record did not load.');
            var e = event(JSON.parse(await r.data.text())); assert(e && e.id + '.json' === file.name, 'A thread record is invalid.'); found[e.id] = e;
          }));
        }
        if (result.data.length < 1000) break;
        offset += result.data.length;
      }
      return found;
    }
    function sync() {
      if (running) { again = true; return running; }
      if (!cloud) { fresh = false; status = Object.keys(pending).length ? 'Saved on this device · cloud pending' : 'On this device'; notify(); return Promise.resolve(false); }
      running = (async function () {
        var ok = false;
        do {
          again = false; status = 'Syncing threads…'; notify();
          try {
            var remote = await readCloud();
            Object.keys(pending).forEach(function (id) { assert(!remote[id] || JSON.stringify(remote[id]) === JSON.stringify(events[id]), 'Conflicting thread event identity.'); });
            persist(Object.assign({}, events, remote), Object.assign({}, pending)); fresh = true;
            for (var id of Object.keys(pending)) {
              var e = events[id], r = await request(cloud.upload(PREFIX + '/' + id + '.json', new Blob([JSON.stringify(e)], {type: 'application/json'}), {upsert: false, cacheControl: '0'}));
              if (r && r.error) {
                assert(String(r.error.statusCode || r.error.status) === '409', 'Thread cloud save failed.');
                var existing = await request(cloud.download(PREFIX + '/' + id + '.json'));
                assert(existing && !existing.error && existing.data && JSON.stringify(event(JSON.parse(await existing.data.text()))) === JSON.stringify(e), 'Thread save could not be confirmed.');
              }
              assert(r, 'Thread cloud save did not respond.');
              var left = Object.assign({}, pending); delete left[id]; persist(Object.assign({}, events), left);
            }
            status = 'Saved to cloud'; ok = true;
          } catch (_) { fresh = false; status = Object.keys(pending).length ? 'Saved on this device · cloud pending' : 'Cloud unavailable · showing saved threads'; ok = false; }
          notify();
        } while (again && ok);
        return ok;
      }()).finally(function () { running = null; });
      return running;
    }
    return Object.freeze({rows: rows, get: get, prepare: prepare, commit: commit, sync: sync, fresh: function () { return fresh; }, status: function () { return status; }, subscribe: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (x) { return x !== fn; }); }; }});
  }
  function mount(options) {
    var store = options.store, overlay = options.overlay, print = overlay.querySelector('.cc-body'), current = 'print', filter = 'all', query = '', editing = null, dirty = false, busy = false;
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
    function button(text, fn, cls) { var b = el('button', cls || 'tc-button', text); b.type = 'button'; b.onclick = fn; return b; }
    var tabs = el('div', 'tc-tabs'), panel = el('section', 'tc-panel'), toolbar = el('div', 'tc-toolbar'), title = el('div'), syncLabel = el('button', 'tc-sync'), search = el('input', 'tc-search'), filters = el('div', 'tc-filters'), list = el('div', 'tc-list'), form = el('form', 'tc-form');
    tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Color guides'); panel.hidden = true; panel.id = 'threadColorPanel'; print.id = print.id || 'printColorPanel';
    var printTab = button('Print colors', function () { switchTab('print'); }), threadTab = button('Thread', function () { switchTab('thread'); });
    [[printTab, 'print', print], [threadTab, 'thread', panel]].forEach(function (x) { x[0].setAttribute('role', 'tab'); x[0].id = 'tc-tab-' + x[1]; x[0].setAttribute('aria-controls', x[2].id); x[2].setAttribute('role', 'tabpanel'); x[2].setAttribute('aria-labelledby', x[0].id); });
    tabs.append(printTab, threadTab); print.before(tabs); print.after(panel);
    title.append(el('h3', '', 'Madeira Polyneon'), el('p', 'tc-muted', 'Your shop’s saved thread numbers.'));
    toolbar.append(title, button('+ Color', function () { openForm(null); }, 'tc-button tc-primary'));
    syncLabel.type = 'button'; syncLabel.onclick = function () { store.sync(); }; syncLabel.setAttribute('aria-label', 'Retry thread cloud sync'); syncLabel.setAttribute('role', 'status');
    search.type = 'search'; search.placeholder = 'Find a number, color, or note'; search.setAttribute('aria-label', 'Search thread colors'); search.oninput = function () { query = search.value.toLowerCase(); render(); };
    [['all', 'All'], ['stock', 'Stock colors'], ['reorder', 'To order']].forEach(function (x) { var b = button(x[1], function () { filter = x[0]; render(); }); b.dataset.filter = x[0]; filters.append(b); });
    var archived = button('Archived colors', function () { filter = filter === 'archived' ? 'all' : 'archived'; render(); }, 'tc-archive-link');
    panel.append(toolbar, syncLabel, search, filters, form, list, archived); form.hidden = true; form.noValidate = true;
    function field(label, input) { var l = el('label', 'tc-field'); l.append(el('span', '', label), input); return l; }
    var number = el('input'), name = el('input'), notes = el('textarea'), hex = el('input'), keep = el('input'), stock = el('select'), error = el('p', 'tc-error'), formTitle = el('h4'), actions = el('div', 'tc-actions');
    number.type = 'text'; number.inputMode = 'numeric'; number.maxLength = 4; number.pattern = '[0-9]{4}'; number.placeholder = '4 digits'; number.required = true;
    name.maxLength = 100; name.placeholder = 'Optional color name'; notes.maxLength = 1500; notes.rows = 3; notes.placeholder = 'How we use this color in the shop'; hex.maxLength = 7; hex.placeholder = '#RRGGBB'; keep.type = 'checkbox';
    Object.keys(STATUS).forEach(function (key) { var o = el('option', '', STATUS[key]); o.value = key; stock.append(o); });
    var grid = el('div', 'tc-form-grid'), keepLabel = el('label', 'tc-keep'); keepLabel.append(keep, el('span', '', 'Always keep in stock'));
    grid.append(field('Thread number', number), field('Name (optional)', name), field('Stock status', stock), field('Preview swatch (optional)', hex));
    var remove = button('Archive color', async function () {
      if (!editing || busy) return;
      if (!await options.confirm('Archive Madeira Polyneon ' + editing.code + '? You can restore it from Archived colors.', {title: 'Archive thread color?', confirmLabel: 'Archive'})) return;
      try { busy = true; await store.commit(store.prepare('archive_thread_color', {threadId: editing.id})); dirty = false; hideForm(); render(); } catch (e) { error.textContent = e.message; } finally { busy = false; }
    }, 'tc-archive-link');
    var cancel = button('Cancel', async function () { if (await canLeave()) hideForm(); }), save = el('button', 'tc-button tc-primary', 'Save color'); save.type = 'submit';
    actions.append(remove, cancel, save); error.setAttribute('role', 'alert'); form.append(formTitle, grid, keepLabel, field('Shop notes', notes), error, actions);
    form.addEventListener('input', function () { dirty = true; });
    form.onsubmit = async function (e) {
      e.preventDefault(); if (busy) return; error.textContent = '';
      try {
        var args = {code: number.value, name: name.value, notes: notes.value, keepStock: keep.checked, stockStatus: stock.value, hex: hex.value};
        if (editing) args.threadId = editing.id;
        var plan = store.prepare(editing ? 'update_thread_color' : 'create_thread_color', args);
        if (editing) assert(plan.stamp === JSON.stringify(editing), 'This color changed. Reopen it to edit the latest details.');
        busy = true; save.disabled = cancel.disabled = true;
        var result = await store.commit(plan); dirty = false; hideForm(); options.toast(result.cloudSaved ? 'Thread color saved' : 'Saved on this device · cloud pending');
      } catch (failure) { error.textContent = failure.message; } finally { busy = false; save.disabled = cancel.disabled = false; render(); }
    };
    async function canLeave() { if (busy) return false; return !dirty || await options.confirm('Leave without saving these thread details?', {title: 'Unsaved thread color', confirmLabel: 'Discard changes', cancelLabel: 'Keep editing'}); }
    function hideForm() { form.hidden = true; editing = null; dirty = false; }
    async function openForm(row) {
      if (!await canLeave()) return;
      editing = row ? clone(row) : null; dirty = false; number.value = row ? row.code : ''; number.readOnly = !!row; name.value = row ? row.name : ''; notes.value = row ? row.notes : ''; hex.value = row ? row.hex : ''; keep.checked = !!(row && row.keepStock); stock.value = row ? row.stockStatus : 'untracked';
      formTitle.textContent = row ? 'Edit ' + row.code : 'New thread color'; error.textContent = ''; remove.hidden = !row; form.hidden = false; (row ? name : number).focus();
    }
    async function switchTab(next) {
      if (current === next) return;
      if (!await canLeave()) return; hideForm(); current = next; print.hidden = next !== 'print'; panel.hidden = next !== 'thread'; var printStatus=overlay.querySelector('#ccCloudStatus');if(printStatus)printStatus.hidden=next==='thread';paintTabs();
      if (next === 'thread') { render(); store.sync(); }
    }
    function paintTabs() { printTab.setAttribute('aria-selected', String(current === 'print')); threadTab.setAttribute('aria-selected', String(current === 'thread')); printTab.tabIndex = current === 'print' ? 0 : -1; threadTab.tabIndex = current === 'thread' ? 0 : -1; }
    tabs.onkeydown = function (e) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); switchTab(current === 'print' ? 'thread' : 'print').then(function () { (current === 'print' ? printTab : threadTab).focus(); }); } };
    function render() {
      syncLabel.textContent = store.status(); list.replaceChildren();
      Array.from(filters.children).forEach(function (b) { b.setAttribute('aria-pressed', String(filter === b.dataset.filter)); });
      archived.textContent = filter === 'archived' ? 'Back to active colors' : 'Archived colors';
      var rows = store.rows(true).filter(function (r) { return (filter === 'archived' ? r.archived : !r.archived) && (filter !== 'stock' || r.keepStock) && (filter !== 'reorder' || r.stockStatus === 'reorder') && (!query || [r.code, r.name, r.notes, r.brand, r.line].join(' ').toLowerCase().includes(query)); });
      if (!rows.length) list.append(el('p', 'tc-empty', query ? 'No matching thread colors.' : filter === 'all' ? 'Save the Madeira numbers your shop uses. Tap + Color to start.' : 'No colors in this view.'));
      rows.forEach(function (r) {
        var row = el('article', 'tc-card'), main = button('', function () { openForm(store.get(r.id)); }, 'tc-card-main'), swatch = el('span', 'tc-swatch'), text = el('span', 'tc-card-text');
        if (r.hex) swatch.style.backgroundColor = r.hex; else swatch.classList.add('tc-no-swatch'); swatch.setAttribute('aria-hidden', 'true');
        text.append(el('strong', 'tc-number', r.code), el('span', 'tc-color-name', r.name || 'Madeira Polyneon'));
        if (r.notes) text.append(el('span', 'tc-notes', r.notes));
        var flags = el('span', 'tc-flags'); if (r.keepStock) flags.append(el('span', 'tc-badge', 'Always stock')); if (r.stockStatus !== 'untracked') flags.append(el('span', 'tc-badge' + (r.stockStatus === 'reorder' ? ' tc-reorder' : ''), STATUS[r.stockStatus])); text.append(flags);
        main.append(swatch, text, el('span', 'tc-chevron', '›')); main.setAttribute('aria-label', 'Edit thread ' + r.code + (r.name ? ' ' + r.name : '')); row.append(main);
        if (r.archived) { main.disabled = true; row.append(button('Restore', async function () { try { await store.commit(store.prepare('restore_thread_color', {threadId: r.id})); } catch (e) { options.toast(e.message); } })); }
        list.append(row);
      });
    }
    store.subscribe(render); paintTabs(); render();
    // Existing close controls keep their appearance and gain the same in-app draft guard.
    overlay.addEventListener('click', function (e) {
      if (current !== 'thread' || (!e.target.closest('#colorCodesClose') && e.target !== overlay)) return;
      e.stopImmediatePropagation(); canLeave().then(function (leave) { if (leave) { hideForm(); overlay.classList.remove('show'); } });
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || current !== 'thread' || !overlay.classList.contains('show')) return;
      e.preventDefault(); e.stopImmediatePropagation(); canLeave().then(function (leave) { if (leave) { hideForm(); overlay.classList.remove('show'); } });
    }, true);
    return {canLeave: canLeave};
  }
  return Object.freeze({createStore: createStore, mount: mount, normalizeCode: code, recordId: recordId, fold: fold, statuses: STATUS});
}));

// Transitional Office-only extension entry point while the legacy page embeds its
// Admin implementation. Keep the separate module independent of thread records.
// When extracting Office's shell, move this import to that shell and remove it here.
if(typeof window!=='undefined'&&window.location&&typeof document!=='undefined'&&/^\/office(?:\.html)?\/?$/.test(window.location.pathname)){
  import('/assets/office-admin-master.js').catch(function(){console.warn('Master folder is unavailable. Other Office tools are unaffected.');});
}
