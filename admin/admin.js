'use strict';
/* North Line admin app — hash-routed SPA, zero deps */
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + (+n || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const fmtDate = d => d ? new Date(d + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const fmtDT = d => d ? new Date(d.replace(' ', 'T')).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—';
const tel = p => 'tel:+' + String(p || '').replace(/\D/g, '');
const sms = p => 'sms:+' + String(p || '').replace(/\D/g, '');
const pill = s => `<span class="pill pill-${esc(s)}">${esc((s || '').replace(/_/g, ' '))}</span>`;
const LEAD_STATUS = ['new', 'contacted', 'quoted', 'scheduled', 'done', 'lost'];
const QUOTE_STATUS = ['draft', 'sent', 'accepted', 'declined'];
const JOB_STATUS = ['scheduled', 'in_progress', 'done', 'cancelled'];
const SERVICES = ['Fence Installation', 'Fence Repairs', 'Cedar & Pressure-Treated Fencing', 'Vinyl Fencing', 'Chain-Link Fencing', 'Aluminum Fencing', 'Gate Installation', 'Custom Fencing', 'Junk Removal', 'Debris Removal', 'Home Repairs', 'Other'];
const MATERIALS = { cedar_ft: 'Cedar', pt_ft: 'Pressure-treated', vinyl_ft: 'Vinyl', chainlink_ft: 'Chain-link', aluminum_ft: 'Aluminum' };

const api = async (path, method = 'GET', body) => {
  const r = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (r.status === 401) { showAuth(false); throw new Error('unauthorized'); }
  if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
  return data;
};

let toastT;
const toast = (msg, err) => {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('err', !!err);
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), 2600);
};

/* ============================== AUTH ============================== */
let authMode = 'login';
const showAuth = needsSetup => {
  authMode = needsSetup ? 'setup' : 'login';
  $('#auth').hidden = false;
  $('#shell').hidden = true;
  $('#auth-title').textContent = needsSetup ? 'Set your password' : 'North Line Admin';
  $('#auth-sub').textContent = needsSetup
    ? 'First run — create the admin password for this business.'
    : 'Sign in to manage leads, quotes and jobs.';
  $('#auth-pw-label').textContent = needsSetup ? 'New password (min 6 chars)' : 'Password';
  $('#auth-pw2-wrap').hidden = !needsSetup;
  $('#auth-btn').textContent = needsSetup ? 'Create & sign in' : 'Sign in';
  $('#auth-pw').focus();
};

$('#auth-form').addEventListener('submit', async e => {
  e.preventDefault();
  const pw = $('#auth-pw').value, pw2 = $('#auth-pw2').value, err = $('#auth-err');
  err.textContent = '';
  if (authMode === 'setup') {
    if (pw.length < 6) return err.textContent = 'Password must be at least 6 characters.';
    if (pw !== pw2) return err.textContent = 'Passwords do not match.';
  }
  try {
    await api(authMode === 'setup' ? '/api/setup' : '/api/login', 'POST', { password: pw });
    enter();
  } catch (ex) { err.textContent = ex.message === 'wrong password' ? 'Wrong password — try again.' : ex.message; }
});

const enter = () => {
  $('#auth').hidden = true;
  $('#shell').hidden = false;
  location.hash = location.hash || '#/';
  route();
};

$('#logout').addEventListener('click', async () => { await api('/api/logout', 'POST'); showAuth(false); });
$('#menu-btn').addEventListener('click', () => $('#side').classList.toggle('open'));
document.addEventListener('click', e => {
  if (innerWidth <= 900 && !e.target.closest('.side') && !e.target.closest('#menu-btn')) $('#side').classList.remove('open');
});

/* ============================== DRAWER ============================== */
const openDrawer = (title, html) => {
  $('#drawer-title').textContent = title;
  $('#drawer-body').innerHTML = html;
  $('#veil').classList.add('open');
  $('#drawer').classList.add('open');
};
const closeDrawer = () => { $('#veil').classList.remove('open'); $('#drawer').classList.remove('open'); };
$('#veil').addEventListener('click', closeDrawer);
$('#drawer-x').addEventListener('click', closeDrawer);
addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

/* ============================== ROUTER ============================== */
const TITLES = { dash: 'Dashboard', leads: 'Leads', quotes: 'Quotes', jobs: 'Jobs', customers: 'Customers', settings: 'Price book' };

const route = async () => {
  const h = location.hash.slice(2) || '';
  const [page, arg] = h.split('/');
  const view = $('#view');
  closeDrawer();
  try {
    if (!page || page === '') { setNav('dash'); await viewDashboard(view); }
    else if (page === 'leads') { setNav('leads'); await viewLeads(view); }
    else if (page === 'quotes' && arg === 'new') { setNav('quotes'); await viewQuoteEditor(view, null); }
    else if (page === 'quotes' && arg) { setNav('quotes'); await viewQuoteEditor(view, +arg); }
    else if (page === 'quotes') { setNav('quotes'); await viewQuotes(view); }
    else if (page === 'jobs') { setNav('jobs'); await viewJobs(view); }
    else if (page === 'customers' && arg) { setNav('customers'); await viewCustomer(view, +arg); }
    else if (page === 'customers') { setNav('customers'); await viewCustomers(view); }
    else if (page === 'settings') { setNav('settings'); await viewSettings(view); }
    else { location.hash = '#/'; }
  } catch (e) { if (e.message !== 'unauthorized') view.innerHTML = `<div class="empty">Something failed: ${esc(e.message)}</div>`; }
};
const setNav = k => {
  $$('#side-nav a').forEach(a => a.classList.toggle('on', a.dataset.nav === k));
  $('#page-title').textContent = TITLES[k] || 'Dashboard';
  $('#topbar-actions').innerHTML = '';
  $('#side').classList.remove('open');
};
const actions = html => { $('#topbar-actions').innerHTML = html; };
addEventListener('hashchange', route);

