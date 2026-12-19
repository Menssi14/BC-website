(function (root) {
  'use strict';
  function listing(design, rows, name) {
    if (!design || typeof design.id !== 'string' || !design.id || design.id.length > 160 ||
        !Array.isArray(rows) || rows.some(function (x) { return !x || typeof x.src !== 'string'; })) {
      throw Error('The design or collection could not be read. Refresh and try again.');
    }
    var src = design.png || design.svg || '';
    if (typeof src !== 'string' || !/^(?:_designs\/[^?#]+|data:image\/(?:png|jpeg|webp|svg\+xml)[;,])/.test(src)) {
      throw Error('Choose a saved image from the design library.');
    }
    name = String(name || '').trim().slice(0, 160);
    if (!name) throw Error('Add a shirt name.');
    if (rows.some(function (x) { return x.id === design.id || x.src === src; })) {
      throw Error('This design is already in that collection.');
    }
    return rows.concat([{ id: design.id, name: name, src: src, thumb: '' }]);
  }
  async function publish(design, name, storage) {
    var before = await storage.read();
    var next = listing(design, before, name);
    await storage.thumbnail(next[next.length - 1]);
    await storage.write(next);
    return next;
  }
  function install(options) {
    var dialog, frame, publishDialog, status, submit, busy = false, previous;
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
    function button(text, action, cls) { var n = el('button', cls, text); n.type = 'button'; n.onclick = action; return n; }
    function send(value) { if (frame && frame.contentWindow) frame.contentWindow.postMessage(value, location.origin); }
    function close() {
      if (busy) return;
      if (publishDialog && publishDialog.open) publishDialog.close();
      if (dialog && dialog.open) dialog.close();
      if (previous && previous.isConnected) previous.focus();
    }
    function mount() {
      if (dialog) return;
      dialog = el('dialog', 'sl-dialog'); dialog.id = 'store-library-dialog'; dialog.setAttribute('aria-labelledby', 'sl-title');
      var head = el('header', 'sl-head'), title = el('div'); title.append(el('small', '', 'STORE ADMIN'));
      var heading = el('h2', '', 'Design library'); heading.id = 'sl-title'; title.append(heading);
      head.append(title, button('Back to store', close, 'sl-button sl-quiet'));
      var note = el('p', 'sl-note', 'Save designs here. Use Add to store when you’re ready to sell a shirt.');
      frame = el('iframe', 'sl-frame'); frame.title = 'Staff design library';
      frame.addEventListener('load', function () { if (options.isAdmin()) send('bc-admin-on'); });
      dialog.append(head, note, frame); document.body.append(dialog);
      dialog.addEventListener('cancel', function (e) { e.preventDefault(); close(); });
      frame.src = '/assets/store-design-library.html';
      window.addEventListener('message', function (e) {
        if (e.origin !== location.origin || e.source !== frame.contentWindow || !options.isAdmin()) return;
        var data = e.data;
        if (data && data.type === 'bc-library-ready') send('bc-admin-on');
        else if (data && data.type === 'bc-library-changed') options.onChanged();
        else if (data && data.type === 'bc-library-close') close();
        else if (data && data.type === 'bc-library-sell' && dialog.open) review(data.design);
      });
    }
    async function review(design) {
      if (!options.isAdmin() || busy) return;
      if (publishDialog) publishDialog.remove();
      publishDialog = el('dialog', 'sl-publish'); publishDialog.id = 'store-library-publish'; publishDialog.setAttribute('aria-labelledby', 'sl-publish-title');
      var head = el('header', 'sl-head'), heading = el('h2', '', 'Add a shirt to the store'); heading.id = 'sl-publish-title';
      head.append(heading, button('Cancel', function () { if (!busy) publishDialog.close(); }, 'sl-button sl-quiet'));
      var form = el('form', 'sl-form'); form.noValidate = true;
      var image = el('img', 'sl-preview'); image.alt = design && design.name || 'Selected design'; image.hidden = true;
      function field(label, input) { var wrap = el('label', 'sl-field'); wrap.append(el('span', '', label), input); form.append(wrap); }
      var name = el('input'); name.value = design && design.name || ''; name.maxLength = 160; name.autocomplete = 'off'; field('Shirt name', name);
      var collection = el('select'); var choices = options.collections();
      choices.forEach(function (c) { var option = el('option', '', c.name); option.value = c.id; collection.append(option); });
      collection.value = options.currentCollection(); field('Collection', collection);
      form.prepend(image);
      var priceNote = el('p', 'sl-note', options.pricing()); form.append(priceNote);
      form.append(button('Review shop price & sizes', function () {
        var pricing = options.editPricing();
        if (pricing) pricing.addEventListener('close', function () { priceNote.textContent = options.pricing(); }, {once:true});
      }, 'sl-button sl-quiet'));
      status = el('p', 'sl-status'); status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
      submit = el('button', 'sl-button sl-primary', 'Publish shirt'); submit.type = 'submit'; submit.disabled = !choices.length;
      form.append(status, submit); publishDialog.append(head, form); document.body.append(publishDialog); publishDialog.showModal(); name.focus();
      if (!choices.length) status.textContent = 'Create a store collection before adding a shirt.';
      options.preview(design).then(function (src) { if (image.isConnected && src) { image.src = src; image.hidden = false; } }).catch(function () { if (status.isConnected) status.textContent = 'Preview unavailable. Check storage before publishing.'; });
      publishDialog.addEventListener('cancel', function (e) { if (busy) e.preventDefault(); });
      form.onsubmit = async function (e) {
        e.preventDefault(); if (busy || !options.isAdmin()) return;
        try {
          listing(design, [], name.value);
          if (!choices.some(function (c) { return c.id === collection.value; })) throw Error('Choose a collection.');
          busy = true; submit.disabled = true; name.disabled = collection.disabled = true;
          status.textContent = 'Publishing…';
          await options.publish(collection.value, design, name.value);
          busy = false; close();
        } catch (error) { status.textContent = error.message || 'Could not publish. Try again.'; }
        finally { busy = false; submit.disabled = !choices.length; name.disabled = collection.disabled = false; }
      };
    }
    return {
      open: function () { if (!options.isAdmin()) return; mount(); previous = document.activeElement; if (!dialog.open) dialog.showModal(); send('bc-admin-on'); },
      lock: function () { send('bc-admin-off'); close(); },
    };
  }
  var api = { listing: listing, publish: publish, install: install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BrochStoreLibrary = api;
})(typeof window !== 'undefined' ? window : this);
