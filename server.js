'use strict';
/* North Line Property Services — admin + site server.
   Zero dependencies: node:http + node:sqlite + node:crypto.
   Run: node server.js  →  site at :8630, admin at :8630/admin */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, getSetting, setSetting, priceBook } = require('./db');

const ROOT = __dirname;
const PORT = process.env.PORT || 8630;
const SESSION_DAYS = 14;

/* ---------------- helpers ---------------- */
const json = (res, code, data) => {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
};
const readBody = req => new Promise((resolve, reject) => {
  let buf = '';
  req.on('data', c => { buf += c; if (buf.length > 1e6) { reject(new Error('too large')); req.destroy(); } });
  req.on('end', () => { try { resolve(buf ? JSON.parse(buf) : {}); } catch { reject(new Error('bad json')); } });
  req.on('error', reject);
});
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').filter(Boolean).map(c => c.trim().split('=')));
const q = sql => db.prepare(sql);

/* ---------------- auth ---------------- */
const hashPass = pw => {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
};
const checkPass = (pw, stored) => {
  const [salt, h] = (stored || '').split(':');
  if (!salt || !h) return false;
  return crypto.timingSafeEqual(crypto.scryptSync(pw, salt, 64), Buffer.from(h, 'hex'));
};
const secureFlag = req => req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
const newSession = () => {
  const token = crypto.randomBytes(32).toString('hex');
  q("INSERT INTO sessions (token, expires_at) VALUES (?, datetime('now', ?))").run(token, `+${SESSION_DAYS} days`);
  return token;
};
const authed = req => {
  const t = cookies(req).nl_admin;
  if (!t) return false;
  return !!q("SELECT token FROM sessions WHERE token = ? AND expires_at > datetime('now')").get(t);
};
const hasPassword = () => !!getSetting('admin_password_hash');

/* ---------------- rate limit (public lead post + login) ---------------- */
const buckets = new Map();
const rateOk = (key, max = 20) => {
  const now = Date.now(), b = buckets.get(key) || { n: 0, t: now };
  if (now - b.t > 3600e3) { b.n = 0; b.t = now; }
  b.n++; buckets.set(key, b);
  return b.n <= max;
};

/* ---------------- static ---------------- */
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const serveStatic = (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  if (p === '/admin') { res.writeHead(301, { Location: '/admin/' }); return res.end(); }
  if (p === '/admin/') p = '/admin/index.html';
  const file = path.normalize(path.join(ROOT, p));
  const blocked = !file.startsWith(ROOT) || file.startsWith(path.join(ROOT, 'data')) ||
    /(^|\/)(server\.js|db\.js|package(-lock)?\.json|\.|_)/.test(file.slice(ROOT.length));
  const ext = path.extname(file);
  if (blocked || !MIME[ext]) { res.writeHead(404); return res.end('not found'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, {
      'Content-Type': MIME[ext],
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=604800',
    });
    res.end(data);
  });
};

/* ---------------- api ---------------- */
const touch = q("UPDATE leads SET updated_at = datetime('now') WHERE id = ?");

