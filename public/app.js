const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const TABS = [['overview','Overview'],['needs','Needs you'],['areas','Areas and goals'],['pipeline','Pipeline'],['tasks','Tasks'],['clients','Clients'],['renewals','Renewals'],['content','Content calendar'],['weekly','Weekly review']];
const STAGES = ['Lead','Contacted','Replied','Free site in progress','Preview sent','Paying client','Lost'];
const TSTAT = ['To do','In progress','Waiting','Done'];
let D = null, view = {}, err = '';

const today = () => new Date().toISOString().slice(0, 10);
const fmt = d => d ? new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
const daysTo = d => Math.round((new Date(d + 'T12:00') - new Date(today() + 'T12:00')) / 864e5);
const money = n => '£' + Number(n || 0).toLocaleString('en-GB');

async function load(fresh) {
  try {
    const r = await fetch('/api/all' + (fresh ? '?fresh=1' : ''));
    if (!r.ok) throw new Error(r.status === 403 ? 'Please log in.' : 'Could not reach the data (' + r.status + ').');
    D = await r.json(); if (D.error) throw new Error(D.error); err = '';
  } catch (e) { err = e.message; }
  render();
}
async function save(table, id, fields) {
  const r = await fetch('/api/write', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ table, id, fields }) });
  if (!r.ok) { err = 'Save failed. Try again.'; render(); return null; }
  return r.json();
}
function patchLocal(list, id, f) { const x = D[list].find(r => r.id === id); if (x) Object.assign(x, f); }

async function freshRequests() {
  if (!D || Date.now() - (view.rq || 0) < 20000) return;
  view.rq = Date.now();
  try { const r = await fetch('/api/requests'); if (r.ok) { const j = await r.json(); if (j.requests) { D.requests = j.requests; render(); } } } catch (e) {}
}
function render() {
  const route = (location.hash || '#overview').slice(1).split('/');
  const tab = route[0];
  const nq = D ? (D.requests || []).filter(queued).length : 0;
  $('#nav').innerHTML = '<div class="logo"><img src="/logo.svg" alt="164 HQ" height="30"></div>' + TABS.map(([k, n]) => `<a href="#${k}" class="${k === tab ? 'on' : ''}">${n}${k === 'needs' && nq ? ` <span class="t o">${nq}</span>` : ''}</a>`).join('');
  const m = $('#main');
  if (!D) { m.innerHTML = `<div class="err">${esc(err || 'Loading…')}</div>`; return; }
  const fn = { overview, needs, areas, pipeline, tasks, clients, renewals, content, weekly }[tab] || overview;
  m.innerHTML = (err ? `<div class="err">${esc(err)}</div>` : '') + fn(route[1]);
  bind();
  if (tab === 'needs' || tab === 'overview') freshRequests();
}

