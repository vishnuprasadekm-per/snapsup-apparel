/* Snapsup backend for the public preview: content, enquiries, login, photos.
   Storage is Netlify Blobs. The admin password is the ADMIN_PASSWORD environment
   variable, set by the site owner; it is never stored in the code or the browser. */
import { getStore } from '@netlify/blobs';
import { createHmac, createHash, timingSafeEqual, randomBytes } from 'node:crypto';
import seed from './seed.json' with { type: 'json' };

export const config = { path: ['/api/*', '/_blob/*'] };

const PUBLIC = ['uniforms', 'linen', 'sectors', 'reviews', 'content'];
const DOC = /^(uniforms|linen|sectors|reviews)\/[\w-]{1,40}$|^content\/site$/;
const UID = /^[\w-]{8,60}$/;
const STATUS = ['New', 'Contacted', 'Quoted', 'Won', 'Lost'];
const SESSION_MS = 12 * 60 * 60 * 1000;
const MAX_JSON = 24 * 1024;
const MAX_PHOTO = 4 * 1024 * 1024;

const store = () => getStore({ name: 'snapsup', consistency: 'strong' });
const json = (body, status = 200, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: Object.assign({ 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }, extra),
});
const fail = (status, code, message) => json({ error: { code, message } }, status);
const str = (v, max) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').trim().slice(0, max);
const plain = (v) => v && typeof v === 'object' && !Array.isArray(v);
const merge = (a, b) => {
  const out = Object.assign({}, a);
  for (const [k, v] of Object.entries(b)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = plain(v) && plain(out[k]) ? merge(out[k], v) : v;
  }
  return out;
};

/* ---------- password and session ---------- */
const password = () => (process.env.ADMIN_PASSWORD || '').trim();
const ready = () => password().length >= 10;
const key = () => createHash('sha256').update('snapsup-session:' + password()).digest();
const sign = (exp) => createHmac('sha256', key()).update(String(exp)).digest('base64url');
const same = (a, b) => {
  const x = createHash('sha256').update(a).digest();
  const y = createHash('sha256').update(b).digest();
  return timingSafeEqual(x, y);
};
const authed = (req) => {
  if (!ready()) return false;
  const m = /^Bearer (\d{13})\.([\w-]{43})$/.exec(req.headers.get('authorization') || '');
  return !!m && Number(m[1]) > Date.now() && same(m[2], sign(m[1]));
};

/* ---------- small per-address limits (login guesses, enquiry floods) ---------- */
async function limited(s, kind, ip, max, windowMs, bump = true) {
  const k = 'limit/' + kind + '/' + createHash('sha256').update(ip || 'unknown').digest('hex').slice(0, 32);
  const now = Date.now();
  let rec = await s.get(k, { type: 'json' });
  if (!rec || now - rec.t > windowMs) rec = { n: 0, t: now };
  if (rec.n >= max) return true;
  if (bump) { rec.n += 1; await s.setJSON(k, rec); }
  return false;
}
const clearLimit = (s, kind, ip) => s.delete('limit/' + kind + '/' + createHash('sha256').update(ip || 'unknown').digest('hex').slice(0, 32));

/* ---------- content: one document holding every public collection ---------- */
async function content(s) {
  return (await s.get('content', { type: 'json' })) || seed;
}
/* Read, change, write. The last save wins: there is one admin, and the local
   blob store reports no version to compare against. */
async function writeContent(s, change) {
  const next = JSON.parse(JSON.stringify(await content(s)));
  const res = change(next);
  if (res && res.error) return res;
  await s.setJSON('content', next);
  return {};
}

async function body(req, max = MAX_JSON) {
  const text = await req.text();
  if (text.length > max) throw Object.assign(new Error('too large'), { status: 413 });
  const data = JSON.parse(text || '{}');
  if (!plain(data)) throw new Error('not an object');
  return data;
}

function cleanEnquiry(v) {
  const items = (Array.isArray(v.items) ? v.items : []).slice(0, 40).map((x) => ({
    name: str(x && x.name, 120), kind: str(x && x.kind, 30), qty: str(x && x.qty, 12),
  })).filter((x) => x.name);
  return {
    ask: v.ask === 'Samples' ? 'Samples' : 'Quote',
    name: str(v.name, 120), company: str(v.company, 160), phone: str(v.phone, 40), email: str(v.email, 160),
    sector: str(v.sector, 80), need: str(v.need, 80), details: str(v.details, 2000), items,
    status: 'New', notes: '', createdAt: new Date().toISOString(),
  };
}