/* ============================== DASHBOARD ============================== */
const viewDashboard = async view => {
  const d = await api('/api/dashboard');
  const lc = $('#lead-count');
  lc.hidden = !d.newLeads;
  lc.textContent = d.newLeads;
  actions(`<a class="abtn abtn-amber" href="#/quotes/new"><svg><use href="#i-plus"/></svg>New quote</a>`);
  view.innerHTML = `
    <div class="cards">
      <div class="card"><div class="k">New leads</div><div class="v amber">${d.newLeads}</div></div>
      <div class="card"><div class="k">Leads · 7 days</div><div class="v">${d.leadsWeek}</div></div>
      <div class="card"><div class="k">Active jobs</div><div class="v">${d.activeJobs}</div></div>
      <div class="card"><div class="k">Pipeline (sent)</div><div class="v">${money(d.pipeline)}</div></div>
      <div class="card"><div class="k">Won · 30 days</div><div class="v">${money(d.wonMonth)}</div></div>
      <div class="card"><div class="k">Customers</div><div class="v">${d.customers}</div></div>
    </div>
    <div class="two-col">
      <div class="panel">
        <div class="panel-h">Upcoming jobs <a class="abtn abtn-ghost abtn-sm" href="#/jobs">All jobs</a></div>
        ${d.upcoming.length ? `<table class="tbl"><tbody>${d.upcoming.map(j => `
          <tr data-go="#/jobs"><td><div class="t-name">${esc(j.title)}</div><div class="t-sub">${esc(j.customer_name || '')}</div></td>
          <td>${fmtDate(j.scheduled_date)}</td><td class="t-right">${pill(j.status)}</td></tr>`).join('')}</tbody></table>`
        : `<div class="empty">No jobs scheduled yet.</div>`}
      </div>
      <div class="panel">
        <div class="panel-h">Recent leads <a class="abtn abtn-ghost abtn-sm" href="#/leads">All leads</a></div>
        ${d.recentLeads.length ? `<table class="tbl"><tbody>${d.recentLeads.map(l => `
          <tr data-go="#/leads" data-lead="${l.id}"><td><div class="t-name">${esc(l.name)}</div><div class="t-sub">${esc(l.service || '')}</div></td>
          <td>${fmtDT(l.created_at)}</td><td class="t-right">${pill(l.status)}</td></tr>`).join('')}</tbody></table>`
        : `<div class="empty">No leads yet — they'll land here from the website form.</div>`}
      </div>
    </div>`;
  view.addEventListener('click', async e => {
    const tr = e.target.closest('[data-lead]');
    if (tr) { await openLead(+tr.dataset.lead); }
  }, { once: true });
};

/* ============================== LEADS ============================== */
let leadFilter = '';
const viewLeads = async view => {
  const leads = await api('/api/leads');
  const counts = leads.reduce((m, l) => (m[l.status] = (m[l.status] || 0) + 1, m), {});
  const shown = leadFilter ? leads.filter(l => l.status === leadFilter) : leads;
  actions(`<button class="abtn abtn-solid" id="new-lead"><svg><use href="#i-plus"/></svg>New lead</button>`);
  view.innerHTML = `
    <div class="chips">
      <button class="chip ${!leadFilter ? 'on' : ''}" data-f="">All<span class="n">${leads.length}</span></button>
      ${LEAD_STATUS.map(s => `<button class="chip ${leadFilter === s ? 'on' : ''}" data-f="${s}">${s}<span class="n">${counts[s] || 0}</span></button>`).join('')}
    </div>
    <div class="panel">
      ${shown.length ? `<table class="tbl"><thead><tr><th>Name</th><th>Service</th><th>Phone</th><th>Received</th><th></th></tr></thead><tbody>
        ${shown.map(l => `<tr data-id="${l.id}">
          <td><div class="t-name">${esc(l.name)}</div><div class="t-sub">${esc(l.address || '')}</div></td>
          <td>${esc(l.service || '—')}</td>
          <td>${esc(l.phone || '—')}</td>
          <td>${fmtDT(l.created_at)}</td>
          <td class="t-right">${pill(l.status)}</td></tr>`).join('')}
      </tbody></table>` : `<div class="empty">No leads ${leadFilter ? `with status “${leadFilter}”` : 'yet'}.</div>`}
    </div>`;
  $$('.chip[data-f]', view).forEach(c => c.addEventListener('click', () => { leadFilter = c.dataset.f; viewLeads(view); }));
  $$('tr[data-id]', view).forEach(tr => tr.addEventListener('click', () => openLead(+tr.dataset.id)));
  $('#new-lead').addEventListener('click', () => newLeadForm());
};

const newLeadForm = () => {
  openDrawer('New lead', `
    <div class="f-grid f">
      <div><label>Name *</label><input id="nl-name" required></div>
      <div><label>Phone *</label><input id="nl-phone" type="tel"></div>
      <div><label>Email</label><input id="nl-email" type="email"></div>
      <div><label>Address</label><input id="nl-addr"></div>
      <div><label>Service</label><select id="nl-svc">${SERVICES.map(s => `<option>${s}</option>`).join('')}</select></div>
      <div><label>Preferred date</label><input id="nl-date" type="date"></div>
      <div class="f-full"><label>Message</label><textarea class="notes-ta" id="nl-msg"></textarea></div>
      <div class="f-full"><button class="abtn abtn-amber" id="nl-save" style="width:100%;justify-content:center">Add lead</button></div>
    </div>`);
  $('#nl-save').addEventListener('click', async () => {
    const name = $('#nl-name').value.trim(), phone = $('#nl-phone').value.trim();
    if (!name || !phone) return toast('Name and phone required', true);
    await api('/api/leads', 'POST', {
      name, phone, email: $('#nl-email').value, address: $('#nl-addr').value,
      service: $('#nl-svc').value, date: $('#nl-date').value, message: $('#nl-msg').value, source: 'manual',
    });
    toast('Lead added'); closeDrawer(); route();
  });
};

const openLead = async id => {
  const l = (await api('/api/leads')).find(x => x.id === id);
  if (!l) return toast('Lead not found', true);
  openDrawer(l.name, `
    <div class="d-sec">
      <div class="status-row">${LEAD_STATUS.map(s => `<button class="chip ${l.status === s ? 'on' : ''}" data-st="${s}">${s}</button>`).join('')}</div>
    </div>
    <div class="d-sec">
      <h3>Contact</h3>
      <dl class="kv">
        <dt>Phone</dt><dd>${esc(l.phone || '—')}</dd>
        <dt>Email</dt><dd>${esc(l.email || '—')}</dd>
        <dt>Address</dt><dd>${esc(l.address || '—')}</dd>
        <dt>Service</dt><dd>${esc(l.service || '—')}</dd>
        <dt>Pref. date</dt><dd>${fmtDate(l.preferred_date)}</dd>
        <dt>Received</dt><dd>${fmtDT(l.created_at)} · ${esc(l.source)}</dd>
      </dl>
    </div>
    ${l.message ? `<div class="d-sec"><h3>Message</h3><p style="font-size:.95rem">${esc(l.message)}</p></div>` : ''}
    <div class="d-sec">
      <div class="contact-row">
        ${l.phone ? `<a class="abtn abtn-solid" href="${tel(l.phone)}"><svg><use href="#i-phone"/></svg>Call</a>
        <a class="abtn abtn-ghost" href="${sms(l.phone)}"><svg><use href="#i-msg"/></svg>Text</a>` : ''}
        ${l.email ? `<a class="abtn abtn-ghost" href="mailto:${esc(l.email)}"><svg><use href="#i-mail"/></svg>Email</a>` : ''}
      </div>
    </div>
    <div class="d-sec">
      <h3>Notes</h3>
      <textarea class="notes-ta" id="ld-notes" placeholder="Job details, gate codes, dogs…">${esc(l.notes || '')}</textarea>
    </div>
    <div class="d-sec" style="display:flex;gap:.5rem;flex-wrap:wrap">
      <button class="abtn abtn-amber" id="ld-quote"><svg><use href="#i-doc"/></svg>Create quote</button>
      <button class="abtn abtn-solid" id="ld-job"><svg><use href="#i-cal"/></svg>Book as job</button>
      <button class="abtn abtn-danger" id="ld-del">Delete</button>
    </div>`);
  $$('#drawer-body [data-st]').forEach(b => b.addEventListener('click', async () => {
    await api(`/api/leads/${id}`, 'PATCH', { status: b.dataset.st }); route(); toast('Status updated');
  }));
  $('#ld-notes').addEventListener('change', async e => { await api(`/api/leads/${id}`, 'PATCH', { notes: e.target.value }); toast('Notes saved'); });
  $('#ld-quote').addEventListener('click', () => {
    sessionStorage.setItem('nl_prefill', JSON.stringify(l));
    closeDrawer(); location.hash = '#/quotes/new';
  });
  $('#ld-job').addEventListener('click', async () => {
    await api(`/api/leads/${id}/convert`, 'POST'); toast('Job created'); closeDrawer(); location.hash = '#/jobs';
  });
  $('#ld-del').addEventListener('click', async () => {
    if (!confirm(`Delete lead from ${l.name}?`)) return;
    await api(`/api/leads/${id}`, 'DELETE'); toast('Lead deleted'); closeDrawer(); route();
  });
};

/* ============================== QUOTES ============================== */
const viewQuotes = async view => {
  const quotes = await api('/api/quotes');
  actions(`<a class="abtn abtn-amber" href="#/quotes/new"><svg><use href="#i-plus"/></svg>New quote</a>`);
  view.innerHTML = `
    <div class="panel">
      ${quotes.length ? `<table class="tbl"><thead><tr><th>Customer</th><th>Quote</th><th>Items</th><th>Total</th><th>Updated</th><th></th></tr></thead><tbody>
        ${quotes.map(qt => `<tr data-id="${qt.id}">
          <td><div class="t-name">${esc(qt.customer_name || '—')}</div><div class="t-sub">${esc(qt.customer_phone || '')}</div></td>
          <td><div class="t-name">#${qt.id} · ${esc(qt.title)}</div><div class="t-sub">${esc(qt.service || '')}</div></td>
          <td>${qt.item_count}</td>
          <td><b>${money(qt.total)}</b></td>
          <td>${fmtDT(qt.updated_at)}</td>
          <td class="t-right">${pill(qt.status)}</td></tr>`).join('')}
      </tbody></table>` : `<div class="empty">No quotes yet. Build one — takes about a minute.</div>`}
    </div>`;
  $$('tr[data-id]', view).forEach(tr => tr.addEventListener('click', () => location.hash = `#/quotes/${tr.dataset.id}`));
};