const routes = {
  /* ---- auth ---- */
  'POST /api/login': async (req, res) => {
    if (!rateOk('login:' + req.socket.remoteAddress, 10)) return json(res, 429, { error: 'too many attempts — try later' });
    const { password } = await readBody(req);
    if (!hasPassword()) return json(res, 400, { error: 'setup required' });
    if (!checkPass(password, getSetting('admin_password_hash'))) {
      return json(res, 401, { error: 'wrong password' });
    }
    const token = newSession();
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': `nl_admin=${token}; HttpOnly; SameSite=Lax${secureFlag(req)}; Path=/; Max-Age=${SESSION_DAYS * 86400}`,
    });
    res.end('{"ok":true}');
  },
  'POST /api/setup': async (req, res) => {
    if (hasPassword()) return json(res, 400, { error: 'already set' });
    const { password } = await readBody(req);
    if (!password || password.length < 6) return json(res, 400, { error: 'password too short (min 6)' });
    setSetting('admin_password_hash', hashPass(password));
    const token = newSession();
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Set-Cookie': `nl_admin=${token}; HttpOnly; SameSite=Lax${secureFlag(req)}; Path=/; Max-Age=${SESSION_DAYS * 86400}`,
    });
    res.end('{"ok":true}');
  },
  'POST /api/logout': async (req, res) => {
    q('DELETE FROM sessions WHERE token = ?').run(cookies(req).nl_admin || '');
    res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'nl_admin=; Path=/; Max-Age=0' });
    res.end('{"ok":true}');
  },
  'GET /api/session': async (req, res) => json(res, 200, { authed: authed(req), needsSetup: !hasPassword() }),

  /* ---- public: website quote form ---- */
  'POST /api/leads': async (req, res) => {
    const ip = req.socket.remoteAddress;
    if (!rateOk(ip)) return json(res, 429, { error: 'too many requests' });
    const b = await readBody(req);
    if (!b.name || !b.phone) return json(res, 400, { error: 'name and phone required' });
    const r = q(`INSERT INTO leads (name, phone, email, address, service, preferred_date, message, source)
                 VALUES (?,?,?,?,?,?,?,?)`)
      .run(String(b.name).slice(0, 120), String(b.phone).slice(0, 40), String(b.email || '').slice(0, 120),
           String(b.address || '').slice(0, 200), String(b.service || '').slice(0, 80),
           String(b.date || '').slice(0, 20), String(b.message || '').slice(0, 2000), b.source === 'manual' ? 'manual' : 'web');
    json(res, 201, { ok: true, id: r.lastInsertRowid });
  },

  /* ---- dashboard ---- */
  'GET /api/dashboard': async (req, res) => {
    const c = sql => q(sql).get().n;
    json(res, 200, {
      newLeads: c("SELECT COUNT(*) n FROM leads WHERE status='new'"),
      leadsWeek: c("SELECT COUNT(*) n FROM leads WHERE created_at > datetime('now','-7 days')"),
      activeJobs: c("SELECT COUNT(*) n FROM jobs WHERE status IN ('scheduled','in_progress')"),
      pipeline: q("SELECT COALESCE(SUM(x.s),0) n FROM (SELECT SUM(qty*unit_price) s FROM quote_items i JOIN quotes q2 ON q2.id=i.quote_id WHERE q2.status='sent') x").get().n,
      wonMonth: q("SELECT COALESCE(SUM(x.s),0) n FROM (SELECT SUM(qty*unit_price) s FROM quote_items i JOIN quotes q2 ON q2.id=i.quote_id WHERE q2.status='accepted' AND q2.updated_at > datetime('now','-30 days')) x").get().n,
      customers: c('SELECT COUNT(*) n FROM customers'),
      upcoming: q(`SELECT j.*, c.name customer_name, c.phone FROM jobs j LEFT JOIN customers c ON c.id=j.customer_id
                   WHERE j.status IN ('scheduled','in_progress') ORDER BY j.scheduled_date LIMIT 6`).all(),
      recentLeads: q('SELECT * FROM leads ORDER BY created_at DESC LIMIT 6').all(),
    });
  },

  /* ---- leads ---- */
  'GET /api/leads': async (req, res) => {
    const u = new URL(req.url, 'http://x');
    const status = u.searchParams.get('status');
    json(res, 200, status
      ? q('SELECT * FROM leads WHERE status = ? ORDER BY created_at DESC').all(status)
      : q('SELECT * FROM leads ORDER BY created_at DESC').all());
  },
  'PATCH /api/leads/:id': async (req, res, id) => {
    const b = await readBody(req);
    const cur = q('SELECT * FROM leads WHERE id=?').get(id);
    if (!cur) return json(res, 404, { error: 'not found' });
    q(`UPDATE leads SET status=?, notes=?, name=?, phone=?, email=?, address=?, service=?, updated_at=datetime('now') WHERE id=?`)
      .run(b.status ?? cur.status, b.notes ?? cur.notes, b.name ?? cur.name, b.phone ?? cur.phone,
           b.email ?? cur.email, b.address ?? cur.address, b.service ?? cur.service, id);
    json(res, 200, q('SELECT * FROM leads WHERE id=?').get(id));
  },
  'DELETE /api/leads/:id': async (req, res, id) => { q('DELETE FROM leads WHERE id=?').run(id); json(res, 200, { ok: true }); },
  'POST /api/leads/:id/convert': async (req, res, id) => {
    const lead = q('SELECT * FROM leads WHERE id=?').get(id);
    if (!lead) return json(res, 404, { error: 'not found' });
    let cid = lead.customer_id;
    if (!cid) {
      cid = q('INSERT INTO customers (name, phone, email, address) VALUES (?,?,?,?)')
        .run(lead.name, lead.phone, lead.email, lead.address).lastInsertRowid;
      q('UPDATE leads SET customer_id=? WHERE id=?').run(cid, id);
    }
    const job = q('INSERT INTO jobs (customer_id, title, address, notes) VALUES (?,?,?,?)')
      .run(cid, lead.service || 'New job', lead.address, `From lead #${id}`).lastInsertRowid;
    q("UPDATE leads SET status='scheduled', updated_at=datetime('now') WHERE id=?").run(id);
    json(res, 200, { ok: true, customer_id: cid, job_id: job });
  },

  /* ---- customers ---- */
  'GET /api/customers': async (req, res) => json(res, 200, q(`
    SELECT c.*,
      (SELECT COUNT(*) FROM leads l WHERE l.customer_id=c.id) lead_count,
      (SELECT COUNT(*) FROM jobs j WHERE j.customer_id=c.id) job_count
    FROM customers c ORDER BY c.created_at DESC`).all()),
  'POST /api/customers': async (req, res) => {
    const b = await readBody(req);
    if (!b.name) return json(res, 400, { error: 'name required' });
    const r = q('INSERT INTO customers (name, phone, email, address, notes) VALUES (?,?,?,?,?)')
      .run(b.name, b.phone || '', b.email || '', b.address || '', b.notes || '');
    json(res, 201, q('SELECT * FROM customers WHERE id=?').get(r.lastInsertRowid));
  },
  'GET /api/customers/:id': async (req, res, id) => {
    const c = q('SELECT * FROM customers WHERE id=?').get(id);
    if (!c) return json(res, 404, { error: 'not found' });
    json(res, 200, {
      ...c,
      leads: q('SELECT * FROM leads WHERE customer_id=? ORDER BY created_at DESC').all(id),
      quotes: q(`SELECT q.*, (SELECT COALESCE(SUM(qty*unit_price),0) FROM quote_items WHERE quote_id=q.id) total
                 FROM quotes q WHERE q.customer_id=? ORDER BY q.created_at DESC`).all(id),
      jobs: q('SELECT * FROM jobs WHERE customer_id=? ORDER BY scheduled_date DESC').all(id),
    });
  },
  'PATCH /api/customers/:id': async (req, res, id) => {
    const b = await readBody(req), cur = q('SELECT * FROM customers WHERE id=?').get(id);
    if (!cur) return json(res, 404, { error: 'not found' });
    q('UPDATE customers SET name=?, phone=?, email=?, address=?, notes=? WHERE id=?')
      .run(b.name ?? cur.name, b.phone ?? cur.phone, b.email ?? cur.email, b.address ?? cur.address, b.notes ?? cur.notes, id);
    json(res, 200, q('SELECT * FROM customers WHERE id=?').get(id));
  },
  'DELETE /api/customers/:id': async (req, res, id) => { q('DELETE FROM customers WHERE id=?').run(id); json(res, 200, { ok: true }); },

  /* ---- quotes ---- */
  'GET /api/quotes': async (req, res) => json(res, 200, q(`
    SELECT q.*, c.name customer_name, c.phone customer_phone,
      (SELECT COALESCE(SUM(qty*unit_price),0) FROM quote_items WHERE quote_id=q.id) total,
      (SELECT COUNT(*) FROM quote_items WHERE quote_id=q.id) item_count
    FROM quotes q LEFT JOIN customers c ON c.id=q.customer_id ORDER BY q.created_at DESC`).all()),
  'POST /api/quotes': async (req, res) => {
    const b = await readBody(req);
    let cid = b.customer_id || null;
    if (!cid && b.customer_name) {
      cid = q('INSERT INTO customers (name, phone, email, address) VALUES (?,?,?,?)')
        .run(b.customer_name, b.customer_phone || '', b.customer_email || '', b.customer_address || '').lastInsertRowid;
    }
    const r = q('INSERT INTO quotes (customer_id, lead_id, title, service, notes) VALUES (?,?,?,?,?)')
      .run(cid, b.lead_id || null, b.title || 'Quote', b.service || '', b.notes || '');
    const qid = r.lastInsertRowid;
    for (const it of b.items || []) {
      q('INSERT INTO quote_items (quote_id, label, qty, unit, unit_price) VALUES (?,?,?,?,?)')
        .run(qid, String(it.label).slice(0, 200), +it.qty || 1, it.unit || 'ea', +it.unit_price || 0);
    }
    json(res, 201, getQuote(qid));
  },
  'GET /api/quotes/:id': async (req, res, id) => {
    const quote = getQuote(id);
    quote ? json(res, 200, quote) : json(res, 404, { error: 'not found' });
  },
  'PATCH /api/quotes/:id': async (req, res, id) => {
    const b = await readBody(req), cur = q('SELECT * FROM quotes WHERE id=?').get(id);
    if (!cur) return json(res, 404, { error: 'not found' });
    q(`UPDATE quotes SET title=?, service=?, status=?, notes=?, customer_id=?, updated_at=datetime('now') WHERE id=?`)
      .run(b.title ?? cur.title, b.service ?? cur.service, b.status ?? cur.status, b.notes ?? cur.notes,
           b.customer_id !== undefined ? b.customer_id : cur.customer_id, id);
    const cid = b.customer_id !== undefined ? b.customer_id : cur.customer_id;
    if (cid && (b.customer_name || b.customer_phone || b.customer_email || b.customer_address)) {
      const c = q('SELECT * FROM customers WHERE id=?').get(cid);
      if (c) q('UPDATE customers SET name=?, phone=?, email=?, address=? WHERE id=?')
        .run(b.customer_name ?? c.name, b.customer_phone ?? c.phone, b.customer_email ?? c.email, b.customer_address ?? c.address, cid);
    }
    if (Array.isArray(b.items)) {
      q('DELETE FROM quote_items WHERE quote_id=?').run(id);
      for (const it of b.items) {
        q('INSERT INTO quote_items (quote_id, label, qty, unit, unit_price) VALUES (?,?,?,?,?)')
          .run(id, String(it.label).slice(0, 200), +it.qty || 1, it.unit || 'ea', +it.unit_price || 0);
      }
    }
    json(res, 200, getQuote(id));
  },
  'DELETE /api/quotes/:id': async (req, res, id) => { q('DELETE FROM quotes WHERE id=?').run(id); json(res, 200, { ok: true }); },

  /* ---- jobs ---- */
  'GET /api/jobs': async (req, res) => json(res, 200, q(`
    SELECT j.*, c.name customer_name, c.phone customer_phone,
      (SELECT COALESCE(SUM(i.qty*i.unit_price),0) FROM quote_items i WHERE i.quote_id=j.quote_id) quote_total
    FROM jobs j LEFT JOIN customers c ON c.id=j.customer_id ORDER BY j.scheduled_date IS NULL, j.scheduled_date`).all()),
  'POST /api/jobs': async (req, res) => {
    const b = await readBody(req);
    if (!b.title) return json(res, 400, { error: 'title required' });
    const r = q('INSERT INTO jobs (customer_id, quote_id, title, address, scheduled_date, end_date, notes) VALUES (?,?,?,?,?,?,?)')
      .run(b.customer_id || null, b.quote_id || null, b.title, b.address || '', b.scheduled_date || null, b.end_date || null, b.notes || '');
    json(res, 201, q('SELECT * FROM jobs WHERE id=?').get(r.lastInsertRowid));
  },
  'PATCH /api/jobs/:id': async (req, res, id) => {
    const b = await readBody(req), cur = q('SELECT * FROM jobs WHERE id=?').get(id);
    if (!cur) return json(res, 404, { error: 'not found' });
    q(`UPDATE jobs SET title=?, address=?, scheduled_date=?, end_date=?, status=?, notes=?, customer_id=?, updated_at=datetime('now') WHERE id=?`)
      .run(b.title ?? cur.title, b.address ?? cur.address,
           b.scheduled_date !== undefined ? b.scheduled_date : cur.scheduled_date,
           b.end_date !== undefined ? b.end_date : cur.end_date,
           b.status ?? cur.status, b.notes ?? cur.notes,
           b.customer_id !== undefined ? b.customer_id : cur.customer_id, id);
    json(res, 200, q('SELECT * FROM jobs WHERE id=?').get(id));
  },
  'DELETE /api/jobs/:id': async (req, res, id) => { q('DELETE FROM jobs WHERE id=?').run(id); json(res, 200, { ok: true }); },

  /* ---- settings ---- */
  'GET /api/settings': async (req, res) => json(res, 200, { priceBook: priceBook(), needsSetup: !hasPassword() }),
  'PUT /api/settings': async (req, res) => {
    const b = await readBody(req);
    for (const k of Object.keys(DEFAULT_KEYS)) if (b[k] !== undefined) setSetting(k, b[k]);
    if (b.new_password) {
      if (b.new_password.length < 6) return json(res, 400, { error: 'password too short' });
      setSetting('admin_password_hash', hashPass(b.new_password));
    }
    json(res, 200, { ok: true });
  },
};

