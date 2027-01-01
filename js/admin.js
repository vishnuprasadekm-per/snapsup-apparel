/* Snapsup Apparel: preview backend (the #admin view).
   Enquiry pipeline plus editors for products, sectors, reviews and site text,
   stored in the preview's database. Not part of the WordPress theme: there,
   each collection below becomes a custom post type edited in wp-admin. */
(() => {
  'use strict';
  const { $, $$, make, str, list, pairs, safeImg, cap } = window.Snapsup;
  const root = $('admin');
  let db = null, assets = null, downloads = null, started = false;

  const STATUSES = ['New', 'Contacted', 'Quoted', 'Won', 'Lost'];
  const RANGES = [['bed', 'Bed'], ['bath', 'Bath'], ['banquet', 'Banquet'], ['hospital', 'Hospital']];
  const LIBRARY = [
    ['assets/shirt.jpg', 'Folded white shirt'], ['assets/chef.jpg', 'Chef jacket'], ['assets/scrubs.jpg', 'Scrub suit'],
    ['assets/security.jpg', 'Security officer'], ['assets/workwear.jpg', 'Workwear'], ['assets/polo.jpg', 'Polo shirts'],
    ['assets/denim.jpg', 'Jeans'], ['assets/school.jpg', 'School uniform'], ['assets/bellhop.jpg', 'Bellhop'],
    ['assets/waiter.jpg', 'Waiter'], ['assets/robes.jpg', 'Bath robes'], ['assets/bed.jpg', 'Hotel bed'],
    ['assets/towels.jpg', 'Towels'], ['assets/banquet.jpg', 'Banquet table'], ['assets/ward.jpg', 'Hospital ward'],
    ['assets/hero.jpg', 'Pillows, wide'], ['assets/trousers.jpg', 'Trousers'], ['assets/labcoat.jpg', 'Lab coat'], ['assets/sports.jpg', 'Sports kit'],
    ['assets/pillows.jpg', 'Pillows'], ['assets/pillowcovers.jpg', 'Pillow covers'], ['assets/pillowprotector.jpg', 'Pillow protector'],
    ['assets/duvet.jpg', 'Duvet'], ['assets/mattressprotector.jpg', 'Mattress protector'], ['assets/latex.jpg', 'Latex pillow'],
    ['assets/handtowel.jpg', 'Hand towels'], ['assets/facetowel.jpg', 'Face towels'], ['assets/bathmat.jpg', 'Bath mat'],
    ['assets/pooltowel.jpg', 'Pool towels'], ['assets/terryrobe.jpg', 'Terry robe'], ['assets/napkins.jpg', 'Napkins'],
    ['assets/tablecloth.jpg', 'Polyester table cloth'], ['assets/slipcloth.jpg', 'Slip cloth'], ['assets/chaircover.jpg', 'Chair covers'],
    ['assets/blanket.jpg', 'Cellular blankets'], ['assets/flatsheet.jpg', 'Flat sheets']
  ];

  /* One entry per editable list. Field types: text, area, lines, pairs, select, check, image. */
  const SCHEMA = {
    uniforms: {
      title: 'Uniforms', one: 'uniform', label: (d) => d.name, sub: (d) => d.desc,
      fields: [
        { k: 'name', label: 'Name', type: 'text', required: true, max: 80 },
        { k: 'desc', label: 'Short description', type: 'area', max: 240 },
        { k: 'specs', label: 'Specification lines', type: 'pairs', hint: 'One per line, written as Label: value. Example: Weight: 210 GSM' },
        { k: 'image', label: 'Photo', type: 'image' },
        { k: 'hidden', label: 'Hide from the website', type: 'check' }
      ]
    },
    linen: {
      title: 'Linen', one: 'linen item', label: (d) => d.name,
      sub: (d) => (RANGES.find((r) => r[0] === d.range) || ['', 'No range'])[1] + ' · ' + str(d.sizes, 80),
      fields: [
        { k: 'name', label: 'Name', type: 'text', required: true, max: 80 },
        { k: 'range', label: 'Range', type: 'select', options: RANGES },
        { k: 'fabric', label: 'Fabric and construction', type: 'area', max: 300 },
        { k: 'sizes', label: 'Sizes', type: 'text', max: 160 },
        { k: 'image', label: 'Photo', type: 'image' },
        { k: 'hidden', label: 'Hide from the website', type: 'check' }
      ]
    },
    sectors: {
      title: 'Sectors', one: 'sector', label: (d) => d.name,
      sub: (d) => list(d.staff).length + ' staff lines · ' + list(d.rooms).length + ' linen lines',
      fields: [
        { k: 'name', label: 'Sector name', type: 'text', required: true, max: 60 },
        { k: 'staff', label: 'For the staff', type: 'lines', hint: 'One uniform line per row.' },
        { k: 'roomsTitle', label: 'Linen heading', type: 'text', max: 60, hint: 'Example: For the rooms' },
        { k: 'rooms', label: 'Linen lines', type: 'lines', hint: 'One linen line per row.' },
        { k: 'image', label: 'Photo', type: 'image' },
        { k: 'hidden', label: 'Hide from the website', type: 'check' }
      ]
    },
    reviews: {
      title: 'Reviews', one: 'review', label: (d) => d.role || 'Review', sub: (d) => d.quote,
      fields: [
        { k: 'quote', label: 'Review text', type: 'area', required: true, max: 500 },
        { k: 'role', label: 'Reviewer role or name', type: 'text', max: 80 },
        { k: 'org', label: 'Organisation and city', type: 'text', max: 80 },
        { k: 'sample', label: 'This is a sample review (shows a "Sample review" label)', type: 'check', initial: true,
          hint: 'Untick only for a real client review you have permission to publish.' },
        { k: 'hidden', label: 'Hide from the website', type: 'check' }
      ]
    }
  };
  const SITE_FIELDS = [
    { k: 'hero.eyebrow', label: 'Line above the headline', type: 'text', max: 120 },
    { k: 'hero.lines', label: 'Headline', type: 'lines', hint: 'Up to three short lines. Put *asterisks* around a word to highlight it.' },
    { k: 'lede', label: 'Introduction under the headline', type: 'area', max: 400 },
    { k: 'statement', label: 'Statement paragraph', type: 'area', max: 400 },
    { k: 'marquee', label: 'Scrolling product strip', type: 'lines', hint: 'One product per row.' },
    { k: 'steps', label: 'How we work', type: 'pairs', hint: 'One step per line, written as Title: what happens.' },
    { k: 'about', label: 'About Snapsup', type: 'pairs', hint: 'One per line, written as Heading: text. Example: Our vision: To be the leading provider' },
    { k: 'facts', label: 'Before you order', type: 'pairs', hint: 'One per line, written as Label: answer. Example: Minimum order: 25 pieces per style' },
    { k: 'contact.whatsapp', label: 'WhatsApp number', type: 'text', max: 24, hint: 'Digits with country code, for example 971589152235.' },
    { k: 'contact.phone1', label: 'Main phone, as shown', type: 'text', max: 40 },
    { k: 'contact.phone2', label: 'Second phone, as shown', type: 'text', max: 40 },
    { k: 'contact.email', label: 'Email', type: 'text', max: 120 },
    { k: 'contact.address', label: 'Address', type: 'text', max: 120 }
  ];

  const state = {
    view: 'enquiries', filter: 'All', q: '',
    data: { uniforms: [], linen: [], sectors: [], reviews: [] },
    enquiries: [], site: null, siteConfirmed: false, ready: {}
  };

  /* ---------- Small DOM helpers ---------- */
  function h(tag, props, ...kids) {
    const n = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k in n && k !== 'list') n[k] = v;
      else n.setAttribute(k, v);
    });
    kids.flat().forEach((c) => { if (c != null) n.append(c); });
    return n;
  }
  const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  const setPath = (obj, path, val) => {
    const keys = path.split('.');
    keys.slice(0, -1).forEach((k) => { obj = obj[k] = (obj[k] && typeof obj[k] === 'object') ? obj[k] : {}; });
    obj[keys[keys.length - 1]] = val;
  };
  const when = (iso) => {
    const d = new Date(str(iso, 40));
    return isNaN(d) ? '' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };
  const problem = (e) => (e && e.code === 'quota_exceeded' ? 'The database is full. Delete old items first.'
    : e && e.code === 'invalid_argument' ? 'Not saved. Your access level cannot change this.'
    : 'Not saved. Check your connection and try again.');

  let statusTimer;
  function say(text, bad) {
    const s = $('adm-status');
    if (!s) return;
    s.textContent = text;
    s.classList.toggle('bad', !!bad);
    clearTimeout(statusTimer);
    if (!bad) statusTimer = setTimeout(() => { s.textContent = ''; }, 3000);
  }
  /* Run one write with the button disabled, and report how it went */
  async function run(btn, work, done) {
    if (btn) btn.disabled = true;
    try {
      await work();
      say(done || 'Saved');
      return true;
    } catch (e) {
      say(problem(e), true);
      return false;
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  /* Delete buttons ask twice instead of using a browser confirm box */
  function twoStep(label, sure, action) {
    let armed = false, timer;
    const b = h('button', { type: 'button', class: 'adm-btn adm-danger', text: label });
    b.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        b.textContent = sure;
        timer = setTimeout(() => { armed = false; b.textContent = label; }, 4000);
        return;
      }
      clearTimeout(timer);
      action(b);
    });
    return b;
  }

  /* ---------- Forms ---------- */
  function buildForm(fields, values) {
    const readers = [];
    const node = h('div', { class: 'adm-form' });
    fields.forEach((f) => {
      const id = 'af-' + f.k.replace(/\W/g, '-');
      const cur = getPath(values, f.k);
      const wrap = h('div', { class: 'adm-field' + (f.type === 'check' ? ' adm-check' : '') });
      let input;
      if (f.type === 'check') {
        input = h('input', { type: 'checkbox', id, checked: cur == null ? !!f.initial : cur === true });
        wrap.append(input, h('label', { for: id, text: f.label }));
        readers.push(() => [f.k, input.checked]);
      } else if (f.type === 'select') {
        input = h('select', { id }, f.options.map(([v, t]) => h('option', { value: v, text: t })));
        input.value = f.options.some((o) => o[0] === cur) ? cur : f.options[0][0];
        wrap.append(h('label', { for: id, text: f.label }), input);
        readers.push(() => [f.k, input.value]);
      } else if (f.type === 'image') {
        const current = safeImg(cur, LIBRARY[0][0]);
        const options = LIBRARY.slice();
        if (!options.some((o) => o[0] === current)) options.unshift([current, 'Uploaded photo']);
        input = h('select', { id }, options.map(([v, t]) => h('option', { value: v, text: t })));
        input.value = current;
        const preview = h('img', { class: 'adm-preview', src: current, alt: '' });
        input.addEventListener('change', () => { preview.src = input.value; });
        const row = h('div', { class: 'adm-image' }, preview, h('div', null, input));
        if (assets) {
          const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', id: id + '-file' });
          const note = h('p', { class: 'adm-hint', text: 'Or upload a JPEG, PNG or WebP photo (4:5 portrait works best).' });
          file.addEventListener('change', async () => {
            const picked = file.files && file.files[0];
            if (!picked) return;
            if (!/^image\/(jpeg|png|webp)$/.test(picked.type)) { note.textContent = 'Please choose a JPEG, PNG or WebP image.'; return; }
            if (picked.size > 8 * 1024 * 1024) { note.textContent = 'That photo is over 8 MB. Please choose a smaller one.'; return; }
            note.textContent = 'Uploading…';
            try {
              const up = await assets.upload(picked);
              const path = '/_blob/' + up.id;
              input.prepend(h('option', { value: path, text: 'Uploaded photo' }));
              input.value = path;
              preview.src = up.url || path;
              note.textContent = 'Uploaded. Save to use it.';
            } catch (e) {
              note.textContent = (e && e.message) || 'The upload did not go through.';
            }
          });
          row.lastChild.append(h('label', { class: 'adm-sublabel', for: id + '-file', text: 'Upload a photo' }), file, note);
        }
        wrap.append(h('label', { for: id, text: f.label }), row);
        readers.push(() => [f.k, input.value]);
      } else {
        const area = f.type !== 'text';
        input = h(area ? 'textarea' : 'input', { id, maxLength: f.max || (area ? 2000 : 200) });
        if (area) input.rows = f.type === 'area' ? 3 : 5; else input.type = 'text';
        if (f.type === 'lines') input.value = list(cur).join('\n');
        else if (f.type === 'pairs') input.value = pairs(cur).map((p) => p.k + ': ' + p.v).join('\n');
        else input.value = str(cur, f.max || 2000);
        wrap.append(h('label', { for: id, text: f.label + (f.required ? ' (required)' : '') }), input);
        readers.push(() => {
          const raw = input.value;
          const rows = raw.split('\n').map((s) => s.trim()).filter(Boolean);
          if (f.type === 'lines') return [f.k, rows.slice(0, 40)];
          if (f.type === 'pairs') {
            return [f.k, rows.slice(0, 12).map((r) => {
              const i = r.indexOf(':');
              return i < 0 ? { k: '', v: r } : { k: r.slice(0, i).trim(), v: r.slice(i + 1).trim() };
            })];
          }
          return [f.k, raw.trim()];
        });
      }
      if (f.hint) wrap.append(h('p', { class: 'adm-hint', text: f.hint }));
      node.append(wrap);
    });
    return {
      node,
      read() {
        const out = {};
        readers.forEach((r) => { const [k, v] = r(); setPath(out, k, v); });
        return out;
      },
      missing() {
        const f = fields.find((x) => x.required && !str(getPath(this.read(), x.k)));
        return f ? f.label : '';
      }
    };
  }

  function openDialog(title, body, foot) {
    const dlg = $('adm-dialog');
    dlg.textContent = '';
    dlg.append(
      h('div', { class: 'adm-dialog-head' }, h('h2', { text: title, id: 'adm-dialog-title' }),
        h('button', { type: 'button', class: 'adm-x', 'aria-label': 'Close', text: '×', onclick: () => dlg.close() })),
      h('div', { class: 'adm-dialog-body' }, body),
      h('div', { class: 'adm-dialog-foot' }, foot)
    );
    if (!dlg.open) dlg.showModal();
  }

  /* ---------- Editable lists ---------- */
  function editItem(name, item) {
    const sc = SCHEMA[name];
    const form = buildForm(sc.fields, item || {});
    const save = h('button', { type: 'button', class: 'btn btn-navy', text: item ? 'Save changes' : 'Add ' + sc.one });
    const warn = h('p', { class: 'adm-hint bad', role: 'alert' });
    save.addEventListener('click', async () => {
      const miss = form.missing();
      warn.textContent = miss ? 'Please fill in: ' + miss : '';
      if (miss) return;
      const body = form.read();
      const ok = await run(save, () => {
        if (item) return db.doc(name + '/' + item.id).update(body);
        const top = state.data[name].reduce((m, x) => Math.max(m, Number(x.order) || 0), 0);
        return db.collection(name).add(Object.assign(body, { order: top + 1 }));
      });
      if (ok) $('adm-dialog').close();
    });
    const foot = [warn, save];
    if (item) {
      foot.unshift(twoStep('Delete', 'Click again to delete', async (b) => {
        if (await run(b, () => db.doc(name + '/' + item.id).delete(), 'Deleted')) $('adm-dialog').close();
      }));
    }
    openDialog((item ? 'Edit ' : 'New ') + sc.one, form.node, foot);
  }

  async function move(name, i, dir, btn) {
    const rows = state.data[name];
    const a = rows[i], b = rows[i + dir];
    if (!a || !b) return;
    /* Orders are renumbered from the list as shown, so ties and gaps cannot block a move */
    const order = rows.map((r) => r.id);
    order[i] = b.id;
    order[i + dir] = a.id;
    await run(btn, async () => {
      for (let n = 0; n < order.length; n++) {
        const row = rows.find((r) => r.id === order[n]);
        if (Number(row.order) !== n + 1) await db.doc(name + '/' + row.id).update({ order: n + 1 });
      }
    }, 'Order updated');
  }

  function drawList(name) {
    const box = $('adm-list');
    if (!box || state.view !== name) return;
    const sc = SCHEMA[name];
    const rows = state.data[name];
    box.textContent = '';
    if (!state.ready[name]) { box.append(h('p', { class: 'adm-empty', text: 'Loading…' })); return; }
    if (!rows.length) { box.append(h('p', { class: 'adm-empty', text: 'Nothing here yet. Use the button above to add the first one.' })); return; }
    rows.forEach((d, i) => {
      const li = h('div', { class: 'adm-row' + (d.hidden === true ? ' is-hidden' : '') });
      if (sc.fields.some((f) => f.type === 'image')) li.append(h('img', { class: 'adm-thumb', src: safeImg(d.image, LIBRARY[0][0]), alt: '', loading: 'lazy' }));
      const text = h('div', { class: 'adm-row-text' },
        h('b', { text: str(sc.label(d), 80) || 'Untitled' }),
        h('span', { text: str(sc.sub ? sc.sub(d) : '', 140) }));
      const tags = h('div', { class: 'adm-tags' });
      if (d.hidden === true) tags.append(h('span', { class: 'adm-tag', text: 'Hidden' }));
      if (name === 'reviews' && d.sample !== false) tags.append(h('span', { class: 'adm-tag adm-tag-brass', text: 'Sample' }));
      const up = h('button', { type: 'button', class: 'adm-icon', 'aria-label': 'Move up', text: '↑', disabled: i === 0 });
      const down = h('button', { type: 'button', class: 'adm-icon', 'aria-label': 'Move down', text: '↓', disabled: i === rows.length - 1 });
      up.addEventListener('click', () => move(name, i, -1, up));
      down.addEventListener('click', () => move(name, i, 1, down));
      const vis = h('button', { type: 'button', class: 'adm-btn', text: d.hidden === true ? 'Show' : 'Hide' });
      vis.addEventListener('click', () => run(vis, () => db.doc(name + '/' + d.id).update({ hidden: d.hidden !== true }), d.hidden === true ? 'Now showing on the website' : 'Hidden from the website'));
      li.append(text, tags, h('div', { class: 'adm-actions' }, up, down, vis,
        h('button', { type: 'button', class: 'adm-btn', text: 'Edit', onclick: () => editItem(name, d) })));
      box.append(li);
    });
  }

  /* ---------- Enquiries ---------- */
  const matches = (e) => {
    if (state.filter !== 'All' && e.status !== state.filter) return false;
    const q = state.q.toLowerCase();
    return !q || [e.name, e.company, e.phone, e.email, e.sector, e.details].concat(e.items.map((x) => x.name)).join(' ').toLowerCase().includes(q);
  };
  const waNumber = (phone) => {
    let d = str(phone, 40).replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    else if (d.startsWith('0')) d = '971' + d.slice(1); /* a local UAE number */
    return d.length >= 9 ? d : '';
  };
  const patchEnquiry = (e, fields) => db.doc('enquiries/' + e.uid).update({ e: { [e.eid]: fields } });

  function csv() {
    /* A leading = + - @ would run as a formula when the file opens in a spreadsheet */
    const cell = (v) => {
      let s = String(v == null ? '' : v);
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const head = ['Date', 'Status', 'Name', 'Company', 'Phone', 'Email', 'Sector', 'Need', 'Items', 'Details', 'Notes'];
    const rows = state.enquiries.filter(matches).map((e) => [
      when(e.createdAt), e.status, e.ask, e.name, e.company, e.phone, e.email, e.sector, e.need,
      e.items.map((x) => (x.qty ? x.qty + ' x ' : '') + x.name).join('; '), e.details, e.notes
    ]);
    return [head].concat(rows).map((r) => r.map(cell).join(',')).join('\r\n');
  }

  function openEnquiry(e) {
    const line = (k, v) => (v ? h('div', { class: 'adm-kv' }, h('span', { text: k }), h('b', { text: v })) : null);
    const status = h('select', { id: 'ae-status' }, STATUSES.map((s) => h('option', { value: s, text: s })));
    status.value = e.status;
    const notes = h('textarea', { id: 'ae-notes', rows: 4, maxLength: 2000, value: e.notes });
    const body = h('div', { class: 'adm-form' },
      h('div', { class: 'adm-kvs' },
        line('Received', when(e.createdAt)), line('Name', e.name), line('Company', e.company),
        line('Request', e.ask), line('Phone', e.phone), line('Email', e.email), line('Sector', e.sector), line('Need', e.need)),
      e.items.length ? h('div', { class: 'adm-field' }, h('p', { class: 'adm-label', text: 'Items requested' }),
        h('ul', { class: 'adm-items' }, e.items.map((x) => h('li', null, h('b', { text: x.qty || '-' }), h('span', { text: x.name }), h('i', { text: x.kind }))))) : null,
      e.details ? h('div', { class: 'adm-field' }, h('p', { class: 'adm-label', text: 'Details' }), h('p', { class: 'adm-details', text: e.details })) : null,
      h('div', { class: 'adm-field' }, h('label', { for: 'ae-status', text: 'Status' }), status),
      h('div', { class: 'adm-field' }, h('label', { for: 'ae-notes', text: 'Internal notes (never shown to the customer)' }), notes));

    const reply = 'Hello ' + e.name + ', thank you for your enquiry to Snapsup Apparel.';
    const links = h('div', { class: 'adm-reply' });
    const wa = waNumber(e.phone);
    if (wa) links.append(h('a', { class: 'adm-btn', href: 'https://wa.me/' + wa + '?text=' + encodeURIComponent(reply), rel: 'noopener', text: 'Reply on WhatsApp' }));
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email)) {
      links.append(h('a', { class: 'adm-btn', href: 'mailto:' + e.email + '?subject=' + encodeURIComponent('Your Snapsup Apparel enquiry') + '&body=' + encodeURIComponent(reply), text: 'Reply by email' }));
    }
    if (links.children.length) body.append(links);

    const save = h('button', { type: 'button', class: 'btn btn-navy', text: 'Save' });
    save.addEventListener('click', async () => {
      if (await run(save, () => patchEnquiry(e, { status: status.value, notes: notes.value.trim().slice(0, 2000) }))) $('adm-dialog').close();
    });
    const del = twoStep('Delete', 'Click again to delete', async (b) => {
      const ok = await run(b, async () => {
        const ref = db.doc('enquiries/' + e.uid);
        const snap = await ref.get();
        if (!snap.exists || snap.metadata.fromCache) throw { code: 'unavailable' };
        const all = Object.assign({}, (snap.data() || {}).e);
        delete all[e.eid];
        await (Object.keys(all).length ? ref.set({ e: all }) : ref.delete());
      }, 'Enquiry deleted');
      if (ok) $('adm-dialog').close();
    });
    openDialog('Enquiry from ' + e.name, body, [del, save]);
  }

  function drawEnquiries() {
    const box = $('adm-list');
    if (!box || state.view !== 'enquiries') return;
    const chips = $('adm-chips');
    if (chips) {
      chips.textContent = '';
      ['All'].concat(STATUSES).forEach((s) => {
        const n = s === 'All' ? state.enquiries.length : state.enquiries.filter((e) => e.status === s).length;
        chips.append(h('button', {
          type: 'button', class: 'adm-chip', 'aria-pressed': state.filter === s ? 'true' : 'false', text: s + ' ' + n,
          onclick: () => { state.filter = s; drawEnquiries(); }
        }));
      });
    }
    box.textContent = '';
    if (!state.ready.enquiries) { box.append(h('p', { class: 'adm-empty', text: 'Loading…' })); return; }
    const rows = state.enquiries.filter(matches);
    if (!rows.length) {
      box.append(h('p', { class: 'adm-empty', text: state.enquiries.length
        ? 'No enquiries match this search or status.'
        : 'No enquiries yet. They appear here when someone sends the quote form on the website.' }));
      return;
    }
    rows.forEach((e) => {
      const status = h('select', { 'aria-label': 'Status for ' + e.name, class: 'adm-status-' + e.status.toLowerCase() }, STATUSES.map((s) => h('option', { value: s, text: s })));
      status.value = e.status;
      status.addEventListener('change', () => run(status, () => patchEnquiry(e, { status: status.value }), 'Status updated'));
      const pieces = e.items.reduce((n, x) => n + (Number(x.qty) || 0), 0);
      box.append(h('div', { class: 'adm-row adm-enq' },
        h('div', { class: 'adm-row-text' },
          h('b', { text: e.name + (e.company ? ' · ' + e.company : '') }),
          h('span', { text: [when(e.createdAt), e.ask === 'Samples' ? 'Samples request' : '', e.sector, e.items.length ? e.items.length + (e.items.length === 1 ? ' item' : ' items') + (pieces ? ', ' + pieces.toLocaleString('en') + ' pieces' : '') : e.need].filter(Boolean).join(' · ') })),
        h('div', { class: 'adm-actions' }, status,
          h('button', { type: 'button', class: 'adm-btn', text: 'Open', onclick: () => openEnquiry(e) }))));
    });
  }

  /* ---------- Site text ---------- */
  let siteForm = null;
  function drawSite() {
    const box = $('adm-list');
    if (!box || state.view !== 'site') return;
    if (siteForm) return; /* never rebuild a form someone may be typing in */
    box.textContent = '';
    if (!state.siteConfirmed) { box.append(h('p', { class: 'adm-empty', text: 'Loading…' })); return; }
    siteForm = buildForm(SITE_FIELDS, state.site || {});
    const save = h('button', { type: 'button', class: 'btn btn-navy', text: 'Save site text' });
    save.addEventListener('click', () => run(save, () => {
      const body = Object.assign({}, state.site || {}, siteForm.read(), { seeded: true });
      return db.doc('content/site').set(body);
    }, 'Saved. The website has updated.'));
    box.append(siteForm.node, h('div', { class: 'adm-savebar' }, save));
  }

  /* ---------- Shell ---------- */
  const VIEWS = [['enquiries', 'Enquiries'], ['uniforms', 'Uniforms'], ['linen', 'Linen'], ['sectors', 'Sectors'], ['reviews', 'Reviews'], ['site', 'Site text']];

  function drawNav() {
    const nav = $('adm-nav');
    if (!nav) return;
    nav.textContent = '';
    const fresh = state.enquiries.filter((e) => e.status === 'New').length;
    VIEWS.forEach(([key, label]) => {
      const b = h('button', { type: 'button', 'aria-current': state.view === key ? 'page' : null, text: label, onclick: () => show(key) });
      if (key === 'enquiries' && fresh) b.append(h('span', { class: 'adm-badge', text: String(fresh) }));
      nav.append(b);
    });
  }

  function show(view) {
    state.view = view;
    siteForm = null;
    drawNav();
    const main = $('adm-main');
    main.textContent = '';
    const head = h('div', { class: 'adm-head' });
    main.append(head);
    if (view === 'enquiries') {
      const search = h('input', { type: 'search', id: 'adm-search', placeholder: 'Search name, company, item…', 'aria-label': 'Search enquiries', value: state.q });
      search.addEventListener('input', () => { state.q = search.value.trim(); drawEnquiries(); });
      const tools = h('div', { class: 'adm-tools' }, search);
      const copy = h('button', { type: 'button', class: 'adm-btn', text: 'Copy as CSV' });
      copy.addEventListener('click', () => {
        const ok = () => say('Copied. Paste it into a spreadsheet.');
        const no = () => say('Copying is blocked in this browser.', true);
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(csv()).then(ok, no); else no();
      });
      tools.append(copy);
      if (downloads) {
        const dl = h('button', { type: 'button', class: 'adm-btn', text: 'Download CSV' });
        dl.addEventListener('click', () => {
          downloads.save({ filename: 'snapsup-enquiries.csv', data: '\ufeff' + csv() })
            .then(() => say('Download started'), (e) => { if (!e || e.code !== 'declined') say('The download did not go through.', true); });
        });
        tools.append(dl);
      }
      head.append(h('h1', { text: 'Enquiries' }), tools);
      main.append(h('div', { class: 'adm-chips', id: 'adm-chips', role: 'group', 'aria-label': 'Filter by status' }), h('div', { id: 'adm-list', class: 'adm-list' }));
      drawEnquiries();
    } else if (view === 'site') {
      head.append(h('h1', { text: 'Site text and contact details' }));
      main.append(h('div', { id: 'adm-list', class: 'adm-list' }));
      drawSite();
    } else {
      const sc = SCHEMA[view];
      head.append(h('h1', { text: sc.title }),
        h('button', { type: 'button', class: 'btn btn-navy', text: 'Add ' + sc.one, onclick: () => editItem(view) }));
      main.append(h('div', { id: 'adm-list', class: 'adm-list' }));
      drawList(view);
    }
  }

  function message(title, text) {
    root.textContent = '';
    root.append(h('div', { class: 'adm-gate' }, h('h1', { text: title }), h('p', { text }),
      h('a', { class: 'btn btn-navy', href: '#top', text: 'Back to the website' })));
  }

  /* Password sign-in for the public preview. The password is checked on the
     server; the browser only keeps a session pass until the tab is closed. */
  function login(own) {
    root.textContent = '';
    const input = h('input', { id: 'adm-pass', type: 'password', autocomplete: 'current-password', required: true });
    const err = h('p', { class: 'adm-error', role: 'alert' });
    const btn = h('button', { class: 'btn btn-navy', type: 'submit', text: 'Sign in' });
    const form = h('form', { class: 'adm-login' },
      h('label', { for: 'adm-pass', text: 'Admin password' }), input, err, btn);
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!input.value) { err.textContent = 'Enter the admin password.'; input.focus(); return; }
      btn.disabled = true; err.textContent = '';
      try {
        await own.signIn(input.value);
        open();
      } catch (ex) {
        err.textContent = (ex && ex.message) || 'Sign in did not go through. Please try again.';
        btn.disabled = false; input.select();
      }
    });
    root.append(h('div', { class: 'adm-gate' }, h('h1', { text: 'Team sign in' }),
      h('p', { text: 'This area is for the Snapsup team.' }), form,
      h('a', { class: 'link-btn', href: '#top', text: 'Back to the website' })));
    input.focus();
  }

  function signOutButton() {
    const own = !(window.claude && window.claude.use) && window.SnapsupBackend;
    if (!own) return null;
    const b = h('button', { class: 'adm-btn adm-btn-light', type: 'button', text: 'Sign out' });
    b.addEventListener('click', () => { own.signOut(); location.hash = '#top'; location.reload(); });
    return b;
  }

  function shell() {
    root.textContent = '';
    root.append(
      h('header', { class: 'adm-top' },
        h('div', null, h('strong', { text: 'Snapsup admin' }), h('span', { class: 'adm-note', text: 'Preview backend' })),
        h('p', { class: 'adm-statusline', id: 'adm-status', role: 'status' }),
        h('div', { class: 'adm-top-actions' },
          h('a', { class: 'adm-btn adm-btn-light', href: '#top', text: 'View website' }),
          signOutButton())),
      h('div', { class: 'adm-body' },
        h('nav', { class: 'adm-nav', id: 'adm-nav', 'aria-label': 'Admin sections' }),
        h('main', { class: 'adm-main', id: 'adm-main' })),
      h('dialog', { class: 'adm-dialog', id: 'adm-dialog', 'aria-labelledby': 'adm-dialog-title' }));
    const dlg = $('adm-dialog');
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    show(state.view);
  }

  function subscribe() {
    const fail = () => say('The live connection dropped. Reload to reconnect.', true);
    Object.keys(SCHEMA).forEach((name) => {
      db.collection(name).onSnapshot((snap) => {
        state.data[name] = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()))
          .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
        if (!snap.metadata.fromCache || !snap.empty) state.ready[name] = true;
        drawList(name);
      }, fail);
    });
    db.collection('enquiries').onSnapshot((snap) => {
      const out = [];
      snap.docs.forEach((d) => {
        const all = (d.data() || {}).e;
        if (!all || typeof all !== 'object') return;
        Object.keys(all).forEach((eid) => {
          const x = all[eid] || {};
          out.push({
            uid: d.id, eid,
            name: str(x.name, 120) || 'No name', company: str(x.company, 120), phone: str(x.phone, 40), email: str(x.email, 120),
            sector: str(x.sector, 60), need: str(x.need, 60), details: str(x.details, 2000), notes: str(x.notes, 2000),
            status: STATUSES.includes(x.status) ? x.status : 'New', createdAt: str(x.createdAt, 40),
            items: (Array.isArray(x.items) ? x.items : []).slice(0, 40).map((i) => ({ name: str(i && i.name, 160), kind: str(i && i.kind, 20), qty: str(i && i.qty, 7) })).filter((i) => i.name)
          });
        });
      });
      out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
      state.enquiries = out;
      if (!snap.metadata.fromCache || !snap.empty) state.ready.enquiries = true;
      drawNav();
      drawEnquiries();
    }, fail);
    db.doc('content/site').onSnapshot((snap) => {
      state.site = snap.exists ? snap.data() : null;
      if (!snap.metadata.fromCache) state.siteConfirmed = true;
      drawSite();
    }, fail);
  }

  async function open() {
    if (started) return;
    started = true;
    message('Checking access…', 'One moment.');
    const slow = setTimeout(() => message('Still connecting…', 'The admin needs the preview database, which is taking a while to answer.'), 10000);
    const [d, user, a, dl] = await Promise.all([cap('db'), cap('user'), cap('assets'), cap('downloads')]);
    clearTimeout(slow);
    const editor = user ? await Promise.resolve(user.canEdit()).catch(() => false) : false;
    const own = !(window.claude && window.claude.use) && window.SnapsupBackend; /* public preview: password login */
    if (d && !editor && own) {
      started = false;
      const st = await own.status();
      if (st && st.ready) login(own);
      else message('Admin not set up yet', 'The site owner needs to set the admin password on the host before anyone can sign in.');
      return;
    }
    if (!d || !editor) {
      started = false;
      message('Team access only', d
        ? 'This area is for the Snapsup team. Ask the site owner to add you as an editor.'
        : 'The admin works when this page is opened in Claude by a signed-in editor. On the finished WordPress site, this is replaced by the WordPress dashboard.');
      return;
    }
    db = d; assets = a; downloads = dl;
    shell();
    subscribe();
  }

  window.SnapsupAdmin = { open };
})();
