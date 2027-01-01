/* Snapsup Apparel: site script. No dependencies.
   The page works from its own HTML. When the preview database is reachable,
   content edited in the admin view replaces the built-in content live.
   In WordPress the database part is replaced by the theme's PHP templates. */
(() => {
  'use strict';

  /* ---------- Helpers (shared with js/admin.js) ---------- */
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const make = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  /* Database values are untrusted: coerce to bounded plain text before use */
  const str = (v, max = 400) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').trim().slice(0, max);
  const list = (v, max = 40, len = 400) => (Array.isArray(v) ? v : []).map((x) => str(x, len)).filter(Boolean).slice(0, max);
  const pairs = (v, max = 12) => (Array.isArray(v) ? v : [])
    .map((x) => ({ k: str(x && x.k, 60), v: str(x && x.v, 300) }))
    .filter((x) => x.k || x.v).slice(0, max);
  const safeImg = (v, fallback) => {
    const s = str(v, 200);
    return /^assets\/[\w.-]+\.(jpg|jpeg|png|webp)$/.test(s) || /^\/_blob\/[\w-]+$/.test(s) ? s : fallback;
  };
  /* A capability of the preview host or the public preview's server, or null anywhere else (WordPress, local file) */
  const cap = (name) => {
    try {
      if (window.claude && window.claude.use) return Promise.resolve(window.claude.use(name)).catch(() => null);
      /* The public preview's own server, when there is one (js/backend.js) */
      return window.SnapsupBackend ? window.SnapsupBackend.use(name).catch(() => null) : Promise.resolve(null);
    } catch (e) { return Promise.resolve(null); }
  };
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.Snapsup = { $, $$, make, str, list, pairs, safeImg, cap };

  /* Skip a re-render when a snapshot repeats what is already on screen */
  const seen = {};
  const changed = (key, value) => {
    const sig = JSON.stringify(value);
    if (seen[key] === sig) return false;
    seen[key] = sig;
    return true;
  };

  /* ---------- Contact details ---------- */
  const contact = {
    whatsapp: '971589152235',
    phone1: '+971 58 915 2235',
    phone2: '+971 52 531 8312',
    email: 'Snapsupapparel@outlook.com',
    address: 'Al Nahda 1, Dubai, UAE'
  };
  function setContacts(c) {
    const wa = str(c && c.whatsapp, 24).replace(/\D/g, '');
    if (wa.length >= 8) contact.whatsapp = wa;
    ['phone1', 'phone2', 'address'].forEach((k) => { const v = str(c && c[k], 120); if (v) contact[k] = v; });
    const mail = str(c && c.email, 120);
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) contact.email = mail;
    $$('[data-t]').forEach((n) => { if (contact[n.dataset.t]) n.textContent = contact[n.dataset.t]; });
    $$('[data-c="wa"]').forEach((n) => { n.href = 'https://wa.me/' + contact.whatsapp; });
    $$('[data-c="tel2"]').forEach((n) => { n.href = 'tel:' + contact.phone2.replace(/[^\d+]/g, ''); });
    $$('[data-c="mail"]').forEach((n) => { n.href = 'mailto:' + contact.email; });
  }

  /* ---------- Arrow-key navigation shared by both tab lists ---------- */
  function wireKeys(tablist, activate) {
    tablist.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const tabs = $$('[role="tab"]', tablist);
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      activate(next);
      e.preventDefault();
    });
  }

  /* ---------- Sector kit picker ---------- */
  let sectors = [
    { name: 'Hotels and resorts', roomsTitle: 'For the rooms', image: 'assets/bellhop.jpg',
      staff: ['Front office and corporate shirts with trousers', 'Hospitality uniforms for service and housekeeping', 'Chef jackets, 210 GSM, S to 6XL', 'Polo and T-shirts', 'Security shirts with double flap pockets'],
      rooms: ['Bed sheets, duvet covers and pillow covers in satin stripe, sateen or percale', 'Pillows, duvets and protectors', 'Bath, hand and face towels at 550 to 650 GSM, and bath mats', 'Bath robes in microwaffle or terry', 'Pool towels and banquet linen', 'Latex pillows and mattresses'] },
    { name: 'Restaurants and banqueting', roomsTitle: 'For the tables', image: 'assets/waiter.jpg',
      staff: ['Chef jackets with or without piping', 'Restaurant service uniforms', 'Shirts and trousers', 'Polo and T-shirts, 170 GSM cotton', 'Jeans in black, dark indigo or light indigo'],
      rooms: ['Cotton napkins, 50×50 or 55×55 cm', 'Table cloths in cotton or stain resistant polyester', 'Slip cloths made to size', 'Stretch chair covers with reinforced foot pockets'] },
    { name: 'Hospitals and clinics', roomsTitle: 'For the wards', image: 'assets/scrubs.jpg',
      staff: ['Scrub suits, 165 GSM, in 12 colours', 'Lab coats in men\'s and women\'s styles', 'Admin and reception shirts and trousers', 'Security shirts'],
      rooms: ['Cotton cellular thermal blankets', 'Poly cotton flat and top sheets, TC 180 to 300', 'Waterproof pillow and mattress protectors', 'Towels for patient rooms'] },
    { name: 'Corporate offices', roomsTitle: 'If you run staff accommodation', image: 'assets/shirt.jpg',
      staff: ['Oxford shirts, 140 GSM, in white or sky blue', 'Plain weave shirts in four colours, full or half sleeve', 'Formal trousers', 'Polo shirts for events and field teams'],
      rooms: ['Bed sheets, pillows and duvets', 'Bath and hand towels'] },
    { name: 'Schools', roomsTitle: 'For boarding houses and clinics', image: 'assets/school.jpg',
      staff: ['School and institutional uniforms', 'Sports and team kits', 'Polo and T-shirts for PE', 'Uniforms for security and support staff'],
      rooms: ['Bed linen and protectors', 'Towels'] },
    { name: 'Industrial and facilities', roomsTitle: 'If you run staff accommodation', image: 'assets/workwear.jpg',
      staff: ['Coveralls, boiler suits and protective workwear', 'Polo and T-shirts', 'Jeans and work trousers', 'Security uniforms'],
      rooms: ['Poly cotton sheets built for heavy laundry', 'Pillows, protectors and towels'] }
  ];
  let sectorIndex = 0;
  const sectorTabs = $('sector-tabs');

  function fill(ul, items) {
    ul.textContent = '';
    items.forEach((text) => ul.appendChild(make('li', null, text)));
  }
  function showSector(i) {
    const s = sectors[i];
    if (!s) return;
    sectorIndex = i;
    $$('[role="tab"]', sectorTabs).forEach((t, n) => {
      t.setAttribute('aria-selected', n === i ? 'true' : 'false');
      t.tabIndex = n === i ? 0 : -1;
    });
    fill($('kit-staff'), s.staff);
    fill($('kit-rooms'), s.rooms);
    $('kit-rooms-title').textContent = s.roomsTitle || 'For the rooms';
    $$('#kit-photos img').forEach((img, n) => img.classList.toggle('on', n === i));
  }
  function buildSectors() {
    if (!sectorTabs) return;
    sectorTabs.textContent = '';
    const photos = $('kit-photos');
    photos.textContent = '';
    sectors.forEach((s, i) => {
      const b = make('button', null, s.name);
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-controls', 'sector-panel');
      b.addEventListener('click', () => showSector(i));
      sectorTabs.appendChild(b);
      const img = new Image();
      img.src = safeImg(s.image, 'assets/bellhop.jpg');
      img.alt = '';
      img.loading = 'lazy';
      photos.appendChild(img);
    });
    showSector(Math.min(sectorIndex, sectors.length - 1));
  }
  if (sectorTabs) {
    buildSectors();
    wireKeys(sectorTabs, (tab) => showSector($$('[role="tab"]', sectorTabs).indexOf(tab)));
    $('kit-cta').addEventListener('click', () => {
      const s = sectors[sectorIndex];
      if (!s) return;
      s.staff.forEach((name) => addItem(name, 'Uniform', true));
      s.rooms.forEach((name) => addItem(name, 'Linen', true));
      const sel = $('q-sector');
      if (sel && sectorIndex < 6) sel.selectedIndex = sectorIndex;
      if (s.rooms.length) $('q-linen').checked = true;
      saveBasket();
      drawBasket();
      toast('Added the ' + s.name.toLowerCase() + ' kit to your list');
      openDrawer();
    });
  }

  /* ---------- Linen tabs ---------- */
  const linenTabs = document.querySelector('.linen-tabs');
  if (linenTabs) {
    const showLinen = (tab) => {
      const tabs = $$('[role="tab"]', linenTabs);
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        $(t.getAttribute('aria-controls')).hidden = !on;
      });
      const idx = tabs.indexOf(tab);
      $$('#linen-photos img').forEach((img, n) => img.classList.toggle('on', n === idx));
    };
    $$('[role="tab"]', linenTabs).forEach((t) => t.addEventListener('click', () => showLinen(t)));
    wireKeys(linenTabs, showLinen);
  }

  /* ---------- Mobile nav ---------- */
  const toggle = $('nav-toggle');
  const nav = $('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    nav.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- Enquiry list ----------
     Visitors collect items and quantities, then send them as one quote request. */
  const STORE_KEY = 'snapsup-enquiry-list';
  let basket = [];
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    basket = (Array.isArray(saved) ? saved : []).map((x) => ({
      name: str(x && x.name, 160),
      kind: x && x.kind === 'Linen' ? 'Linen' : 'Uniform',
      qty: str(x && x.qty, 7).replace(/\D/g, '')
    })).filter((x) => x.name).slice(0, 40);
  } catch (e) { basket = []; }

  const saveBasket = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(basket)); } catch (e) { /* storage is optional */ } };
  const inBasket = (name) => basket.some((x) => x.name === name);

  function addItem(name, kind, quiet) {
    name = str(name, 160);
    if (!name || inBasket(name)) return false;
    if (basket.length >= 40) { if (!quiet) toast('Your list is full. Send it, then start another.'); return false; }
    basket.push({ name, kind: kind === 'Linen' ? 'Linen' : 'Uniform', qty: '' });
    return true;
  }

  let toastTimer;
  function toast(text) {
    const t = $('toast');
    if (!t) return;
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  const drawer = $('list-drawer');
  function openDrawer() {
    if (drawer && !drawer.open && drawer.showModal) drawer.showModal();
  }

  /* Add buttons on every uniform card and linen row, built in or from the database */
  function decorate() {
    $$('.look, .linen-panel .row').forEach((n) => {
      if (n.querySelector('.add-btn')) return;
      const title = n.querySelector('h3, b');
      if (!title) return;
      const b = make('button', 'add-btn');
      b.type = 'button';
      b.dataset.name = title.textContent.trim();
      b.dataset.kind = n.classList.contains('look') ? 'Uniform' : 'Linen';
      n.appendChild(b);
    });
    syncButtons();
  }
  function syncButtons() {
    $$('.add-btn').forEach((b) => {
      const on = inBasket(b.dataset.name);
      b.textContent = on ? 'Added ✓' : (b.dataset.kind === 'Uniform' ? 'Add to enquiry +' : 'Add +');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.setAttribute('aria-label', (on ? 'Remove ' : 'Add ') + b.dataset.name + (on ? ' from' : ' to') + ' your enquiry list');
      b.parentNode.classList.toggle('in-list', on);
    });
  }

  function drawBasket() {
    const count = $('list-count');
    if (count) {
      count.textContent = basket.length;
      count.classList.remove('bump');
      void count.offsetWidth; /* restart the bump animation */
      if (basket.length) count.classList.add('bump');
    }
    const openBtn = $('list-open');
    if (openBtn) openBtn.classList.toggle('has-items', basket.length > 0);

    const ul = $('list-items');
    if (ul) {
      ul.textContent = '';
      basket.forEach((item, i) => {
        const li = make('li');
        const text = make('div', 'drawer-item-text');
        text.append(make('b', null, item.name), make('span', null, item.kind));
        const qty = make('input');
        qty.type = 'text';
        qty.inputMode = 'numeric';
        qty.maxLength = 7;
        qty.placeholder = 'Qty';
        qty.value = item.qty;
        qty.setAttribute('aria-label', 'Quantity of ' + item.name);
        qty.addEventListener('input', () => {
          qty.value = qty.value.replace(/\D/g, '');
          basket[i].qty = qty.value;
          saveBasket();
          drawTotals();
        });
        const rm = make('button', 'drawer-remove', '×');
        rm.type = 'button';
        rm.setAttribute('aria-label', 'Remove ' + item.name);
        rm.addEventListener('click', () => {
          basket.splice(i, 1);
          saveBasket();
          drawBasket();
        });
        li.append(text, qty, rm);
        ul.appendChild(li);
      });
    }
    $('list-empty').hidden = basket.length > 0;
    $('list-go').disabled = basket.length === 0;
    $('list-clear').hidden = basket.length === 0;
    drawTotals();
    syncButtons();
  }
  /* Totals and the form summary change with every keystroke, so they update without rebuilding the inputs */
  function drawTotals() {
    const pieces = basket.reduce((n, x) => n + (Number(x.qty) || 0), 0);
    $('list-total').textContent = basket.length
      ? basket.length + (basket.length === 1 ? ' item' : ' items') + (pieces ? ' · ' + pieces.toLocaleString('en') + ' pieces' : '')
      : '';
    const box = $('q-items');
    if (box) {
      box.hidden = basket.length === 0;
      const ul = $('q-items-list');
      ul.textContent = '';
      basket.forEach((x) => ul.appendChild(make('li', null, (x.qty ? x.qty + ' × ' : '') + x.name)));
    }
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.add-btn');
    if (!b) return;
    const name = b.dataset.name;
    if (inBasket(name)) {
      basket = basket.filter((x) => x.name !== name);
      toast('Removed ' + name);
    } else if (addItem(name, b.dataset.kind)) {
      toast('Added ' + name + ' to your list');
    }
    saveBasket();
    drawBasket();
  });

  if (drawer) {
    $('list-open').addEventListener('click', openDrawer);
    $('list-close').addEventListener('click', () => drawer.close());
    /* A click on the dimmed backdrop lands on the dialog element itself */
    drawer.addEventListener('click', (e) => { if (e.target === drawer) drawer.close(); });
    $('list-clear').addEventListener('click', () => { basket = []; saveBasket(); drawBasket(); });
    $('list-go').addEventListener('click', () => {
      drawer.close();
      if (basket.some((x) => x.kind === 'Linen')) $('q-linen').checked = true;
      if (basket.some((x) => x.kind === 'Uniform')) $('q-uniforms').checked = true;
      $('quote').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
      setTimeout(() => $('q-name').focus({ preventScroll: true }), calm ? 0 : 600);
    });
    $('q-items-edit').addEventListener('click', openDrawer);
  }

  /* ---------- Quote form ----------
     In WordPress this handler is replaced by a real form plugin submission. */
  /* "Request samples" buttons preselect the samples option in the form */
  $$('[data-ask]').forEach((el) => el.addEventListener('click', () => {
    $('q-ask-samples').checked = el.dataset.ask === 'Samples';
    $('q-ask-quote').checked = !$('q-ask-samples').checked;
  }));

  /* Logo preview: a mock-up drawn in the visitor's browser. The file is read
     locally and never sent anywhere. x and y are the left chest, in % of the frame. */
  (() => {
    const GARMENTS = {
      chef: { name: 'Chef jacket', x: 68, y: 33, tone: 'original' },
      scrubs: { name: 'Scrub suit', x: 67, y: 30, tone: 'white' },
      security: { name: 'Security shirt', x: 64, y: 30, tone: 'white' },
      workwear: { name: 'Coverall', x: 63, y: 40, tone: 'white' },
    };
    const stage = $('logo-stage');
    if (!stage) return;
    const mark = $('logo-mark');
    const ghost = $('logo-ghost');
    const note = $('logo-note');
    let url = '';
    const draw = () => {
      const g = GARMENTS[$('logo-on').value] || GARMENTS.chef;
      const x = $('logo-side').value === 'right' ? 100 - g.x : g.x;
      stage.style.setProperty('--x', x + '%');
      stage.style.setProperty('--y', g.y + '%');
      stage.style.setProperty('--w', $('logo-size').value + '%');
      stage.dataset.tone = $('logo-tone').value;
      stage.dataset.cloth = g.tone === 'original' ? 'light' : 'dark';
    };
    $('logo-on').addEventListener('change', () => {
      const key = $('logo-on').value;
      const g = GARMENTS[key] || GARMENTS.chef;
      $('logo-garment').src = 'assets/' + key + '.jpg';
      $('logo-garment').alt = g.name;
      $('logo-tone').value = g.tone; /* a sensible start: white thread on navy cloth */
      draw();
    });
    ['logo-side', 'logo-tone', 'logo-size'].forEach((id) => $(id).addEventListener('input', draw));
    $('logo-file').addEventListener('change', () => {
      const f = $('logo-file').files && $('logo-file').files[0];
      if (!f) return;
      if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type)) { note.textContent = 'Please choose a PNG, JPEG, WebP or SVG image.'; return; }
      if (f.size > 5 * 1024 * 1024) { note.textContent = 'That file is over 5 MB. Please choose a smaller one.'; return; }
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(f);
      mark.onerror = () => { mark.hidden = true; ghost.hidden = false; note.textContent = 'That file could not be shown. Please try a PNG or JPEG.'; };
      mark.onload = () => { mark.hidden = false; ghost.hidden = true; note.textContent = 'Showing your logo. It stays on your device; nothing is uploaded.'; };
      mark.src = url;
    });
    $('logo-add').addEventListener('click', () => {
      const g = GARMENTS[$('logo-on').value] || GARMENTS.chef;
      const added = addItem('Logo branding on ' + g.name.toLowerCase() + ' (' + $('logo-side').selectedOptions[0].textContent.toLowerCase() + ')', 'Uniform');
      saveBasket();
      drawBasket();
      note.textContent = added
        ? 'Added to your enquiry list. Attach the logo file when you send your enquiry on WhatsApp or email.'
        : 'That is already in your enquiry list.';
    });
    draw();
  })();

  const form = $('quote-form');
  let lastSaved = '';

  async function saveEnquiry(rec) {
    const [db, user] = await Promise.all([cap('db'), cap('user')]);
    if (!db || !user) return false;
    const uid = await user.id();
    if (!uid) return false;
    const ref = db.doc('enquiries/' + uid);
    const id = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const body = { e: { [id]: rec } };
    try {
      await ref.update(body); /* merges into this visitor's earlier enquiries */
    } catch (err) {
      /* Only "no such document" may fall through to a first write: after any
         other failure a whole-document set could wipe earlier enquiries. */
      if (!err || err.code !== 'invalid_argument') throw err;
      await ref.set(body);
    }
    return true;
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = str($('q-name').value, 120);
      const phone = str($('q-phone').value, 40);
      const email = str($('q-email').value, 120);
      const err = $('q-error');
      let problem = '', focus = null;
      if (!name) { problem = 'Please add your name so we know who to reply to.'; focus = $('q-name'); }
      else if (!phone && !email) { problem = 'Please add a phone number or an email so we can reply.'; focus = $('q-phone'); }
      else if (email && !$('q-email').checkValidity()) { problem = 'That email address does not look complete.'; focus = $('q-email'); }
      else if (phone && phone.replace(/\D/g, '').length < 7) { problem = 'That phone number looks too short.'; focus = $('q-phone'); }
      err.textContent = problem;
      err.hidden = !problem;
      if (problem) { focus.focus(); return; }

      const needs = [];
      if ($('q-uniforms').checked) needs.push('Uniforms');
      if ($('q-linen').checked) needs.push(needs.length ? 'linen' : 'Linen');
      const need = needs.length ? needs.join(' and ') : 'Not sure yet';
      const company = str($('q-company').value, 120);
      const sector = str($('q-sector').value, 60);
      const details = str($('q-details').value, 2000);
      const items = basket.map((x) => ({ name: x.name, kind: x.kind, qty: x.qty }));

      const ask = $('q-ask-samples').checked ? 'Samples' : 'Quote';
      const lines = [ask === 'Samples' ? 'Hello Snapsup, I would like samples or swatches before ordering.' : 'Hello Snapsup, I would like a quote.', 'Name: ' + name];
      if (company) lines.push('Company: ' + company);
      if (phone) lines.push('Phone: ' + phone);
      if (email) lines.push('Email: ' + email);
      lines.push('Sector: ' + sector, 'Need: ' + need);
      if (items.length) {
        lines.push('Items:');
        items.forEach((x) => lines.push('- ' + (x.qty ? x.qty + ' × ' : '') + x.name));
      }
      if (details) lines.push('Details: ' + details);

      const text = lines.join('\n');
      $('quote-text').textContent = text;
      $('quote-wa').href = 'https://wa.me/' + contact.whatsapp + '?text=' + encodeURIComponent(text);
      $('quote-mail').href = 'mailto:' + contact.email + '?subject=' + encodeURIComponent(ask === 'Samples' ? 'Sample request' : 'Quote request') + '&body=' + encodeURIComponent(text);
      $('quote-out').hidden = false;
      $('quote-out').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });

      /* Log it for the team where the preview database is reachable. The
         WhatsApp and email buttons work either way, so a failure here is quiet. */
      const note = $('q-saved');
      if (text !== lastSaved) {
        note.hidden = true;
        const rec = { ask, name, company, phone, email, sector, need, details, items, status: 'New', notes: '', createdAt: new Date().toISOString() };
        saveEnquiry(rec).then((ok) => {
          if (!ok) return;
          lastSaved = text;
          note.textContent = 'We have also logged this enquiry with our team.';
          note.hidden = false;
        }, () => { /* the visitor can still send it themselves */ });
      }
    });

    form.addEventListener('input', () => { $('q-error').hidden = true; });

    $('quote-copy').addEventListener('click', function () {
      const btn = this;
      const done = (label) => {
        btn.textContent = label;
        setTimeout(() => { btn.textContent = 'Copy text'; }, 2000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText($('quote-text').textContent).then(() => done('Copied'), () => done('Select the text to copy'));
      } else {
        done('Select the text to copy');
      }
    });
  }

  /* Floating WhatsApp button steps aside where it would cover the form or footer */
  const float = document.querySelector('.wa-float');
  if (float && 'IntersectionObserver' in window) {
    const covered = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) covered.add(en.target); else covered.delete(en.target); });
      float.classList.toggle('is-away', covered.size > 0);
    });
    [$('quote'), document.querySelector('.site-footer')].forEach((n) => { if (n) io.observe(n); });
  }

  /* ---------- Motion layer ----------
     Everything below is decoration: the page reads fully without it. */
  const header = $('site-header');
  const onScroll = () => { if (header) header.classList.toggle('solid', window.scrollY > 40); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Rotating fabric spec in the hero */
  const rotor = $('spec-rotor');
  if (rotor && !calm) {
    let ri = 0;
    setInterval(() => {
      rotor.children[ri].classList.remove('on');
      ri = (ri + 1) % rotor.children.length;
      rotor.children[ri].classList.add('on');
    }, 2800);
  }

  /* Count up the hero figures once, on load */
  if (!calm && document.visibilityState === 'visible') {
    $$('[data-count]').forEach((node) => {
      const target = Number(node.dataset.count);
      let t0 = null;
      const tick = (t) => {
        if (t0 === null) t0 = t;
        const p = Math.min(1, (t - t0) / 1400);
        node.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      setTimeout(() => requestAnimationFrame(tick), 700);
      /* Safety net: a throttled or background tab still ends on the real figure */
      setTimeout(() => { node.textContent = target; }, 2600);
    });
  }

  /* Statement paragraph: words ink in as you scroll past */
  const read = $('big-read');
  let inkSpans = [];
  const ink = () => {
    if (!inkSpans.length) return;
    const r = read.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = (vh * 0.85 - r.top) / (r.height + vh * 0.35);
    const lit = Math.round(Math.max(0, Math.min(1, p)) * inkSpans.length);
    inkSpans.forEach((sp, i) => sp.classList.toggle('lit', i < lit));
  };
  function setStatement(text) {
    if (!read) return;
    if (calm) { read.textContent = text; return; }
    const words = text.trim().split(/\s+/);
    read.textContent = '';
    words.forEach((w, i) => {
      read.appendChild(make('span', null, w));
      if (i < words.length - 1) read.appendChild(document.createTextNode(' '));
    });
    inkSpans = $$('span', read);
    read.classList.add('inking');
    ink();
  }
  if (read) {
    setStatement(read.textContent);
    if (!calm) {
      window.addEventListener('scroll', ink, { passive: true });
      window.addEventListener('resize', ink);
    }
  }

  /* Rails: previous / next buttons and arrow keys */
  const slide = (rail, dir) => {
    const card = rail.firstElementChild;
    const step = card ? card.getBoundingClientRect().width + 24 : 320;
    rail.scrollBy({ left: dir * step, behavior: calm ? 'auto' : 'smooth' });
  };
  $$('.rail-btn').forEach((btn) => btn.addEventListener('click', () => slide($(btn.dataset.rail), Number(btn.dataset.dir))));
  $$('.rail').forEach((rail) => {
    rail.addEventListener('keydown', (e) => {
      if (e.target !== rail) return; /* leave keys alone inside buttons and fields */
      if (e.key === 'ArrowRight') { slide(rail, 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { slide(rail, -1); e.preventDefault(); }
    });
  });

  const year = $('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- Content from the database ---------- */
  /* *word* in a headline line becomes the highlighted word */
  function rich(node, text) {
    node.textContent = '';
    text.split(/\*([^*]+)\*/).forEach((part, i) => {
      if (!part) return;
      node.appendChild(i % 2 ? make('em', null, part) : document.createTextNode(part));
    });
  }

  function applySite(d) {
    const hero = (d && d.hero) || {};
    const eyebrow = str(hero.eyebrow, 120);
    if (eyebrow) $('hero-eyebrow').textContent = eyebrow;
    const lines = list(hero.lines, 3, 60);
    if (lines.length && changed('headline', lines)) {
      const h1 = $('hero-title');
      h1.textContent = '';
      lines.forEach((t) => {
        const line = make('span', 'line');
        const inner = make('span');
        rich(inner, t);
        line.appendChild(inner);
        h1.appendChild(line);
      });
    }
    const lede = str(d.lede, 400);
    if (lede) $('hero-lede').textContent = lede;
    const statement = str(d.statement, 400);
    if (statement && changed('statement', statement)) setStatement(statement);

    const marquee = list(d.marquee, 16, 40);
    if (marquee.length && changed('marquee', marquee)) {
      const track = $('marquee-track');
      track.textContent = '';
      /* The list is laid out twice so the loop has no seam */
      marquee.concat(marquee).forEach((t) => track.append(make('span', null, t), make('i')));
    }

    const facts = pairs(d.facts, 8);
    if (facts.length && changed('facts', facts)) {
      const dl = $('facts');
      dl.textContent = '';
      facts.forEach((f) => { const row = make('div'); row.append(make('dt', null, f.k), make('dd', null, f.v)); dl.append(row); });
    }

    const about = pairs(d.about, 6);
    if (about.length && changed('about', about)) {
      const dl = $('about-list');
      dl.textContent = '';
      about.forEach((f) => { const row = make('div'); row.append(make('dt', null, f.k), make('dd', null, f.v)); dl.append(row); });
    }

    const steps = pairs(d.steps, 6);
    if (steps.length && changed('steps', steps)) {
      const ol = $('steps');
      ol.textContent = '';
      steps.forEach((s) => {
        const li = make('li');
        li.append(make('h3', null, s.k), make('p', null, s.v));
        ol.appendChild(li);
      });
    }
    if (d.contact) setContacts(d.contact);
  }

  const visible = (docs) => docs.filter((x) => x.hidden !== true)
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  const render = {
    uniforms(docs) {
      const rail = $('uniform-rail');
      rail.textContent = '';
      visible(docs).forEach((u) => {
        const name = str(u.name, 80);
        if (!name) return;
        const card = make('article', 'look');
        const fig = make('figure');
        const img = new Image();
        img.src = safeImg(u.image, 'assets/shirt.jpg');
        img.alt = name;
        img.loading = 'lazy';
        img.width = 900;
        img.height = 1125;
        fig.append(img);
        card.append(fig, make('h3', null, name));
        const desc = str(u.desc, 240);
        if (desc) card.appendChild(make('p', null, desc));
        const specs = pairs(u.specs);
        if (specs.length) {
          const ul = make('ul', 'spec');
          specs.forEach((s) => {
            const li = make('li');
            li.append(make('span', null, s.k), document.createTextNode(s.v));
            ul.appendChild(li);
          });
          card.appendChild(ul);
        }
        rail.appendChild(card);
      });
      $('uniforms').hidden = !rail.children.length;
    },
    linen(docs) {
      const rows = visible(docs);
      ['bed', 'bath', 'banquet', 'hospital'].forEach((range) => {
        const box = document.querySelector('#lp-' + range + ' .rows');
        if (!box) return;
        box.textContent = '';
        rows.filter((r) => r.range === range).forEach((r) => {
          const name = str(r.name, 80);
          if (!name) return;
          const row = make('div', 'row');
          const fig = make('figure');
          const img = new Image();
          img.src = safeImg(r.image, 'assets/' + (range === 'bath' ? 'towels' : range === 'banquet' ? 'banquet' : range === 'hospital' ? 'ward' : 'bed') + '.jpg');
          img.alt = name;
          img.loading = 'lazy';
          img.width = 800;
          img.height = 800;
          fig.append(img);
          row.append(fig, make('b', null, name), make('span', null, str(r.fabric, 300)), make('span', null, str(r.sizes, 160)));
          box.appendChild(row);
        });
        if (!box.children.length) box.appendChild(make('p', 'rows-empty', 'Ask us about this range.'));
      });
    },
    sectors(docs) {
      const next = visible(docs).map((s) => ({
        name: str(s.name, 60),
        roomsTitle: str(s.roomsTitle, 60),
        image: s.image,
        staff: list(s.staff, 8, 160),
        rooms: list(s.rooms, 8, 160)
      })).filter((s) => s.name);
      if (!next.length) return;
      sectors = next;
      buildSectors();
    },
    reviews(docs) {
      const rail = $('review-rail');
      rail.textContent = '';
      let samples = 0;
      visible(docs).forEach((r) => {
        const quote = str(r.quote, 500);
        if (!quote) return;
        const fig = make('figure', 'review');
        /* A review counts as a sample unless the team marked it as genuine */
        if (r.sample !== false) { fig.appendChild(make('span', 'sample', 'Sample review')); samples++; }
        fig.appendChild(make('blockquote', null, quote));
        const cap2 = make('figcaption');
        cap2.append(make('b', null, str(r.role, 80)), document.createTextNode(str(r.org, 80)));
        fig.appendChild(cap2);
        rail.appendChild(fig);
      });
      const any = rail.children.length > 0;
      $('reviews').hidden = !any;
      $$('a[href="#reviews"]').forEach((a) => { a.hidden = !any; });
      $('demo-note').hidden = samples === 0;
    }
  };

  let seeded = false;
  cap('db').then((db) => {
    if (!db) return;
    const quiet = () => { /* built-in content stays on screen */ };
    db.doc('content/site').onSnapshot((snap) => {
      if (!snap.exists) return;
      const d = snap.data() || {};
      seeded = d.seeded === true;
      applySite(d);
    }, quiet);
    Object.keys(render).forEach((name) => {
      db.collection(name).onSnapshot((snap) => {
        /* An empty answer only counts once the store has confirmed it and the
           content has been set up; until then the built-in content stays. */
        if (snap.empty && (snap.metadata.fromCache || !seeded)) return;
        const docs = snap.docs.map((d) => Object.assign({ id: d.id }, d.data()));
        if (!changed(name, docs)) return;
        render[name](docs);
        decorate();
      }, quiet);
    });
  });

  /* ---------- First paint ---------- */
  decorate();
  drawBasket();

  /* ---------- Site / admin switch ---------- */
  function route() {
    const admin = location.hash === '#admin';
    $('site').hidden = admin;
    $('admin').hidden = !admin;
    if (admin) {
      if (drawer && drawer.open) drawer.close();
      window.scrollTo(0, 0);
      if (window.SnapsupAdmin) window.SnapsupAdmin.open();
    }
  }
  window.addEventListener('hashchange', route);
  window.addEventListener('DOMContentLoaded', route);
})();