function head(title, extra = '') {
  return `<div class="top"><div><h1>${title}</h1><div class="sub">Updated ${new Date(D.at).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</div></div><div>${extra}<button class="ghost" data-act="refresh">Refresh</button></div></div>`;
}
const queued = r => r.Status === 'Needs you' || r.Status === 'New';
const open = t => t['Status'] !== 'Done';
function overview() {
  const t = D.tasks, cl = D.clients, pl = D.pipeline;
  const paying = cl.filter(c => c.Status === 'Paying');
  const income = paying.reduce((s, c) => s + (c['Monthly price'] || 0), 0);
  const mine = t.filter(x => open(x) && x.Owner === 'Nathan').sort((a, b) => (a.Due || '9').localeCompare(b.Due || '9'));
  const late = t.filter(x => open(x) && x.Due && x.Due < today());
  const soon = D.renewals.filter(r => r['Renewal date'] && daysTo(r['Renewal date']) <= 60).sort((a, b) => a['Renewal date'].localeCompare(b['Renewal date']));
  const wk = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const contacted = pl.filter(p => p['Last contacted'] >= wk).length;
  const stage = s => pl.filter(p => p.Stage === s).length;
  return head('Good morning, Nathan') + `
  <div class="grid g4"><div class="c"><div class="l">Monthly income</div><div class="k">${money(income)}</div><div class="l">${paying.length} paying client${paying.length === 1 ? '' : 's'}</div></div>
  <div class="c"><div class="l">All clients and free sites</div><div class="k">${cl.length}</div><div class="l">${cl.filter(c => c.Status === 'Free site' || c.Status === 'Free trial months').length} on free terms</div></div>
  <div class="c"><div class="l">Leads contacted this week</div><div class="k">${contacted}</div><div class="l">${pl.length} leads in total</div></div>
  <div class="c"><div class="l">Overdue tasks</div><div class="k" style="color:${late.length ? 'var(--warn)' : 'inherit'}">${late.length}</div><div class="l">${t.filter(open).length} open in all</div></div></div>
  ${(D.requests || []).filter(queued).length ? `<div class="c" style="margin-top:14px;border-left:4px solid var(--warn)"><b>${(D.requests || []).filter(queued).length} waiting in <a href="#needs">Needs you</a></b></div>` : ''}
  <div class="grid g2" style="margin-top:14px"><div class="c"><h2>Needs Nathan</h2>${mine.slice(0, 8).map(x => `<div class="r"><span>${esc(x.Task)}</span><span class="t ${x.Due && x.Due < today() ? 'o' : ''}">${x.Due ? fmt(x.Due) : x.Status}</span></div>`).join('') || '<div class="empty">Nothing waiting on you.</div>'}<p class="sub"><a href="#tasks">See all tasks</a></p></div>
  <div style="display:grid;gap:14px"><div class="c"><h2>Coming up</h2>${soon.map(r => `<div class="r"><span>${esc(r.Item)}</span><span class="t w">${fmt(r['Renewal date'])}</span></div>`).join('') || '<div class="empty">No renewals in the next 60 days.</div>'}</div>
  <div class="c"><h2>Pipeline</h2><div class="grid g4" style="gap:8px">${['Lead', 'Contacted', 'Replied', 'Free site in progress'].map(s => `<div style="background:var(--cr);border-radius:8px;padding:10px"><b>${stage(s)}</b><div class="l">${s}</div></div>`).join('')}</div></div></div></div>`;
}