const SNIFF = [
  ['image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['image/png', (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47],
  ['image/webp', (b) => b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50],
];

export default async (req, context) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');
  const s = store();
  const ip = context.ip;
  try {
    /* Photos uploaded from the admin */
    if (path.startsWith('/_blob/')) {
      const id = path.slice(7);
      if (req.method !== 'GET' || !/^[\w-]{8,40}$/.test(id)) return fail(404, 'not_found', 'Not found');
      const got = await s.getWithMetadata('img/' + id, { type: 'arrayBuffer' });
      if (!got) return fail(404, 'not_found', 'Not found');
      return new Response(got.data, { headers: { 'content-type': got.metadata.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } });
    }

    if (path === '/api/public' && req.method === 'GET') {
      const data = await content(s);
      const out = {};
      PUBLIC.forEach((c) => { out[c] = data[c] || {}; });
      return json(out);
    }

    if (path === '/api/enquiries' && req.method === 'POST') {
      const b = await body(req);
      if (!UID.test(b.uid || '') || !plain(b.e)) return fail(400, 'invalid_argument', 'Bad enquiry');
      if (await limited(s, 'enquiry', ip, 10, 60 * 60 * 1000)) return fail(429, 'resource_exhausted', 'Too many enquiries from this connection. Please use WhatsApp or email.');
      const k = 'enq/' + b.uid;
      const cur = (await s.get(k, { type: 'json' })) || { e: {} };
      let added = 0;
      for (const [eid, v] of Object.entries(b.e).slice(0, 3)) {
        if (!/^[\w-]{4,40}$/.test(eid) || cur.e[eid] || !plain(v)) continue;
        if (Object.keys(cur.e).length >= 30) break;
        const rec = cleanEnquiry(v);
        if (!rec.name || !(rec.phone || rec.email)) continue;
        cur.e[eid] = rec; added += 1;
      }
      if (!added) return fail(400, 'invalid_argument', 'Bad enquiry');
      await s.setJSON(k, cur);
      return json({ ok: true });
    }

    if (path === '/api/login' && req.method === 'POST') {
      if (!ready()) return fail(503, 'failed_precondition', 'The admin password has not been set up yet.');
      if (await limited(s, 'login', ip, 5, 15 * 60 * 1000, false)) return fail(429, 'resource_exhausted', 'Too many wrong passwords. Wait 15 minutes and try again.');
      const b = await body(req, 2048);
      if (!same(str(b.password, 200), password())) {
        await limited(s, 'login', ip, 5, 15 * 60 * 1000);
        return fail(401, 'unauthenticated', 'That password is not right.');
      }
      await clearLimit(s, 'login', ip);
      const exp = Date.now() + SESSION_MS;
      return json({ token: exp + '.' + sign(exp), expires: exp });
    }

    if (path === '/api/session' && req.method === 'GET') return json({ ok: authed(req), ready: ready() });

    /* ---------- everything below needs a signed-in admin ---------- */
    if (!path.startsWith('/api/admin/')) return fail(404, 'not_found', 'Not found');
    if (!authed(req)) return fail(401, 'unauthenticated', 'Please sign in again.');

    if (path === '/api/admin/enquiries' && req.method === 'GET') {
      const { blobs } = await s.list({ prefix: 'enq/' });
      const out = {};
      await Promise.all(blobs.slice(0, 1000).map(async (bl) => {
        const d = await s.get(bl.key, { type: 'json' });
        if (d) out[bl.key.slice(4)] = d;
      }));
      return json(out);
    }

    if (path === '/api/admin/doc' && req.method === 'POST') {
      const b = await body(req);
      const p = str(b.path, 120);
      const op = str(b.op, 10);
      const data = b.data;
      if (op !== 'delete' && !plain(data)) return fail(400, 'invalid_argument', 'Bad data');

      if (p.startsWith('enquiries/')) {
        const uid = p.slice(10);
        if (!UID.test(uid)) return fail(400, 'invalid_argument', 'Bad path');
        const k = 'enq/' + uid;
        if (op === 'delete') { await s.delete(k); return json({ ok: true }); }
        const cur = await s.get(k, { type: 'json' });
        if (op === 'update' && !cur) return fail(400, 'invalid_argument', 'No such enquiry');
        const next = op === 'update' ? merge(cur, data) : data;
        for (const v of Object.values(plain(next.e) ? next.e : {})) {
          if (!plain(v)) return fail(400, 'invalid_argument', 'Bad data');
          if (!STATUS.includes(v.status)) v.status = 'New';
          v.notes = str(v.notes, 2000);
        }
        await s.setJSON(k, { e: plain(next.e) ? next.e : {} });
        return json({ ok: true });
      }

      let id = null;
      let c;
      if (op === 'add') {
        c = p;
        if (!['uniforms', 'linen', 'sectors', 'reviews'].includes(c)) return fail(400, 'invalid_argument', 'Bad path');
        id = 'n' + randomBytes(8).toString('hex');
      } else {
        if (!DOC.test(p)) return fail(400, 'invalid_argument', 'Bad path');
        [c, id] = p.split('/');
      }
      const res = await writeContent(s, (all) => {
        all[c] = all[c] || {};
        if (op === 'delete') { delete all[c][id]; return null; }
        if (op === 'update') {
          if (!all[c][id]) return { error: [400, 'invalid_argument', 'No such item'] };
          all[c][id] = merge(all[c][id], data); return null;
        }
        if (op === 'add' && Object.keys(all[c]).length >= 200) return { error: [400, 'resource_exhausted', 'That list is full.'] };
        all[c][id] = data; return null;
      });
      if (res.error) return fail(...res.error);
      return json({ ok: true, id });
    }

    if (path === '/api/admin/upload' && req.method === 'POST') {
      const buf = new Uint8Array(await req.arrayBuffer());
      if (buf.length > MAX_PHOTO) return fail(413, 'invalid_argument', 'That photo is over 4 MB. Please choose a smaller one.');
      const hit = SNIFF.find(([, test]) => buf.length > 12 && test(buf));
      if (!hit) return fail(400, 'invalid_argument', 'Please choose a JPEG, PNG or WebP image.');
      const id = 'p' + randomBytes(12).toString('hex');
      await s.set('img/' + id, buf.buffer, { metadata: { type: hit[0] } });
      return json({ id, url: '/_blob/' + id });
    }

    return fail(404, 'not_found', 'Not found');
  } catch (err) {
    if (err && err.status === 413) return fail(413, 'invalid_argument', 'That is too large to save.');
    if (err instanceof SyntaxError || (err && err.message === 'not an object')) return fail(400, 'invalid_argument', 'Bad request');
    console.error(err);
    return fail(500, 'internal', 'Something went wrong on the server. Please try again.');
  }
};