const DEFAULT_KEYS = { price_cedar_ft: 1, price_pt_ft: 1, price_vinyl_ft: 1, price_chainlink_ft: 1, price_aluminum_ft: 1, price_gate_each: 1, price_removal_ft: 1, business_name: 1, business_phone: 1 };

const getQuote = id => {
  const quote = q(`SELECT q.*, c.name customer_name, c.phone customer_phone, c.email customer_email, c.address customer_address
                   FROM quotes q LEFT JOIN customers c ON c.id=q.customer_id WHERE q.id=?`).get(id);
  if (!quote) return null;
  quote.items = q('SELECT * FROM quote_items WHERE quote_id=?').all(id);
  quote.total = quote.items.reduce((s, i) => s + i.qty * i.unit_price, 0);
  return quote;
};

/* ---------------- server ---------------- */
const PUBLIC = ['POST /api/leads']; // open endpoints
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const m = u.pathname.match(/^\/api\/(\w+)(?:\/(\d+))?(?:\/(\w+))?$/);
  if (m) {
    const key = `${req.method} /api/${m[1]}${m[2] ? '/:id' : ''}${m[3] ? '/' + m[3] : ''}`;
    const fn = routes[key];
    if (!fn) return json(res, 404, { error: 'not found' });
    const isPublic = PUBLIC.includes(key) || key === 'POST /api/login' || key === 'POST /api/setup' || key === 'GET /api/session';
    if (!isPublic && !authed(req)) return json(res, 401, { error: 'unauthorized' });
    try { return await fn(req, res, m[2] && +m[2], m[3]); }
    catch (e) { return json(res, 400, { error: e.message }); }
  }
  serveStatic(req, res);
});

server.listen(PORT, () => console.log(`North Line — site http://localhost:${PORT}  ·  admin http://localhost:${PORT}/admin`));