const NEEDS_BTN = {
  'Free site application': [['Accept','Approved','o'],['Hold','Held','ghost'],['Decline','Declined','ghost']],
  'Free audit': [['Accept','Approved','o'],['Hold','Held','ghost'],['Decline','Declined','ghost']],
  'Preview to approve': [['Approve preview','Approved','o'],['Needs changes','Held','ghost']],
  'Edit request': [['Approve change','Approved','o'],['Not a small change','Held','ghost']],
  'Monthly item': [['Approve','Approved','o'],['Hold','Held','ghost']],
  'Intake': [['Start the build','Approved','o'],['Hold','Held','ghost']],
  'Contact': [['Done','Done','o'],['Hold','Held','ghost']]
};
function needs() {
  const q = (D.requests || []).filter(queued).sort((a, b) => (b.Received || '').localeCompare(a.Received || ''));
  const when = r => r.Received ? new Date(r.Received).toLocaleString('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
  const card = r => `<div class="c" style="margin-bottom:12px"><div class="top" style="margin:0"><div><h2 style="margin:0">${esc(r.Business || r.Name || r.Summary)}</h2><div class="sub">${esc(r.Type || '')} · ${when(r)}${r.Town ? ' · ' + esc(r.Town) : ''}</div></div></div>
    <div class="r"><span>${esc(r.Name || '')}</span><span>${r.Phone ? `<a href="https://wa.me/${esc(String(r.Phone).replace(/\D/g, '').replace(/^0/, '44'))}" target="_blank" rel="noopener">${esc(r.Phone)}</a>` : ''} ${r.Email ? `<a href="mailto:${esc(r.Email)}">${esc(r.Email)}</a>` : ''}</span></div>
    ${r.Link ? `<p><a href="${esc(r.Link)}" target="_blank" rel="noopener">Open link to check</a></p>` : ''}
    ${r.Draft ? `<details open><summary><b>Prepared by Claude</b></summary><pre style="white-space:pre-wrap;font:inherit">${esc(r.Draft)}</pre></details>` : ''}
    <details><summary>Everything they sent</summary><pre style="white-space:pre-wrap;font:inherit">${esc(r.Details || '')}</pre></details>
    <div class="filters" style="margin-top:10px">${(NEEDS_BTN[r.Type] || NEEDS_BTN.Contact).map(([l, st, cls]) => `<button class="${cls}" data-req="${r.id}" data-to="${st}">${l}</button>`).join('')}</div></div>`;
  return head('Needs you') + (q.map(card).join('') || '<div class="c"><div class="empty">Nothing waiting on you. New applications, previews and changes appear here.</div></div>');
}
function areas() {
  return head('Areas and goals') + `<div class="grid g3">${D.areas.map(a => {
    const ts = D.tasks.filter(t => t.Area === a.Area), dn = ts.filter(t => !open(t)).length;
    const pct = ts.length ? Math.round(dn / ts.length * 100) : 0;
    return `<div class="c"><h2>${esc(a.Area)}</h2><span class="t ${a.Status === 'On track' ? 'g' : a.Status === 'Needs attention' ? 'w' : ''}">${esc(a.Status || '')}</span>
    <p><b>Goal:</b> ${esc(a.Goal)}</p><p class="sub">${esc(a.Direction)}</p><div class="bar"><i style="width:${pct}%"></i></div><div class="l">${dn} of ${ts.length} tasks done</div></div>`;
  }).join('')}</div>`;
}
function pipeline() {
  const f = view.pf || { priority: '', town: '', q: '' };
  const towns = [...new Set(D.pipeline.map(p => p.Town).filter(Boolean))].sort();
  const rows = D.pipeline.filter(p => (!f.priority || p.Priority === f.priority) && (!f.town || p.Town === f.town) && (!f.q || (p.Business || '').toLowerCase().includes(f.q.toLowerCase())));
  const cols = STAGES.map(s => {
    const items = rows.filter(p => p.Stage === s);
    const shown = items.slice(0, 40);
    return `<div class="col"><h3>${s}<span class="t">${items.length}</span></h3>${shown.map(p => `<div class="card"><b>${esc(p.Business)}</b><small>${esc(p.Trade || '')} · ${esc(p.Town || '')} ${p.Priority ? '· ' + p.Priority : ''}</small>
      <small>${p.Phone ? esc(p.Phone) : ''} ${p['Best channel'] ? '· ' + esc(p['Best channel']) : ''}</small>
      <select data-stage="${p.id}">${STAGES.map(x => `<option ${x === p.Stage ? 'selected' : ''}>${x}</option>`).join('')}</select></div>`).join('')}${items.length > 40 ? `<div class="sub">+${items.length - 40} more, use the filters</div>` : ''}</div>`;
  }).join('');
  return head('Pipeline') + `<div class="filters"><input data-pf="q" placeholder="Search business" value="${esc(f.q)}"><select data-pf="priority"><option value="">All priorities</option>${['A', 'B', 'C'].map(x => `<option ${f.priority === x ? 'selected' : ''}>${x}</option>`).join('')}</select><select data-pf="town"><option value="">All towns</option>${towns.map(x => `<option ${f.town === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div><div class="board">${cols}</div>`;
}
function tasks() {
  const o = view.to || '';
  const add = `<form data-add="task" class="filters"><input name="Task" placeholder="Add a task" required style="flex:1;min-width:200px"><select name="Owner"><option>Nathan</option><option>Claude</option></select><select name="Area">${D.areas.map(a => `<option>${esc(a.Area)}</option>`).join('')}</select><input type="date" name="Due"><button class="o">Add</button></form>`;
  const cols = TSTAT.map(s => {
    const items = D.tasks.filter(t => t.Status === s && (!o || t.Owner === o)).sort((a, b) => (a.Due || '9').localeCompare(b.Due || '9'));
    return `<div class="col"><h3>${s}<span class="t">${items.length}</span></h3>${items.map(t => `<div class="card"><b>${esc(t.Task)}</b><small>${esc(t.Owner || '')} · ${esc(t.Area || '')} ${t.Due ? '· due ' + fmt(t.Due) : ''}</small>${t.Notes ? `<small>${esc(t.Notes)}</small>` : ''}
      <select data-tstat="${t.id}">${TSTAT.map(x => `<option ${x === t.Status ? 'selected' : ''}>${x}</option>`).join('')}</select></div>`).join('')}</div>`;
  }).join('');
  return head('Tasks') + add + `<div class="filters"><select data-to><option value="">Everyone</option><option ${o === 'Nathan' ? 'selected' : ''}>Nathan</option><option ${o === 'Claude' ? 'selected' : ''}>Claude</option></select></div><div class="board">${cols}</div>`;
}
function clients(id) {
  if (id) {
    const c = D.clients.find(x => x.id === id); if (!c) return clients();
    const n = c.Client;
    const rel = (arr, k = 'Client') => arr.filter(x => x[k] === n);
    return head(esc(n), '<a class="btn ghost" href="#clients">All clients</a> ') + `<div class="grid g2"><div class="c"><h2>Details</h2>
    ${[['Status', c.Status], ['Plan', c.Plan], ['Monthly price', c['Monthly price'] ? money(c['Monthly price']) : ''], ['Domain', c.Domain], ['Contact', c.Contact], ['Add-ons', c['Add-ons']]].map(([a, b]) => b ? `<div class="r"><span class="l">${a}</span><span>${esc(b)}</span></div>` : '').join('')}
    ${c['Drive folder'] ? `<p><a href="${esc(c['Drive folder'])}" target="_blank" rel="noopener">Open Drive folder</a></p>` : ''}${c.Baseline ? `<h2>Starting numbers</h2><p>${esc(c.Baseline)}</p>` : ''}${c.Notes ? `<h2>Notes</h2><p>${esc(c.Notes)}</p>` : ''}
    <p class="sub">Links only here. Passwords stay in Bitwarden.</p></div>
    <div style="display:grid;gap:14px"><div class="c"><h2>This client's tasks</h2>${rel(D.tasks).map(t => `<div class="r"><span>${esc(t.Task)}</span><span class="t">${esc(t.Status)}</span></div>`).join('') || '<div class="empty">None yet.</div>'}</div>
    <div class="c"><h2>Monthly work</h2>${rel(D.work).map(w => `<div class="r"><span>${esc(w.Deliverable)}</span><span class="t">${esc(w.Status || '')}</span></div>`).join('') || '<div class="empty">None yet.</div>'}</div>
    <div class="c"><h2>Renewals</h2>${rel(D.renewals).map(r => `<div class="r"><span>${esc(r.Item)}</span><span class="t w">${fmt(r['Renewal date'])}</span></div>`).join('') || '<div class="empty">None yet.</div>'}</div></div></div>`;
  }
  return head('Clients') + `<div class="grid g3">${D.clients.map(c => `<a class="c" href="#clients/${c.id}" style="text-decoration:none"><h2>${esc(c.Client)}</h2><span class="t ${c.Status === 'Paying' ? 'g' : ''}">${esc(c.Status || '')}</span><p class="sub">${esc(c.Plan || '')}</p><div class="k" style="font-size:22px">${c['Monthly price'] ? money(c['Monthly price']) + '/mo' : ''}</div></a>`).join('') || '<div class="empty">No clients yet.</div>'}</div>`;
}
function renewals() {
  const rows = [...D.renewals].sort((a, b) => (a['Renewal date'] || '9').localeCompare(b['Renewal date'] || '9'));
  return head('Renewals') + `<div class="c">${rows.map(r => `<div class="r"><span><b>${esc(r.Item)}</b>${r.Client ? ' · ' + esc(r.Client) : ''}<div class="sub">${esc(r.Notes || '')}</div></span><span>${r.Cost ? '£' + r.Cost : ''} <span class="t ${r['Renewal date'] && daysTo(r['Renewal date']) <= 30 ? 'o' : ''}">${r['Renewal date'] ? fmt(r['Renewal date']) : 'Add date'}</span></span></div>`).join('')}</div>`;
}
function content() {
  const rows = [...D.content].sort((a, b) => (a.Date || '9').localeCompare(b.Date || '9'));
  return head('Content calendar') + `<div class="c">${rows.map(p => `<div class="r"><span>${esc(p.Post)} <span class="sub">${esc(p.Client || '')} ${esc(p.Channel || '')}</span></span><span class="t">${p.Date ? fmt(p.Date) : ''} ${esc(p.Status || '')}</span></div>`).join('') || '<div class="empty">Nothing planned yet. Claude fills this in as posts are made.</div>'}</div>`;
}
function weekly() {
  const rows = [...D.weekly].sort((a, b) => (b['Week of'] || '').localeCompare(a['Week of'] || ''));
  return head('Weekly review') + `<form data-add="weekly" class="c"><h2>This week</h2><input type="date" name="Week of" value="${today()}" required><p><b>Wins</b><textarea name="Wins"></textarea></p><p><b>Problems</b><textarea name="Problems"></textarea></p><p><b>Next week</b><textarea name="Next week"></textarea></p><button class="o">Save review</button></form>
  <div style="display:grid;gap:14px;margin-top:14px">${rows.map(w => `<div class="c"><h2>Week of ${fmt(w['Week of'])}</h2><p><b>Wins:</b> ${esc(w.Wins)}</p><p><b>Problems:</b> ${esc(w.Problems)}</p><p><b>Next:</b> ${esc(w['Next week'])}</p></div>`).join('')}</div>`;
}

function bind() {
  document.querySelectorAll('[data-act=refresh]').forEach(b => b.onclick = () => { b.textContent = 'Refreshing…'; load(true); });
  document.querySelectorAll('[data-stage]').forEach(s => s.onchange = async () => {
    const id = s.dataset.stage; patchLocal('pipeline', id, { Stage: s.value }); render();
    const f = { Stage: s.value }; if (s.value === 'Contacted') { f['Last contacted'] = today(); patchLocal('pipeline', id, f); }
    await save('Pipeline', id, f);
  });
  document.querySelectorAll('[data-req]').forEach(b => b.onclick = async () => {
    const id = b.dataset.req, st = b.dataset.to; patchLocal('requests', id, { Status: st }); render();
    await save('Requests', id, { Status: st });
  });
  document.querySelectorAll('[data-tstat]').forEach(s => s.onchange = async () => { const id = s.dataset.tstat; patchLocal('tasks', id, { Status: s.value }); render(); await save('Tasks', id, { Status: s.value }); });
  document.querySelectorAll('[data-pf]').forEach(i => i.onchange = i.oninput = () => { view.pf = view.pf || { priority: '', town: '', q: '' }; view.pf[i.dataset.pf] = i.value; if (i.tagName === 'INPUT') { clearTimeout(view.t); view.t = setTimeout(() => { render(); const q = document.querySelector('[data-pf=q]'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 300); } else render(); });
  const to = document.querySelector('[data-to]'); if (to) to.onchange = () => { view.to = to.value; render(); };
  document.querySelectorAll('[data-add]').forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const fd = Object.fromEntries(new FormData(f)); Object.keys(fd).forEach(k => fd[k] === '' && delete fd[k]);
    const table = f.dataset.add === 'task' ? 'Tasks' : 'Weekly review'; if (table === 'Tasks') fd.Status = 'To do';
    const r = await save(table, null, fd); if (r) { D[table === 'Tasks' ? 'tasks' : 'weekly'].push(r); render(); }
  });
}
addEventListener('hashchange', render);
load();