const viewQuoteEditor = async (view, id) => {
  const [customers, settings, pref] = await Promise.all([
    api('/api/customers'), api('/api/settings'),
    Promise.resolve(JSON.parse(sessionStorage.getItem('nl_prefill') || 'null')),
  ]);
  sessionStorage.removeItem('nl_prefill');
  const quote = id ? await api(`/api/quotes/${id}`) : {
    title: pref ? (pref.service || 'New quote') : 'New quote', service: pref?.service || '', status: 'draft',
    notes: pref?.message || '', items: [],
    customer_id: pref?.customer_id || null,
    customer_name: pref?.name || '', customer_phone: pref?.phone || '', customer_email: pref?.email || '', customer_address: pref?.address || '',
    lead_id: pref?.id || null,
  };
  let items = (quote.items || []).map(i => ({ label: i.label, qty: i.qty, unit: i.unit, unit_price: i.unit_price }));
  const pb = settings.priceBook;
  $('#page-title').textContent = id ? `Quote #${id}` : 'New quote';
  actions(`<a class="abtn abtn-ghost" href="#/quotes">← All quotes</a>`);

  const itemRow = (it, i) => `<tr>
    <td style="width:44%"><input data-f="label" data-i="${i}" value="${esc(it.label)}" placeholder="Description"></td>
    <td style="width:12%"><input data-f="qty" data-i="${i}" type="number" step="any" value="${it.qty}"></td>
    <td style="width:14%"><select data-f="unit" data-i="${i}">${['ea', 'ft', 'hr', 'day', 'load'].map(u => `<option ${u === it.unit ? 'selected' : ''}>${u}</option>`).join('')}</select></td>
    <td style="width:16%"><input data-f="unit_price" data-i="${i}" type="number" step="any" value="${it.unit_price}"></td>
    <td class="amt">${money(it.qty * it.unit_price)}</td>
    <td><button class="del" data-del="${i}" title="Remove">×</button></td></tr>`;

  view.innerHTML = `
    <div class="calc">
      <h3>Fence calculator</h3>
      <div class="calc-row f">
        <div><label>Linear ft</label><input id="c-ft" type="number" min="0" placeholder="120"></div>
        <div><label>Material</label><select id="c-mat">${Object.entries(MATERIALS).map(([k, v]) => `<option value="${k}">${v} — ${money(pb[k])}/ft</option>`).join('')}</select></div>
        <div><label>Gates</label><input id="c-gates" type="number" min="0" value="0"></div>
        <div><label>Tear-out ft</label><input id="c-rem" type="number" min="0" value="0"></div>
        <div><button class="abtn abtn-amber" id="c-apply">Apply →</button></div>
      </div>
      <div class="calc-out" id="c-out"><span>Materials estimate appears here</span></div>
    </div>
    <div class="panel" style="padding:1.4rem">
      <div class="f-grid f">
        <div><label>Customer</label>
          <select id="q-cust"><option value="">— new customer —</option>
            ${customers.map(c => `<option value="${c.id}" ${c.id === quote.customer_id ? 'selected' : ''}>${esc(c.name)} · ${esc(c.phone || '')}</option>`).join('')}
          </select></div>
        <div><label>Quote title</label><input id="q-title" value="${esc(quote.title)}"></div>
        <div><label>Name</label><input id="q-name" value="${esc(quote.customer_name || '')}"></div>
        <div><label>Phone</label><input id="q-phone" value="${esc(quote.customer_phone || '')}"></div>
        <div><label>Email</label><input id="q-email" value="${esc(quote.customer_email || '')}"></div>
        <div><label>Job address</label><input id="q-addr" value="${esc(quote.customer_address || '')}"></div>
        <div><label>Service</label><select id="q-svc">${SERVICES.map(s => `<option ${s === quote.service ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        <div><label>Status</label><select id="q-status">${QUOTE_STATUS.map(s => `<option ${s === quote.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      </div>
      <div style="margin-top:1.4rem">
        <table class="items-tbl"><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Price</th><th></th><th></th></tr></thead>
        <tbody id="items-body">${items.map(itemRow).join('')}</tbody></table>
        <button class="abtn abtn-ghost abtn-sm" id="add-item" style="margin-top:.6rem"><svg><use href="#i-plus"/></svg>Add line</button>
        <div class="quote-total"><span>Total</span><b id="q-total">${money(items.reduce((s, i) => s + i.qty * i.unit_price, 0))}</b></div>
      </div>
      <div class="f" style="margin-bottom:1rem"><label>Notes for customer</label><textarea class="notes-ta" id="q-notes" placeholder="Timeline, warranty, what's included…">${esc(quote.notes || '')}</textarea></div>
      <div style="display:flex;gap:.6rem;flex-wrap:wrap">
        <button class="abtn abtn-amber" id="q-save"><svg><use href="#i-doc"/></svg>Save quote</button>
        <button class="abtn abtn-solid" id="q-text" ${id ? '' : 'disabled'}><svg><use href="#i-msg"/></svg>Text quote</button>
        <button class="abtn abtn-ghost" id="q-mail" ${id ? '' : 'disabled'}><svg><use href="#i-mail"/></svg>Email quote</button>
        ${id ? '<button class="abtn abtn-danger" id="q-del">Delete</button>' : ''}
      </div>
    </div>`;

  const retotal = () => { $('#q-total').textContent = money(items.reduce((s, i) => s + (i.qty || 0) * (i.unit_price || 0), 0)); };
  const bindItems = () => {
    $$('#items-body input, #items-body select').forEach(el => el.addEventListener('input', () => {
      const it = items[+el.dataset.i];
      it[el.dataset.f] = el.dataset.f === 'label' || el.dataset.f === 'unit' ? el.value : +el.value;
      retotal();
    }));
    $$('#items-body [data-del]').forEach(b => b.addEventListener('click', () => {
      items.splice(+b.dataset.del, 1);
      $('#items-body').innerHTML = items.map(itemRow).join(''); bindItems(); retotal();
    }));
  };
  bindItems();
  $('#add-item').addEventListener('click', () => {
    items.push({ label: '', qty: 1, unit: 'ea', unit_price: 0 });
    $('#items-body').innerHTML = items.map(itemRow).join(''); bindItems();
  });
  $('#q-cust').addEventListener('change', e => {
    const c = customers.find(x => x.id === +e.target.value);
    if (c) { $('#q-name').value = c.name; $('#q-phone').value = c.phone || ''; $('#q-email').value = c.email || ''; $('#q-addr').value = c.address || ''; }
  });
  const calcPreview = () => {
    const ft = +$('#c-ft').value || 0, rate = pb[$('#c-mat').value], g = +$('#c-gates').value || 0, rem = +$('#c-rem').value || 0;
    const total = ft * rate + g * pb.gate_each + rem * pb.removal_ft;
    $('#c-out').innerHTML = total
      ? `<span>${ft}ft × ${money(rate)}${g ? ` + ${g} gate(s) × ${money(pb.gate_each)}` : ''}${rem ? ` + ${rem}ft removal × ${money(pb.removal_ft)}` : ''}</span><b>${money(total)}</b>`
      : `<span>Materials estimate appears here</span>`;
    return total;
  };
  ['c-ft', 'c-mat', 'c-gates', 'c-rem'].forEach(i => $('#' + i).addEventListener('input', calcPreview));
  $('#c-apply').addEventListener('click', e => {
    e.preventDefault();
    const ft = +$('#c-ft').value || 0, mKey = $('#c-mat').value, g = +$('#c-gates').value || 0, rem = +$('#c-rem').value || 0;
    if (!ft && !g && !rem) return toast('Enter footage, gates or removal first', true);
    if (ft) items.push({ label: `${MATERIALS[mKey]} fence — ${ft} linear ft installed`, qty: ft, unit: 'ft', unit_price: pb[mKey] });
    if (g) items.push({ label: `Gate installation`, qty: g, unit: 'ea', unit_price: pb.gate_each });
    if (rem) items.push({ label: `Old fence tear-out & haul`, qty: rem, unit: 'ft', unit_price: pb.removal_ft });
    $('#items-body').innerHTML = items.map(itemRow).join(''); bindItems(); retotal();
    toast('Calculator items added');
  });
  const payload = () => ({
    title: $('#q-title').value || 'Quote', service: $('#q-svc').value, status: $('#q-status').value,
    notes: $('#q-notes').value, lead_id: quote.lead_id || null,
    customer_id: $('#q-cust').value ? +$('#q-cust').value : null,
    customer_name: $('#q-name').value, customer_phone: $('#q-phone').value,
    customer_email: $('#q-email').value, customer_address: $('#q-addr').value,
    items: items.filter(i => i.label),
  });
  $('#q-save').addEventListener('click', async () => {
    const saved = id ? await api(`/api/quotes/${id}`, 'PATCH', payload()) : await api('/api/quotes', 'POST', payload());
    toast(`Quote saved — ${money(saved.total)}`);
    location.hash = `#/quotes/${saved.id}`;
    if (id) viewQuoteEditor(view, id);
  });
  const quoteText = () => {
    const its = items.filter(i => i.label);
    const lines = its.map(i => `• ${i.label} — ${money(i.qty * i.unit_price)}`);
    const total = its.reduce((s, i) => s + i.qty * i.unit_price, 0);
    return `North Line Property Services — Quote #${id || 'new'}\n${$('#q-title').value}\n\n${lines.join('\n')}\n\nTotal: ${money(total)}\n\nQuestions? Text or call (616) 730-8315`;
  };
  $('#q-text').addEventListener('click', () => {
    const phone = $('#q-phone').value;
    location.href = `${sms(phone)}?&body=${encodeURIComponent(quoteText())}`;
  });
  $('#q-mail').addEventListener('click', () => {
    location.href = `mailto:${$('#q-email').value}?subject=${encodeURIComponent(`Quote #${id} — ${$('#q-title').value}`)}&body=${encodeURIComponent(quoteText())}`;
  });
  $('#q-del')?.addEventListener('click', async () => {
    if (!confirm('Delete this quote?')) return;
    await api(`/api/quotes/${id}`, 'DELETE'); toast('Quote deleted'); location.hash = '#/quotes';
  });
};

/* ============================== JOBS ============================== */
let calCursor = new Date();
const viewJobs = async view => {
  const jobs = await api('/api/jobs');
  actions(`<button class="abtn abtn-solid" id="new-job"><svg><use href="#i-plus"/></svg>New job</button>`);
  const y = calCursor.getFullYear(), m = calCursor.getMonth();
  const first = new Date(y, m, 1), startDay = first.getDay(), daysIn = new Date(y, m + 1, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);
  const byDate = jobs.reduce((acc, j) => { if (j.scheduled_date) (acc[j.scheduled_date] = acc[j.scheduled_date] || []).push(j); return acc; }, {});
  let cells = '';
  for (let i = 0; i < startDay; i++) cells += `<div class="cal-day off"></div>`;
  for (let d = 1; d <= daysIn; d++) {
    const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells += `<div class="cal-day ${ds === todayStr ? 'today' : ''}">
      <span class="dnum">${d}</span>
      ${(byDate[ds] || []).map(j => `<span class="cal-job ${j.status}" data-job="${j.id}">${esc(j.title)}</span>`).join('')}
    </div>`;
  }
  const upcoming = jobs.filter(j => j.status !== 'done' && j.status !== 'cancelled');
  view.innerHTML = `
    <div class="cal" style="margin-bottom:1.4rem">
      <div class="cal-h">
        <b>${calCursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b>
        <div class="cal-nav">
          <button class="abtn abtn-ghost abtn-sm" id="cal-prev"><svg><use href="#i-chev-l"/></svg></button>
          <button class="abtn abtn-ghost abtn-sm" id="cal-today">Today</button>
          <button class="abtn abtn-ghost abtn-sm" id="cal-next"><svg><use href="#i-chev-r"/></svg></button>
        </div>
      </div>
      <div class="cal-grid">
        ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => `<div class="cal-dow">${d}</div>`).join('')}
        ${cells}
      </div>
    </div>
    <div class="panel">
      <div class="panel-h">Active jobs</div>
      ${upcoming.length ? `<table class="tbl"><thead><tr><th>Job</th><th>Customer</th><th>Date</th><th>Value</th><th></th></tr></thead><tbody>
        ${upcoming.map(j => `<tr data-id="${j.id}">
          <td><div class="t-name">${esc(j.title)}</div><div class="t-sub">${esc(j.address || '')}</div></td>
          <td>${esc(j.customer_name || '—')}</td>
          <td>${fmtDate(j.scheduled_date)}</td>
          <td><b>${j.quote_total ? money(j.quote_total) : '—'}</b></td>
          <td class="t-right">${pill(j.status)}</td></tr>`).join('')}
      </tbody></table>` : `<div class="empty">Nothing on the books — convert a lead or add a job.</div>`}
    </div>`;
  $('#cal-prev').addEventListener('click', () => { calCursor = new Date(y, m - 1, 1); viewJobs(view); });
  $('#cal-next').addEventListener('click', () => { calCursor = new Date(y, m + 1, 1); viewJobs(view); });
  $('#cal-today').addEventListener('click', () => { calCursor = new Date(); viewJobs(view); });
  $$('[data-job]', view).forEach(el => el.addEventListener('click', () => openJob(+el.dataset.job, jobs)));
  $$('tr[data-id]', view).forEach(tr => tr.addEventListener('click', () => openJob(+tr.dataset.id, jobs)));
  $('#new-job').addEventListener('click', () => jobForm(null));
};

const openJob = async (id, jobs) => {
  const j = jobs.find(x => x.id === id) || (await api('/api/jobs')).find(x => x.id === id);
  if (!j) return;
  jobForm(j);
};

const jobForm = async j => {
  const customers = await api('/api/customers');
  const isNew = !j;
  j = j || { status: 'scheduled' };
  openDrawer(isNew ? 'New job' : `Job #${j.id}`, `
    <div class="d-sec">
      <div class="status-row">${JOB_STATUS.map(s => `<button class="chip ${j.status === s ? 'on' : ''}" data-st="${s}">${s.replace('_', ' ')}</button>`).join('')}</div>
    </div>
    <div class="f-grid f">
      <div class="f-full"><label>Job title *</label><input id="jb-title" value="${esc(j.title || '')}" placeholder="Cedar privacy fence — 80ft"></div>
      <div><label>Customer</label><select id="jb-cust"><option value="">— none —</option>
        ${customers.map(c => `<option value="${c.id}" ${c.id === j.customer_id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      <div><label>Address</label><input id="jb-addr" value="${esc(j.address || '')}"></div>
      <div><label>Start date</label><input id="jb-start" type="date" value="${j.scheduled_date || ''}"></div>
      <div><label>End date</label><input id="jb-end" type="date" value="${j.end_date || ''}"></div>
      <div class="f-full"><label>Notes / materials</label><textarea class="notes-ta" id="jb-notes">${esc(j.notes || '')}</textarea></div>
      <div class="f-full" style="display:flex;gap:.5rem;flex-wrap:wrap">
        <button class="abtn abtn-amber" id="jb-save" style="flex:1;justify-content:center">${isNew ? 'Create job' : 'Save job'}</button>
        ${!isNew && j.customer_phone ? `<a class="abtn abtn-ghost" href="${sms(j.customer_phone)}"><svg><use href="#i-msg"/></svg>Text customer</a>` : ''}
        ${!isNew ? '<button class="abtn abtn-danger" id="jb-del">Delete</button>' : ''}
      </div>
    </div>`);
  $$('#drawer-body [data-st]').forEach(b => b.addEventListener('click', () => {
    j.status = b.dataset.st;
    $$('#drawer-body [data-st]').forEach(x => x.classList.toggle('on', x === b));
  }));
  $('#jb-save').addEventListener('click', async () => {
    const body = {
      title: $('#jb-title').value, customer_id: +$('#jb-cust').value || null,
      address: $('#jb-addr').value, scheduled_date: $('#jb-start').value || null,
      end_date: $('#jb-end').value || null, notes: $('#jb-notes').value, status: j.status,
    };
    if (!body.title) return toast('Title required', true);
    if (isNew) await api('/api/jobs', 'POST', body);
    else await api(`/api/jobs/${j.id}`, 'PATCH', body);
    toast(isNew ? 'Job created' : 'Job saved'); closeDrawer(); route();
  });
  $('#jb-del')?.addEventListener('click', async () => {
    if (!confirm('Delete this job?')) return;
    await api(`/api/jobs/${j.id}`, 'DELETE'); toast('Job deleted'); closeDrawer(); route();
  });
};

/* ============================== CUSTOMERS ============================== */
const viewCustomers = async view => {
  const customers = await api('/api/customers');
  actions(`<button class="abtn abtn-solid" id="new-cust"><svg><use href="#i-plus"/></svg>New customer</button>`);
  view.innerHTML = `
    <div class="panel">
      ${customers.length ? `<table class="tbl"><thead><tr><th>Name</th><th>Phone</th><th>Address</th><th>Leads</th><th>Jobs</th></tr></thead><tbody>
        ${customers.map(c => `<tr data-id="${c.id}">
          <td><div class="t-name">${esc(c.name)}</div><div class="t-sub">${esc(c.email || '')}</div></td>
          <td>${esc(c.phone || '—')}</td><td>${esc(c.address || '—')}</td>
          <td>${c.lead_count}</td><td>${c.job_count}</td></tr>`).join('')}
      </tbody></table>` : `<div class="empty">No customers yet — they're created automatically from leads and quotes.</div>`}
    </div>`;
  $$('tr[data-id]', view).forEach(tr => tr.addEventListener('click', () => location.hash = `#/customers/${tr.dataset.id}`));
  $('#new-cust').addEventListener('click', () => customerForm(null));
};

const viewCustomer = async (view, id) => {
  const c = await api(`/api/customers/${id}`);
  $('#page-title').textContent = c.name;
  actions(`<a class="abtn abtn-ghost" href="#/customers">← All customers</a>`);
  view.innerHTML = `
    <div class="panel" style="padding:1.4rem;margin-bottom:1.4rem">
      <dl class="kv" style="grid-template-columns:110px 1fr">
        <dt>Phone</dt><dd>${esc(c.phone || '—')}</dd>
        <dt>Email</dt><dd>${esc(c.email || '—')}</dd>
        <dt>Address</dt><dd>${esc(c.address || '—')}</dd>
        <dt>Notes</dt><dd>${esc(c.notes || '—')}</dd>
      </dl>
      <div class="contact-row" style="margin-top:1.1rem">
        ${c.phone ? `<a class="abtn abtn-solid" href="${tel(c.phone)}"><svg><use href="#i-phone"/></svg>Call</a>
        <a class="abtn abtn-ghost" href="${sms(c.phone)}"><svg><use href="#i-msg"/></svg>Text</a>` : ''}
        ${c.email ? `<a class="abtn abtn-ghost" href="mailto:${esc(c.email)}"><svg><use href="#i-mail"/></svg>Email</a>` : ''}
        <button class="abtn abtn-ghost" id="c-edit">Edit</button>
        <button class="abtn abtn-danger" id="c-del">Delete</button>
      </div>
    </div>
    <div class="two-col">
      <div class="panel"><div class="panel-h">Jobs</div>
        ${c.jobs.length ? `<table class="tbl"><tbody>${c.jobs.map(j => `<tr><td><div class="t-name">${esc(j.title)}</div><div class="t-sub">${fmtDate(j.scheduled_date)}</div></td><td class="t-right">${pill(j.status)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No jobs</div>'}
      </div>
      <div class="panel"><div class="panel-h">Quotes</div>
        ${c.quotes.length ? `<table class="tbl"><tbody>${c.quotes.map(q2 => `<tr data-go="#/quotes/${q2.id}"><td><div class="t-name">#${q2.id} ${esc(q2.title)}</div></td><td><b>${money(q2.total)}</b></td><td class="t-right">${pill(q2.status)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No quotes</div>'}
      </div>
    </div>`;
  $$('[data-go]', view).forEach(el => el.addEventListener('click', () => location.hash = el.dataset.go));
  $('#c-edit').addEventListener('click', () => customerForm(c));
  $('#c-del').addEventListener('click', async () => {
    if (!confirm(`Delete ${c.name}?`)) return;
    await api(`/api/customers/${id}`, 'DELETE'); toast('Customer deleted'); location.hash = '#/customers';
  });
};

const customerForm = c => {
  const isNew = !c;
  c = c || {};
  openDrawer(isNew ? 'New customer' : 'Edit customer', `
    <div class="f-grid f">
      <div><label>Name *</label><input id="cf-name" value="${esc(c.name || '')}"></div>
      <div><label>Phone</label><input id="cf-phone" type="tel" value="${esc(c.phone || '')}"></div>
      <div><label>Email</label><input id="cf-email" type="email" value="${esc(c.email || '')}"></div>
      <div><label>Address</label><input id="cf-addr" value="${esc(c.address || '')}"></div>
      <div class="f-full"><label>Notes</label><textarea class="notes-ta" id="cf-notes">${esc(c.notes || '')}</textarea></div>
      <div class="f-full"><button class="abtn abtn-amber" id="cf-save" style="width:100%;justify-content:center">${isNew ? 'Add customer' : 'Save'}</button></div>
    </div>`);
  $('#cf-save').addEventListener('click', async () => {
    const body = { name: $('#cf-name').value, phone: $('#cf-phone').value, email: $('#cf-email').value, address: $('#cf-addr').value, notes: $('#cf-notes').value };
    if (!body.name.trim()) return toast('Name required', true);
    if (isNew) await api('/api/customers', 'POST', body);
    else await api(`/api/customers/${c.id}`, 'PATCH', body);
    toast('Saved'); closeDrawer(); route();
  });
};

/* ============================== SETTINGS / PRICE BOOK ============================== */
const viewSettings = async view => {
  const s = await api('/api/settings');
  const pb = s.priceBook;
  const row = (k, label, unit) => `
    <div><label>${label}</label><div style="display:flex;align-items:center;gap:.5rem">
      <span style="color:var(--mut);font-weight:700">$</span>
      <input id="s-${k}" type="number" step="any" value="${pb[k]}" style="flex:1;min-width:0;border:1.5px solid var(--line);border-radius:10px;padding:.6rem .85rem;background:#fff">
      <span style="color:var(--mut);font-size:.85rem">${unit}</span>
    </div></div>`;
  view.innerHTML = `
    <div class="two-col">
      <div class="panel" style="padding:1.4rem">
        <h3 style="font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;color:var(--mut);margin-bottom:1rem">Fence calculator rates</h3>
        <div class="f-grid f">
          ${row('cedar_ft', 'Cedar', '/ft')}
          ${row('pt_ft', 'Pressure-treated', '/ft')}
          ${row('vinyl_ft', 'Vinyl', '/ft')}
          ${row('chainlink_ft', 'Chain-link', '/ft')}
          ${row('aluminum_ft', 'Aluminum', '/ft')}
          ${row('gate_each', 'Gate install', '/ea')}
          ${row('removal_ft', 'Tear-out & haul', '/ft')}
        </div>
        <button class="abtn abtn-amber" id="s-save" style="margin-top:1.2rem">Save rates</button>
      </div>
      <div class="panel" style="padding:1.4rem">
        <h3 style="font-size:.75rem;letter-spacing:.12em;text-transform:uppercase;color:var(--mut);margin-bottom:1rem">Admin password</h3>
        <div class="f" style="display:flex;flex-direction:column;gap:.9rem">
          <div><label>New password (min 6)</label><input id="s-pw" type="password" autocomplete="new-password"></div>
          <button class="abtn abtn-solid" id="s-pw-save">Change password</button>
        </div>
        <p style="font-size:.82rem;color:var(--mut);margin-top:1.4rem">The website's quote form drops leads into the Leads inbox automatically — as long as this server is running and the site is served from it.</p>
      </div>
    </div>`;
  $('#s-save').addEventListener('click', async () => {
    const body = {};
    for (const k of Object.keys(pb)) body[`price_${k}`] = $(`#s-${k}`).value;
    await api('/api/settings', 'PUT', body);
    toast('Rates saved');
  });
  $('#s-pw-save').addEventListener('click', async () => {
    try { await api('/api/settings', 'PUT', { new_password: $('#s-pw').value }); toast('Password changed'); $('#s-pw').value = ''; }
    catch (e) { toast(e.message, true); }
  });
};

/* ============================== BOOT ============================== */
(async () => {
  const s = await api('/api/session').catch(() => ({ authed: false, needsSetup: false }));
  if (s.needsSetup) showAuth(true);
  else if (s.authed) enter();
  else showAuth(false);
})();
