/* Snapsup Apparel: connects the site and admin to the small server behind the
   public preview (netlify/functions/api.mjs). It offers the same calls as the
   Claude preview database, so main.js and admin.js work unchanged on both.
   Where there is no server (WordPress, a plain file), it stays out of the way. */
(() => {
  'use strict';
  const TOKEN = 'snapsup-admin-token';
  const VISITOR = 'snapsup-visitor';
  const token = () => {
    try {
      const t = sessionStorage.getItem(TOKEN) || '';
      return Number(t.split('.')[0]) > Date.now() ? t : '';
    } catch (e) { return ''; }
  };

  async function api(path, opts = {}) {
    const headers = Object.assign({}, opts.headers);
    const t = token();
    if (t) headers.authorization = 'Bearer ' + t;
    const res = await fetch('api/' + path, Object.assign({}, opts, { headers }));
    const data = await res.json().catch(() => null);
    if (!res.ok || !data) {
      const err = (data && data.error) || {};
      if (res.status === 401 && t && path !== 'login') { try { sessionStorage.removeItem(TOKEN); } catch (e) { /* private mode */ } }
      throw { code: err.code || 'unavailable', message: err.message || 'The server did not answer. Please try again.', status: res.status };
    }
    return data;
  }
  const post = (path, body) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  /* One probe decides whether a server exists here at all */
  let probe = null;
  const status = () => {
    probe = probe || api('session').catch(() => null);
    return probe;
  };

  let pub = null;      /* { uniforms: {id: doc}, ..., content: {site} } */
  let enq = null;      /* { visitorId: {e: {...}} }, admins only */
  const listeners = [];
  let loading = null;
  let timer = null;

  function refresh() {
    loading = loading || (async () => {
      try {
        pub = await api('public');
        if (token()) enq = await api('admin/enquiries');
        listeners.forEach((l) => l.emit());
      } catch (err) {
        listeners.forEach((l) => l.fail && l.fail(err));
        throw err;
      } finally { loading = null; }
    })();
    return loading;
  }
  function watch(emit, fail) {
    listeners.push({ emit, fail });
    if (pub) emit(); else refresh().catch(() => { /* reported through fail */ });
    if (!timer) {
      /* Signed-in admins see new enquiries without reloading */
      timer = setInterval(() => { if (token() && !document.hidden) refresh().catch(() => {}); }, 30000);
    }
  }

  const source = (c) => (c === 'enquiries' ? enq : pub && pub[c]);
  const meta = { fromCache: false };
  const docSnap = (c, id) => {
    const d = (source(c) || {})[id];
    return { exists: !!d, data: () => d, metadata: meta };
  };

  const db = {
    doc(path) {
      const [c, id] = path.split('/');
      const write = async (op, data) => {
        if (c === 'enquiries' && !token()) await post('enquiries', { uid: id, e: (data && data.e) || {} });
        else await post('admin/doc', { path, op, data });
        await refresh().catch(() => {});
      };
      return {
        get: async () => { await refresh(); return docSnap(c, id); },
        set: (data) => write('set', data),
        update: (data) => write('update', data),
        delete: () => write('delete'),
        onSnapshot: (cb, fail) => watch(() => { if (source(c)) cb(docSnap(c, id)); }, fail),
      };
    },
    collection(name) {
      return {
        add: async (data) => { await post('admin/doc', { path: name, op: 'add', data }); await refresh().catch(() => {}); },
        onSnapshot: (cb, fail) => watch(() => {
          const all = source(name);
          if (!all) return;
          const docs = Object.keys(all).map((id) => ({ id, data: () => all[id] }));
          cb({ docs, empty: !docs.length, metadata: meta });
        }, fail),
      };
    },
  };

  const user = {
    id: async () => {
      try {
        let v = localStorage.getItem(VISITOR);
        if (!v) { v = 'v' + crypto.randomUUID().replace(/-/g, ''); localStorage.setItem(VISITOR, v); }
        return v;
      } catch (e) { return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12); }
    },
    canEdit: async () => !!token() && !!(await api('session').catch(() => null) || {}).ok,
  };

  const assets = {
    upload: (file) => api('admin/upload', { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: file }),
  };

  const downloads = {
    save: async ({ filename, data }) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv' }));
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  };

  const spaces = { db, user, assets, downloads };
  window.SnapsupBackend = {
    use: async (name) => ((await status()) ? spaces[name] || null : null),
    /* { ready } when a server is here, ready = the owner has set the admin password */
    status,
    signIn: async (password) => {
      const out = await post('login', { password });
      sessionStorage.setItem(TOKEN, out.token);
      await refresh().catch(() => {}); /* now includes the enquiries */
    },
    signOut: () => { try { sessionStorage.removeItem(TOKEN); } catch (e) { /* private mode */ } enq = null; },
  };
})();
