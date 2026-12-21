import { createDb, DEMO, TABLES } from './db.js';
import { SEED, DISHES, CHAINS } from './seed.js';
import { parseLine, checkAgainstStock, matchesStock, fmtQty, estimate, pregnancyWarnings, splitLines, findUrl } from './recipes.js';
import { PACK_SEED, PACK_CATS, PACK_OWNERS, WHO, guessPackCat, nights, buildTripItems } from './pack.js';
import { CATS, QUICK, monthly, contractStatus, statusTag, fmtDate, contractIcs, HELP, letter } from './contracts.js';
import { PRAISE, PRAISE_BIG, PRAISE_TEAM, PARTNER, PARTNER_TEAM, OVERDUE, EMPTY, TOAST, AWAY, GOAL_REACHED, GOAL_REDEEMED, pick, daily, greeting, fill, levelOf, AISLES, guessAisle } from './texts.js';
const empty = (k, salt = '') => daily(EMPTY[k], k + salt); // Leertext: täglich wechselnd, flackert nicht

/* ============ Helfer ============ */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toLocaleDateString('sv-SE');
const parseDay = s => new Date(s + 'T00:00:00');
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const fmtDay = s => parseDay(s).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
const dayOf = iso => new Date(iso).toLocaleDateString('sv-SE');
const weekStart = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x; };
const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* egal */ } },
};

let db;
const S = { me: null, household: null, members: [] };
TABLES.forEach(t => (S[t] = []));
const NAME = w => S.members.find(m => m.who === w)?.name || (w === 'p' ? 'Püßmaus' : 'Müßmaus');
const other = () => (S.me === 'p' ? 'm' : 'p');

// Anzeigedauern (ms) – an einer Stelle anpassbar. Alles lässt sich auch per Antippen schließen.
const DUR = { toast: 4500, important: 6500, praise: 8000, push: 30000 };
$('#toast').addEventListener('click', () => $('#toast').classList.remove('show'));
function toast(msg, ms = DUR.toast) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
}
async function act(fn) {
  try { return await fn(); }
  catch (e) { console.error(e); toast(pick(TOAST.error) + (e.message || 'Da ist was schiefgelaufen'), DUR.important); }
}
function crumbs(el) {
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top;
  for (let i = 0; i < 10; i++) {
    const c = document.createElement('span'); c.className = 'crumb'; c.textContent = i % 3 ? '🧀' : '🐾';
    c.style.left = x + 'px'; c.style.top = y + 'px';
    c.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    c.style.setProperty('--dy', (-Math.random() * 140 - 30) + 'px');
    c.style.setProperty('--r', (Math.random() * 360) + 'deg');
    document.body.appendChild(c); setTimeout(() => c.remove(), 1000);
  }
}
const tick = '<svg><use href="#tick"/></svg>';

/* ============ Bottom-Sheet für Formulare ============ */
function sheet({ title, fields, values = {}, saveLabel = 'Speichern', onSave, onDelete, delLabel = '🗑️', delConfirm = 'Wirklich löschen?' }) {
  const dlg = $('#sheet'), form = $('#sheet-form');
  const f = fd => {
    const v = values[fd.k] ?? fd.def ?? '';
    const id = 'sf-' + fd.k;
    if (fd.type === 'checkbox') return `<div class="field cb"><input type="checkbox" id="${id}" name="${fd.k}" ${v ? 'checked' : ''}><label for="${id}">${fd.label}</label></div>`;
    if (fd.type === 'select') return `<div class="field"><label for="${id}">${fd.label}</label><select id="${id}" name="${fd.k}">${fd.options.map(([ov, ol]) => `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`).join('')}</select></div>`;
    if (fd.type === 'file') return `<div class="field"><label for="${id}">${fd.label}</label><input id="${id}" name="${fd.k}" type="file" accept="${esc(fd.accept || '')}">${fd.ph ? `<small class="muted">${esc(fd.ph)}</small>` : ''}</div>`;
    if (fd.type === 'textarea') return `<div class="field"><label for="${id}">${fd.label}</label><textarea id="${id}" name="${fd.k}" placeholder="${esc(fd.ph || '')}">${esc(v)}</textarea></div>`;
    return `<div class="field"><label for="${id}">${fd.label}</label><input id="${id}" name="${fd.k}" type="${fd.type === 'number' ? 'text' : fd.type || 'text'}" value="${esc(fd.type === 'number' ? String(v).replace('.', ',') : v)}" ${fd.req ? 'required' : ''} ${fd.type === 'number' ? 'inputmode="decimal" pattern="[0-9]*[.,]?[0-9]*" title="Zahl, z. B. 89,90"' : ''} placeholder="${esc(fd.ph || '')}" ${fd.max ? `maxlength="${fd.max}"` : ''} ${fd.list ? `list="dl-${fd.k}"` : ''}>${fd.list ? `<datalist id="dl-${fd.k}">${fd.list.map(o => `<option value="${esc(o)}">`).join('')}</datalist>` : ''}</div>`;
  };
  const rows = fields.map(fd => Array.isArray(fd) ? `<div class="grid2">${fd.map(f).join('')}</div>` : f(fd)).join('');
  form.innerHTML = `<h3>${title}</h3>${rows}<div class="sheet-actions">
    ${onDelete ? '<button type="button" class="btn danger" data-a="del" style="width:auto">' + delLabel + '</button>' : ''}
    <button type="button" class="btn soft" data-a="cancel">Abbrechen</button>
    <button class="btn pink">${saveLabel}</button></div>`;
  form.onsubmit = async e => {
    e.preventDefault();
    const out = {};
    fields.flat().forEach(fd => {
      const el = form.elements[fd.k];
      let v = fd.type === 'checkbox' ? el.checked : fd.type === 'file' ? el.files[0] || null : el.value.trim();
      if (fd.type === 'number') v = v === '' ? 0 : Number(v.replace(',', '.')) || 0;
      if (fd.type === 'select' && v === 'null') v = null;
      if (fd.type === 'select' && fd.num && v !== null) v = Number(v);
      out[fd.k] = v;
    });
    const btn = form.querySelector('button.pink'); btn.disabled = true; // kein Doppel-Speichern während Uploads
    await act(() => onSave(out));
    btn.disabled = false;
    dlg.close();
  };
  form.onclick = async e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'cancel') dlg.close();
    if (a === 'del' && (!delConfirm || confirm(delConfirm))) { await act(onDelete); dlg.close(); }
  };
  if (dlg.open) dlg.close();
  dlg.showModal();
}
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') $('#sheet').close(); });

// Nur-Lesen-Ansicht im selben Bottom-Sheet. actions: [{label, cls, onClick}]
function infoSheet(title, html, actions = []) {
  const dlg = $('#sheet'), form = $('#sheet-form');
  form.innerHTML = `<h3>${title}</h3><div class="info">${html}</div><div class="sheet-actions">
    ${actions.map((a, i) => `<button type="button" class="btn ${a.cls || 'soft'}" data-i="${i}">${a.label}</button>`).join('')}
    <button type="button" class="btn ${actions.length ? 'soft' : 'pink'}" data-a="close">Schließen</button></div>`;
  form.onsubmit = e => e.preventDefault();
  form.onclick = async e => {
    if (e.target.closest('[data-a=close]')) return dlg.close();
    const b = e.target.closest('[data-i]'); if (b) await act(() => actions[b.dataset.i].onClick());
  };
  if (dlg.open) dlg.close();
  dlg.showModal();
}

/* ============ Laden & Live-Sync ============ */
async function loadAll() {
  // Tabellen aus späteren Erweiterungen dürfen fehlen, bis das SQL in Supabase ausgeführt wurde
  const OPTIONAL = ['contracts', 'ideas', 'recipes', 'vouchers', 'pack_modules', 'pack_items', 'trips', 'trip_items'];
  S.missing = [];
  const safeList = t => db.list(t).catch(e => { if (OPTIONAL.includes(t)) { S.missing.push(t); return []; } throw e; });
  const [hh, mem, ...lists] = await Promise.all([db.household(), db.members(), ...TABLES.map(safeList)]);
  S.household = hh; S.members = mem;
  TABLES.forEach((t, i) => (S[t] = lists[i]));
}
const pending = new Set(); let reloadTimer;
function scheduleReload(t) {
  pending.add(t); clearTimeout(reloadTimer);
  reloadTimer = setTimeout(async () => {
    const ts = [...pending]; pending.clear();
    await act(async () => {
      await Promise.all(ts.map(async x => {
        if (x === 'households') S.household = await db.household();
        else if (x === 'members') S.members = await db.members();
        else S[x] = await db.list(x);
      }));
      renderAll();
    });
  }, 120);
}
const seenThanks = new Set();
let myTeamAt = 0; // Zeitpunkt des letzten eigenen Teamwork-Eintrags
function onChange(t, p) {
  // Pinnwand: Pfoten und neue Ideen der anderen Maus kurz melden (Vergleich mit dem Stand vor dem Neuladen)
  if (t === 'ideas' && p?.new && S.me) {
    const old = S.ideas.find(x => x.id === p.new.id);
    if (p.eventType === 'UPDATE' && old && (p.new.paws || []).includes(other()) && !(old.paws || []).includes(other()))
      toast(`🐾 ${NAME(other())} setzt eine Pfote auf „${p.new.title}“`, DUR.important);
    if (p.eventType === 'INSERT' && p.new.created_by && p.new.created_by !== S.me)
      toast(`💡 Neue Idee von ${NAME(p.new.created_by)}: „${p.new.title}“`, DUR.important);
  }
  scheduleReload(t);
  if (t !== 'task_log' || !p?.new) return;
  const l = p.new;
  // Teamwork: zwei Einträge kommen an; gemeldet wird nur der eigene Anteil ("+7 🧀 für dich")
  // (ausgenommen die eigenen Einträge kurz nach eigenem Abhaken)
  const teamMine = l.together && l.by_who === S.me && l.kind === 'task' && Date.now() - myTeamAt > 5000;
  if (p.eventType === 'INSERT' && l.kind === 'task' && (teamMine || (l.by_who !== S.me && !l.together))) {
    const src = S.tasks.find(t => t.id === l.task_id), nx = src && nextTask(src);
    const mine = nx && (nx.assignee === S.me || nx.assignee === 'b');
    showPush((teamMine ? teamPush(l.task_name, NAME(other()), l.points) : fill(pick(PARTNER), l.task_name, NAME(l.by_who))) + (mine ? `\n👉 Jetzt bist du dran: „${nx.name}“${nx.after_days ? (nx.after_days === 1 ? ' (ab morgen)' : ` (in ${nx.after_days} Tagen)`) : ''}` : ''), teamMine ? null : l);
  }
  if (p.eventType === 'UPDATE' && l.thanked && l.by_who === S.me && !seenThanks.has(l.id)) {
    seenThanks.add(l.id);
    toast(pick(TOAST.gotThanks).replace('{n}', NAME(other())), DUR.important);
  }
}

/* ============ Start / Login ============ */
let obWho = null, obMode = 'new', loginMode = 'in';
function showAuth(step, msg) {
  $('#main').hidden = true; $('#auth').hidden = false;
  ['login', 'onboard'].forEach(s => ($('#f-' + s).hidden = s !== step));
  $('#auth-sub').textContent = msg || 'Willkommen im Mausbau 🐾';
  $('#auth-err').hidden = true;
}
const authErr = m => { $('#auth-err').textContent = m; $('#auth-err').hidden = false; };

async function route() {
  const session = await db.session();
  if (!session) return showAuth('login');
  const member = await db.membership();
  if (!member) return showAuth('onboard', 'Fast geschafft! Noch kurz einrichten.');
  S.me = member.who;
  await startApp();
}

$('#login-mode').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; loginMode = b.dataset.m;
  $$('#login-mode button').forEach(x => x.classList.toggle('on', x === b));
  $('#password').autocomplete = loginMode === 'up' ? 'new-password' : 'current-password';
  $('#login-btn').textContent = loginMode === 'up' ? 'Konto anlegen 🧀' : 'Rein in den Mausbau 🐭';
};
const AUTH_ERR = {
  'Invalid login credentials': 'E-Mail oder Passwort stimmt nicht.',
  'Email not confirmed': 'Bitte erst den Bestätigungslink in deiner E-Mail anklicken, dann hier anmelden.',
  'User already registered': 'Dieses Konto gibt es schon. Bitte „Anmelden“ wählen.',
};
$('#f-login').addEventListener('submit', async e => {
  e.preventDefault();
  const email = $('#email').value.trim(), pw = $('#password').value;
  const btn = $('#login-btn'); btn.disabled = true;
  try {
    if (loginMode === 'up') {
      const loggedIn = await db.signUp(email, pw);
      if (!loggedIn) {
        showAuth('login', 'Fast! Bestätige kurz den Link in deiner E-Mail und melde dich dann hier an. ✉️');
        $('#login-mode [data-m=in]').click();
        return;
      }
    } else await db.signIn(email, pw);
    await route();
  } catch (err) { authErr(AUTH_ERR[err.message] || err.message); }
  finally { btn.disabled = false; }
});
$('#pickwho').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; obWho = b.dataset.who;
  $$('#pickwho button').forEach(x => x.classList.toggle('on', x === b));
};
$('#ob-mode').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; obMode = b.dataset.m;
  $$('#ob-mode button').forEach(x => x.classList.toggle('on', x === b));
  $('#ob-code').hidden = obMode !== 'join';
};
$('#f-onboard').addEventListener('submit', async e => {
  e.preventDefault();
  if (!obWho) return authErr('Erst aussuchen, welche Maus du bist 🐭');
  const name = obWho === 'p' ? 'Püßmaus' : 'Müßmaus';
  const btn = e.submitter; btn.disabled = true;
  try {
    if (obMode === 'join') await db.joinHousehold($('#invite').value.trim().toUpperCase(), obWho, name);
    else {
      await db.createHousehold(obWho, name);
      for (const [t, rows] of Object.entries(SEED)) await db.insert(t, rows);
      const tasks = await db.list('tasks'), byName = n => tasks.find(t => t.name === n);
      for (const [a, b] of CHAINS) if (byName(a) && byName(b)) await db.update('tasks', byName(a).id, { next_task_id: byName(b).id });
    }
    await route();
  } catch (err) { authErr(err.message); }
  btn.disabled = false;
});

let started = false, awayInfo = null;
async function startApp() {
  await loadAll();
  $('#auth').hidden = true; $('#main').hidden = false;
  S.task_log.filter(l => l.thanked).forEach(l => seenThanks.add(l.id));
  computeAway();
  renderAll();
  // Über "Teilen → Milzmäuse" (Android) geöffnet? Dann Rezept direkt importieren.
  const sp = new URLSearchParams(location.search);
  const shared = [sp.get('url'), sp.get('text'), sp.get('title')].map(findUrl).find(Boolean);
  if (shared) {
    history.replaceState(null, '', location.pathname + (sp.has('demo') ? '?demo' : ''));
    showView('futter'); importFrom(shared);
  }
  if (started) return;
  started = true;
  db.onChange(onChange, S.missing);
  if (DEMO) {
    $('#demo-banner').hidden = false; $('#demo-who').hidden = false;
  } else {
    $('#sync').hidden = false;
    const net = () => $('#sync').classList.toggle('off', !navigator.onLine);
    addEventListener('online', () => { net(); act(async () => { await loadAll(); renderAll(); }); });
    addEventListener('offline', net); net();
  }
  // Handys pausieren Hintergrund-Tabs: beim Zurückkommen frisch laden
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') act(async () => { await loadAll(); renderAll(); });
  });
}
$('#demo-who').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return;
  db.setWho(b.dataset.who); S.me = b.dataset.who; computeAway(); renderAll();
};

/* ============ Rendering ============ */
function renderAll() {
  if (!S.household) return;
  $('#greet').textContent = greeting(NAME(S.me));
  $$('#demo-who button').forEach(x => x.classList.toggle('on', x.dataset.who === S.me));
  renderHeute(); renderTasks(); renderRewards(); renderShop(); renderStock(); renderNotes(); renderContracts(); renderVouchers(); renderPack(); renderDiary(); renderBaby(); renderSettings(); renderIdeas(); renderRecipes();
}

const pointLogs = () => S.task_log.filter(l => l.kind !== 'reward');
const sumPts = (who, from, to = new Date(8.64e15)) =>
  pointLogs().filter(l => l.by_who === who && new Date(l.done_at) >= from && new Date(l.done_at) < to).reduce((a, l) => a + l.points, 0);

function streakOf(who) {
  const days = new Set(S.task_log.filter(l => l.by_who === who && l.kind === 'task').map(l => dayOf(l.done_at)));
  let d = today(); if (!days.has(d)) d = addDays(d, -1);
  let n = 0; while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

function computeAway() {
  const key = 'mm-last-seen-' + S.me;
  const last = store.get(key);
  store.set(key, new Date().toISOString());
  if (!last) { awayInfo = null; return; }
  const logs = S.task_log.filter(l => l.kind === 'task' && l.by_who !== S.me && l.done_at > last);
  awayInfo = logs.length ? logs : null;
}

function renderHeute() {
  const h = S.household, ws = weekStart();
  const p = sumPts('p', ws), m = sumPts('m', ws), goal = h.week_goal || 250, tot = p + m;
  const reached = tot >= goal;
  const redeemed = S.task_log.some(l => l.kind === 'reward' && new Date(l.done_at) >= ws);
  $('#goal').classList.toggle('reached', reached);
  $('#g-sub').textContent = redeemed ? daily(GOAL_REDEEMED) : reached ? daily(GOAL_REACHED) : `Noch ${goal - tot} 🧀 bis zum Ziel · tippen zum Ändern`;
  $('#g-reward').textContent = h.reward;
  $('#g-p').style.width = Math.min(100, p / goal * 100) + '%';
  $('#g-m').style.width = Math.max(0, Math.min(100 - p / goal * 100, m / goal * 100)) + '%';
  $('#g-pv').textContent = p; $('#g-mv').textContent = m; $('#g-goal').textContent = goal;

  const streak = streakOf(S.me);
  $('#s-streak').textContent = (streak >= 3 ? '🔥 ' : '') + streak;
  const doneWeek = S.task_log.filter(l => l.kind === 'task' && new Date(l.done_at) >= ws).length;
  $('#s-week').textContent = doneWeek;
  const lastWs = new Date(ws); lastWs.setDate(lastWs.getDate() - 7);
  const lastSame = new Date(Date.now() - 7 * 864e5);
  const prev = sumPts('p', lastWs, lastSame) + sumPts('m', lastWs, lastSame);
  $('#s-trend').textContent = prev ? `${tot >= prev ? '+' : ''}${Math.round((tot - prev) / prev * 100)}%` : '–';

  const mine = new Set(S.task_log.filter(l => l.by_who === S.me && l.kind === 'task').map(l => dayOf(l.done_at)));
  const td = today();
  $('#streak').innerHTML = DAYS.map((d, i) => {
    const day = new Date(ws); day.setDate(day.getDate() + i); const ds = day.toLocaleDateString('sv-SE');
    const on = mine.has(ds);
    return `<div class="d ${on ? '' : 'off'} ${ds === td ? 'today' : ''}"><svg style="color:${on ? 'var(--pink-strong)' : 'var(--mouse)'};transform:rotate(${i % 2 ? 12 : -12}deg)"><use href="#paw"/></svg><span>${d}</span></div>`;
  }).join('');

  const due = openTasks().filter(t => dueNow(t, td) && (t.assignee === S.me || t.assignee === 'b'));
  $('#due-cnt').textContent = due.length ? `${due.length} für dich` : '';
  $('#today-tasks').innerHTML = due.slice(0, 6).map(taskRow).join('') || `<p class="empty">${empty('today')}</p>`;

  const low = S.stock_items.filter(isLow).length;
  $('#low-hint').innerHTML = low ? `<h2 class="sec">Vorrat</h2><button class="card row" data-go="vorrat" style="width:100%;text-align:left"><span style="font-size:24px">🧺</span><span class="t"><b>${low} ${low === 1 ? 'Artikel wird' : 'Artikel werden'} knapp</b><small>Tippen, um sie auf die Liste zu setzen</small></span><span class="muted">›</span></button>` : '';
  const endSoon = S.shopping_items.filter(s => s.offer && !s.done && s.offer_until && !offerUpcoming(s) && [0, 1].includes(daysBetween(today(), s.offer_until)));
  $('#offer-hint').innerHTML = endSoon.length ? `<button class="card row" data-go="liste" style="width:100%;text-align:left;margin-top:8px;background:var(--cheese-soft);border:0"><span style="font-size:24px">🏷️</span><span class="t" style="white-space:normal"><b style="white-space:normal">${endSoon.length === 1 ? `Angebot „${esc(endSoon[0].name)}“ (${esc(endSoon[0].shop || '')}) endet` : `${endSoon.length} Angebote enden`} ${endSoon.every(s => s.offer_until === today()) ? 'heute' : 'bald'}</b><small>${esc([...new Set(endSoon.map(s => s.shop).filter(Boolean))].join(', '))} – schnell zuschnappen, Mäuse!</small></span><span class="muted">›</span></button>` : '';

  if (awayInfo) {
    const pts = awayInfo.reduce((a, l) => a + l.points, 0), who = NAME(awayInfo[0].by_who);
    const names = awayInfo.slice(0, 3).map(l => '„' + esc(l.task_name) + '“').join(', ') + (awayInfo.length > 3 ? ' …' : '');
    $('#away').innerHTML = `<h2 class="sec">Während du weg warst</h2><div class="card away"><b>${esc(who)} hat ${awayInfo.length} ${awayInfo.length === 1 ? 'Aufgabe' : 'Aufgaben'} erledigt (+${pts} 🧀)</b><p class="small" style="margin:4px 0 12px;font-weight:700">${names}. ${daily(AWAY, 'away')}</p><div class="row"><button class="btn pink" id="away-thx">💛 Danke-Pfote</button><button class="btn soft" id="away-x" style="width:auto">OK</button></div></div>`;
  } else $('#away').innerHTML = '';

  const traps = S.contracts.map(c => [c, contractStatus(c)]).filter(([, s]) => s.kind === 'trap').sort((a, b) => a[1].days - b[1].days);
  $('#trap').innerHTML = traps.length ? `<h2 class="sec">Achtung, Mausefalle! 🪤</h2>` + traps.map(([c, s]) => `<button class="card row" data-contract="${c.id}" style="width:100%;text-align:left;background:var(--red-soft);border:0"><span style="font-size:26px">🪤</span><span class="t" style="white-space:normal"><b style="white-space:normal">${esc(c.name)} schnappt ${s.days <= 0 ? 'heute' : s.days === 1 ? 'morgen' : `in ${s.days} Tagen`} zu</b><small>Kündigen/Wechseln bis ${fmtDate(s.deadline)} – tippen für Wechselhilfe</small></span></button>`).join('') : '';

  const vDue = S.vouchers.filter(v => !v.used_at && vDays(v) !== null && vDays(v) >= 0 && vDays(v) <= VOUCHER_SOON).sort((a, b) => vDays(a) - vDays(b));
  $('#voucher-due').innerHTML = vDue.length ? `<h2 class="sec">Gutschein-Alarm 🎟️</h2>` + vDue.map(v => { const d = vDays(v); return `<button class="card row" data-voucher="${v.id}" style="width:100%;text-align:left;background:var(--cheese-soft);border:0;margin-bottom:8px"><span style="font-size:26px">⏳</span><span class="t" style="white-space:normal"><b style="white-space:normal">${esc(v.title)}${v.value ? ' (' + euro(Number(v.value)) + ')' : ''} verfällt ${d === 0 ? 'heute' : d === 1 ? 'morgen' : `in ${d} Tagen`}</b><small>${v.place ? '🗄️ ' + esc(v.place) + ' · ' : ''}schnell einlösen, bevor die Mäuse weg sind!</small></span></button>`; }).join('') : '';

  // Reise in den nächsten 3 Tagen und noch nicht fertig gepackt
  const soonTrips = S.trips.filter(t => t.start_date && daysBetween(td, t.start_date) >= 0 && daysBetween(td, t.start_date) <= 3)
    .map(t => [t, tripItems(t.id)]).filter(([, it]) => !it.length || packedOf(it) < it.length);
  $('#trip-soon').innerHTML = soonTrips.map(([t, it]) => { const d = daysBetween(td, t.start_date); return `<button class="card row" data-trip-go="${t.id}" style="width:100%;text-align:left;margin-top:8px"><span style="font-size:26px">🧳</span><span class="t" style="white-space:normal"><b style="white-space:normal">${esc(t.name)} ${d === 0 ? 'heute' : d === 1 ? 'morgen' : `in ${d} Tagen`}</b><small>${packedOf(it)}/${it.length} eingepackt · ${esc(WHO[t.who])} – tippen zum Packen</small></span><span class="muted">›</span></button>`; }).join('');

  const mem = [[addDays(td, -365), 'Heute vor einem Jahr'], [addDays(td, -30), 'Heute vor einem Monat'], [addDays(td, -7), 'Heute vor einer Woche']]
    .map(([d, l]) => [S.diary.find(x => x.day === d), l]).find(([x]) => x);
  $('#memory').innerHTML = mem ? `<h2 class="sec">${mem[1]} 📖</h2><div class="card memory"><div class="small muted" style="font-weight:800">${fmtDay(mem[0].day)} · ${esc(NAME(mem[0].created_by))}</div><p style="font-weight:800;margin-top:4px">${esc(mem[0].emoji)} ${esc(mem[0].body)}</p></div>` : '';

  const dueDate = h.due_date || '2027-06-15';
  const left = daysBetween(td, dueDate), wLeft = Math.max(0, Math.ceil(left / 7)), ssw = Math.min(40, Math.max(0, 40 - wLeft));
  $('#baby-left').textContent = left > 0 ? `Noch ~${wLeft} Wochen 👶` : 'Mini-Maus ist da (oder gleich)! 🎉';
  $('#baby-date').textContent = parseDay(dueDate).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
  $('#shoes').innerHTML = Array.from({ length: 40 }, (_, i) => `<svg style="color:${i < ssw ? 'var(--pink-strong)' : 'var(--line)'}"><use href="#shoe"/></svg>`).join('');
}
$('#week-done').onclick = () => {
  const ws = weekStart();
  const logs = pointLogs().filter(l => new Date(l.done_at) >= ws).sort((a, b) => b.done_at.localeCompare(a.done_at));
  const days = [...new Set(logs.map(l => dayOf(l.done_at)))];
  const time = iso => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const per = w => logs.filter(l => l.by_who === w && l.kind === 'task').length;
  const html = logs.length
    ? `<p class="small muted" style="font-weight:700;margin-bottom:6px">Püßmaus ${per('p')} · Müßmaus ${per('m')} Aufgaben</p>`
      + days.map(d => {
        const dl = logs.filter(l => dayOf(l.done_at) === d);
        return `<div class="aisle row" style="justify-content:space-between">${d === today() ? 'Heute' : parseDay(d).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'short' })}<span style="color:var(--cheese-deep)">+${dl.reduce((a, l) => a + l.points, 0)} 🧀</span></div>`
          + dl.map(l => `<div class="log"><span class="av ${l.by_who}">${l.by_who === 'p' ? 'P' : 'M'}</span><div class="t"><b>${l.kind === 'bonus' ? '💛 ' : ''}${l.together ? '👫 ' : ''}${esc(l.task_name)}</b></div><time>${time(l.done_at)}</time><span class="pts">+${l.points}</span></div>`).join('');
      }).join('')
    : `<p class="empty">${empty('week')}</p>`;
  infoSheet('Erledigt diese Woche 🧀', html);
};

$('#v-heute').addEventListener('click', async e => {
  if (e.target.closest('#away-x')) { awayInfo = null; renderHeute(); }
  if (e.target.closest('#away-thx')) {
    const logs = awayInfo; awayInfo = null; renderHeute();
    await act(async () => {
      for (const l of logs) await db.update('task_log', l.id, { thanked: true });
      await db.insert('task_log', { task_name: 'Danke-Pfote', points: 2, by_who: logs[0].by_who, kind: 'bonus' });
    });
    toast(pick(TOAST.thanks).replace('{n}', NAME(logs[0].by_who)));
  }
  const go = e.target.closest('[data-go]');
  if (go) { showView('einkauf'); showPane(go.dataset.go); }
});

/* ---------- Aufgaben ---------- */
const openTasks = () => S.tasks.filter(t => !t.done_at).sort((a, b) => a.due.localeCompare(b.due) || b.points - a.points);
const onDemand = t => t.repeat_days === 0; // "bei Bedarf": immer abhakbar, nie fällig/überfällig (z. B. 2. Wäsche-Ladung)
const dueNow = (t, td) => t.due <= td && !onDemand(t);
// Teamwork-Spalten gibt es erst nach supabase/005_*.sql
const hasTogether = () => DEMO || S.tasks.some(t => 'together' in t);
const repeatLabel = n => (n == null ? 'einmalig' : n === 0 ? 'bei Bedarf' : n === 1 ? 'täglich' : n === 7 ? 'wöchentlich' : n === 14 ? 'alle 2 Wochen' : n === 30 ? 'monatlich' : `alle ${n} Tage`);
function dueLabel(t) {
  if (onDemand(t)) return 'jederzeit';
  const d = daysBetween(today(), t.due);
  if (d < 0) return `<span style="color:var(--red)">überfällig seit ${-d} ${-d === 1 ? 'Tag' : 'Tagen'}</span>`;
  return d === 0 ? 'heute' : d === 1 ? 'morgen' : `in ${d} Tagen`;
}
const prevTask = t => S.tasks.find(x => x.next_task_id === t.id);
const nextTask = t => t.next_task_id && S.tasks.find(x => x.id === t.next_task_id);
function chainLabel(t) {
  const p = t.chained && prevTask(t), n = nextTask(t);
  return [p ? `↪ nach „${esc(p.name)}“` : repeatLabel(t.repeat_days), n ? `dann „${esc(n.name)}“` : ''].filter(Boolean).join(' · ');
}
function taskRow(t) {
  const waiting = t.chained && t.done_at;
  return `<div class="task ${waiting ? 'waiting' : ''}" data-task="${t.id}">
    ${waiting ? '<span class="check wait" aria-hidden="true">⏳</span>' : `<button class="check" aria-label="${esc(t.name)} erledigt">${tick}</button>`}
    <div class="t"><b>${esc(t.name)}</b><small>${t.minutes} Min. · ${waiting ? 'wartet' : dueLabel(t)} · ${chainLabel(t)}${t.heavy ? ' · 💪' : ''}${t.together ? ' · 👫 zu zweit' : ''}</small></div>
    <span class="pts">+${t.points} 🧀</span><span class="av ${t.together ? 'z' : t.assignee}">${t.together ? '👫' : t.assignee === 'b' ? '' : t.assignee === 'p' ? 'P' : 'M'}</span>
    <button class="more" data-edit-task="${t.id}" aria-label="Bearbeiten">⋯</button></div>`;
}
let tFilter = 'due';
function renderTasks() {
  const lv = levelOf(sumPts(S.me, new Date(0)));
  $('#lv-name').textContent = lv.name; $('#lv-n').textContent = 'Level ' + lv.n;
  $('#xp').style.width = Math.round(lv.pct * 100) + '%';
  $('#lv-next').innerHTML = lv.next ? `${lv.toNext} 🧀 bis zur Stufe <b>${lv.next}</b>` : 'Höchste Stufe erreicht. Respekt, Hoheit! 👑';

  const ws = weekStart(), td = today();
  const per = DAYS.map((_, i) => {
    const a = new Date(ws); a.setDate(a.getDate() + i); const b = new Date(a); b.setDate(b.getDate() + 1);
    return { p: sumPts('p', a, b), m: sumPts('m', a, b), ds: a.toLocaleDateString('sv-SE') };
  });
  const max = Math.max(20, ...per.map(x => x.p + x.m)), sc = 70 / max;
  if (!per.some(x => x.ds === selDay)) selDay = td;
  $('#week').innerHTML = per.map((x, i) => `<div class="c ${x.ds === td ? 'today' : ''} ${x.ds === selDay ? 'sel' : ''}" data-day="${x.ds}" role="button" tabindex="0" aria-label="${DAYS[i]}: erledigte Aufgaben anzeigen"><div class="stack" style="height:${Math.max(3, (x.p + x.m) * sc)}px"><i style="height:${x.m * sc}px;background:var(--mues)"></i><i style="height:${x.p * sc}px;background:var(--pues)"></i></div><span>${DAYS[i]}</span></div>`).join('');

  renderDayDetail();

  const list = openTasks().filter(t =>
    tFilter === 'all' || (tFilter === 'due' && dueNow(t, td)) || (tFilter === 'me' && (t.assignee === S.me || t.assignee === 'b')) || (tFilter === 'quick' && t.minutes <= 5));
  const overdue = list.some(t => t.due < td && !onDemand(t));
  const waiting = tFilter === 'all' ? S.tasks.filter(t => t.chained && t.done_at) : [];
  // Bei-Bedarf-Aufgaben (z. B. 2. Wäsche-Ladung) unter "Fällig" unten griffbereit
  const extra = tFilter === 'due' ? openTasks().filter(onDemand) : [];
  $('#tasks').innerHTML = (list.concat(waiting).map(taskRow).join('') || `<p class="empty">${tFilter === 'due' ? empty('tasks') : empty('none')}</p>`)
    + (extra.length ? `<div class="aisle" style="padding:10px 14px 2px">Bei Bedarf · z. B. noch eine Ladung 🧺</div>` + extra.map(taskRow).join('') : '')
    + (overdue && tFilter === 'due' ? `<p class="small muted" style="padding:8px 4px">${pick(OVERDUE)}</p>` : '');
}
// Käse pro Tag: angetippter Tag zeigt, was erledigt wurde
let selDay = today();
function renderDayDetail() {
  const logs = pointLogs().filter(l => dayOf(l.done_at) === selDay).sort((a, b) => a.done_at.localeCompare(b.done_at));
  const total = logs.reduce((a, l) => a + l.points, 0);
  const label = selDay === today() ? 'Heute' : parseDay(selDay).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'short' });
  const time = iso => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  $('#day-detail').innerHTML = `<h4>${label}<span>${total ? `+${total} 🧀` : ''}</span></h4>`
    + (logs.map(l => `<div class="log"><span class="av ${l.by_who}">${l.by_who === 'p' ? 'P' : 'M'}</span><div class="t"><b>${l.kind === 'bonus' ? '💛 ' : ''}${l.together ? '👫 ' : ''}${esc(l.task_name)}</b></div><time>${time(l.done_at)}</time><span class="pts">+${l.points}</span></div>`).join('')
      || `<p class="empty">${selDay > today() ? empty('future', selDay) : empty('pastDay', selDay)}</p>`);
}
$('#week').addEventListener('click', e => {
  const c = e.target.closest('[data-day]'); if (!c) return;
  selDay = c.dataset.day;
  $$('#week .c').forEach(x => x.classList.toggle('sel', x === c));
  renderDayDetail();
});
$('#week').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.target.closest('[data-day]')?.click(); } });

$('#t-chips').onclick = e => {
  const c = e.target.closest('.chip'); if (!c) return; tFilter = c.dataset.f;
  $$('#t-chips .chip').forEach(x => x.classList.toggle('on', x === c)); renderTasks();
};

let lastDone = null, prH, puH;
async function completeTask(task, el) {
  crumbs(el);
  el.closest('.task')?.classList.add('done');
  const prev = { due: task.due, done_at: task.done_at };
  const next = task.next_task_id && S.tasks.find(t => t.id === task.next_task_id);
  const prevNext = next && { due: next.due, done_at: next.done_at };
  await act(async () => {
    // Teamwork-Aufgabe: Käse wird geteilt (wer abhakt, bekommt bei ungerader Zahl den Krümel mehr)
    const logs = task.together ? await logTogether(task) : await db.insert('task_log', { task_id: task.id, task_name: task.name, points: task.points, by_who: S.me });
    // Wiederkehrend → neu terminieren; bei Bedarf → bleibt stehen; einmalig oder Folgeaufgabe → ausblenden (Folgeaufgabe wartet auf den nächsten Durchlauf)
    if (!onDemand(task) || task.chained)
      await db.update('tasks', task.id, task.repeat_days && !task.chained ? { due: addDays(today(), task.repeat_days) } : { done_at: new Date().toISOString() });
    if (next) await db.update('tasks', next.id, { done_at: null, due: addDays(today(), next.after_days || 0) });
    lastDone = { task, prev, logs, next, prevNext };
    praise(task, logs);
    if (next) setTimeout(() => toast(`👉 Weiter geht's: „${next.name}“ ist jetzt bei ${next.assignee === 'b' ? 'euch beiden' : NAME(next.assignee)}${next.after_days ? ` (ab ${next.after_days === 1 ? 'morgen' : `in ${next.after_days} Tagen`})` : ''}`, DUR.important), 600);
  });
  scheduleReload('tasks'); scheduleReload('task_log');
}
// Käse aufteilen: 15 → 8 für mich, 7 für die andere Maus
const splitPts = n => [Math.ceil(n / 2), Math.floor(n / 2)];
const teamFlag = () => { myTeamAt = Date.now(); return hasTogether() ? { together: true } : {}; };
async function logTogether(task) {
  const [mine, theirs] = splitPts(task.points), base = { task_id: task.id, task_name: task.name, ...teamFlag() };
  const [a] = await db.insert('task_log', { ...base, points: mine, by_who: S.me });
  const [b] = await db.insert('task_log', { ...base, points: theirs, by_who: other() });
  return [a, b];
}
function praise(task, logs) {
  const team = logs.length > 1;
  const [emo, h, txt] = team ? pick(PRAISE_TEAM) : pick(task.points >= 20 ? PRAISE_BIG.concat(PRAISE) : PRAISE);
  $('#pr-emo').textContent = emo; $('#pr-h').textContent = h;
  $('#pr-t').textContent = fill(txt, task.name, NAME(S.me)).replaceAll('{du}', NAME(other()));
  $('#pr-p').textContent = team ? `+${logs[0].points} 🧀 für dich · +${logs[1].points} 🧀 für ${NAME(other())}` : `+${task.points} 🧀 fürs Wochenziel`;
  $('#pr-pair').hidden = team || !lastDone || task.points < 2;
  const p = $('#praise'); p.classList.add('show');
  clearTimeout(prH); prH = setTimeout(() => p.classList.remove('show'), DUR.praise);
  if (DEMO) { // Vorschau, was die andere Maus sieht
    clearTimeout(puH);
    const nx = nextTask(task), forOther = nx && (nx.assignee === other() || nx.assignee === 'b');
    const text = team ? teamPush(task.name, NAME(S.me), logs[1].points) : fill(pick(PARTNER), task.name, NAME(S.me));
    puH = setTimeout(() => showPush(text + (forOther ? `\n👉 Jetzt bist du dran: „${nx.name}“` : ''), team ? null : logs[0], `So sieht's bei ${NAME(other())} aus`), 1500);
  }
}
const teamPush = (t, who, pts) => fill(pick(PARTNER_TEAM), t, who).replaceAll('{p}', pts);
$('#praise').addEventListener('click', async e => {
  if (e.target.closest('#pr-undo') && lastDone) {
    const { task, prev, logs, next, prevNext } = lastDone; lastDone = null;
    $('#praise').classList.remove('show'); $('#push').classList.remove('show'); clearTimeout(puH);
    await act(async () => {
      for (const l of logs) await db.remove('task_log', l.id);
      await db.update('tasks', task.id, prev);
      if (next) await db.update('tasks', next.id, prevNext);
    });
    toast(pick(TOAST.undo));
    return;
  }
  // Nachträglich als Teamwork eintragen: eigener Eintrag wird halbiert, die andere Maus bekommt den Rest
  if (e.target.closest('#pr-pair') && lastDone && lastDone.logs.length === 1) {
    const { task } = lastDone, [mine] = lastDone.logs, [a, b] = splitPts(mine.points);
    clearTimeout(puH); $('#push').classList.remove('show');
    await act(async () => {
      await db.update('task_log', mine.id, { points: a, ...teamFlag() });
      const [l2] = await db.insert('task_log', { task_id: mine.task_id, task_name: mine.task_name, points: b, by_who: other(), ...teamFlag() });
      lastDone.logs = [{ ...mine, points: a }, l2];
      praise(task, lastDone.logs);
    });
    return;
  }
  $('#praise').classList.remove('show');
});

let pushLog = null;
function showPush(text, log, label) {
  pushLog = log;
  $('#pu-thx').hidden = !log; // Teamwork-Meldung: kein Danke an sich selbst
  $('#pu-t').textContent = text;
  $('#pu-label').hidden = !label; $('#pu-label').textContent = label || '';
  $('#push').classList.add('show');
  clearTimeout(showPush._h); showPush._h = setTimeout(() => $('#push').classList.remove('show'), DUR.push);
}
$('#pu-x').onclick = () => $('#push').classList.remove('show');
$('#pu-thx').onclick = async () => {
  $('#push').classList.remove('show');
  const l = pushLog; if (!l) return;
  await act(async () => {
    await db.update('task_log', l.id, { thanked: true });
    await db.insert('task_log', { task_name: 'Danke-Pfote', points: 2, by_who: l.by_who, kind: 'bonus' });
  });
  if (!DEMO) toast(`💛 Danke-Pfote verschickt (+2 🧀 für ${NAME(l.by_who)})`);
};

const TASK_FIELDS = [
  { k: 'name', label: 'Aufgabe', req: true, ph: 'z. B. Fenster putzen' },
  [{ k: 'points', label: 'Käse 🧀', type: 'select', num: true, options: [5, 10, 15, 20, 30, 50].map(n => [n, n + ' 🧀']), def: 10 },
   { k: 'minutes', label: 'Minuten', type: 'number', def: 10 }],
  [{ k: 'assignee', label: 'Wer?', type: 'select', options: [['b', 'Beide'], ['p', 'Püßmaus'], ['m', 'Müßmaus']], def: 'b' },
   { k: 'repeat_days', label: 'Wiederholen', type: 'select', num: true, options: [['null', 'einmalig'], [0, 'bei Bedarf (nie überfällig)'], [1, 'täglich'], [2, 'alle 2 Tage'], [3, 'alle 3 Tage'], [4, 'alle 4 Tage'], [7, 'wöchentlich'], [14, 'alle 2 Wochen'], [30, 'monatlich']], def: 'null' }],
  { k: 'due', label: 'Nächstes Mal fällig', type: 'date' },
  { k: 'heavy', label: '💪 Schwer oder mit Putzchemie<small>Geht während der Schwangerschaft automatisch an Püßmaus</small>', type: 'checkbox' },
];
// Formular inkl. Folgeaufgabe; t = bestehende Aufgabe (oder undefined bei neu)
function taskFields(t) {
  const others = S.tasks.filter(x => x.id !== t?.id).sort((a, b) => a.name.localeCompare(b.name));
  const f = [...TASK_FIELDS];
  if (hasTogether()) f.push({ k: 'together', label: '👫 Machen wir zu zweit<small>Der Käse wird automatisch zwischen euch aufgeteilt</small>', type: 'checkbox' });
  f.push({ k: 'next_task_id', label: 'Danach folgt (optional)', type: 'select', options: [['null', '— nichts —'], ...others.map(x => [x.id, x.name])] });
  if (t?.chained) f.push({ k: 'after_days', label: 'Fällig nach dem Vorgänger', type: 'select', num: true, options: [[0, 'sofort'], [1, '1 Tag später'], [2, '2 Tage später'], [3, '3 Tage später']] });
  return f;
}
const taskSave = vals => ({ ...vals, assignee: vals.heavy ? 'p' : vals.assignee, minutes: Math.round(vals.minutes) || 5 });
// Folgeaufgaben-Verknüpfung pflegen: neue Folgeaufgabe wartet ab jetzt auf ihren Vorgänger,
// eine nicht mehr verknüpfte wird wieder zur normalen Aufgabe.
async function relink(taskId, oldNext, newNext) {
  if (newNext && newNext !== oldNext) {
    const n = S.tasks.find(x => x.id === newNext);
    await db.update('tasks', newNext, { chained: true, repeat_days: null, ...(n && !n.done_at ? { done_at: new Date().toISOString() } : {}) });
  }
  if (oldNext && oldNext !== newNext && !S.tasks.some(x => x.id !== taskId && x.next_task_id === oldNext)) {
    await db.update('tasks', oldNext, { chained: false, done_at: null, due: today() });
  }
}
$('#add-task').onclick = () => sheet({
  title: 'Neue Aufgabe', fields: taskFields(), values: { due: today(), next_task_id: 'null' }, saveLabel: 'Anlegen',
  onSave: async v => { const [t] = await db.insert('tasks', taskSave(v)); await relink(t.id, null, v.next_task_id); },
});
document.addEventListener('click', e => {
  const chk = e.target.closest('.task .check');
  if (chk) {
    const id = chk.closest('.task').dataset.task;
    const task = S.tasks.find(t => t.id === id);
    if (task && !chk.closest('.task').classList.contains('done')) completeTask(task, chk);
    return;
  }
  const ed = e.target.closest('[data-edit-task]');
  if (ed) {
    const t = S.tasks.find(x => x.id === ed.dataset.editTask);
    sheet({
      title: 'Aufgabe bearbeiten', fields: taskFields(t), values: { ...t, repeat_days: t.repeat_days ?? 'null', next_task_id: t.next_task_id ?? 'null' },
      onSave: async v => {
        const patch = taskSave(v);
        if (t.chained) patch.repeat_days = null; // Folgeaufgaben wiederholen sich über ihren Vorgänger
        await db.update('tasks', t.id, patch); await relink(t.id, t.next_task_id, v.next_task_id);
      },
      onDelete: async () => {
        const p = prevTask(t); await db.remove('tasks', t.id);
        if (p) await db.update('tasks', p.id, { next_task_id: null });
      },
    });
  }
});

/* ---------- Käseladen ---------- */
function renderRewards() {
  const cur = S.household.reward;
  $('#rewards').innerHTML = S.rewards.slice().sort((a, b) => a.cost - b.cost).map(r => {
    const on = cur === `${r.emoji} ${r.name}`;
    return `<div class="contract" data-reward="${r.id}" style="cursor:pointer"><span style="font-size:24px;width:32px;text-align:center">${esc(r.emoji)}</span><div class="t"><b>${esc(r.name)}</b><small>${r.cost} 🧀${r.redeemed_count ? ` · schon ${r.redeemed_count}× eingelöst` : ''}</small></div>${on ? '<span class="tag cheese">Wochenziel</span>' : ''}<button class="more" data-edit-reward="${r.id}" aria-label="Bearbeiten">⋯</button></div>`;
  }).join('') || `<p class="empty">${empty('rewards')}</p>`;
}
const REWARD_FIELDS = [[{ k: 'emoji', label: 'Emoji', max: 4, def: '🎁' }, { k: 'cost', label: 'Kosten 🧀', type: 'number', def: 250 }], { k: 'name', label: 'Belohnung', req: true, ph: 'z. B. Kinoabend' }];
$('#add-reward').onclick = () => sheet({ title: 'Neue Belohnung', fields: REWARD_FIELDS, saveLabel: 'Anlegen', onSave: v => db.insert('rewards', v) });
$('#rewards').onclick = e => {
  const ed = e.target.closest('[data-edit-reward]');
  if (ed) {
    const r = S.rewards.find(x => x.id === ed.dataset.editReward);
    return sheet({ title: 'Belohnung bearbeiten', fields: REWARD_FIELDS, values: r, onSave: v => db.update('rewards', r.id, v), onDelete: () => db.remove('rewards', r.id) });
  }
  const row = e.target.closest('[data-reward]'); if (!row) return;
  const r = S.rewards.find(x => x.id === row.dataset.reward);
  act(() => db.updateHousehold(S.household.id, { week_goal: r.cost, reward: `${r.emoji} ${r.name}` }));
  toast(pick(TOAST.goal).replace('{r}', `${r.emoji} ${r.name}`));
};
$('#goal').onclick = async () => {
  const ws = weekStart(), h = S.household;
  const reached = sumPts('p', ws) + sumPts('m', ws) >= h.week_goal;
  const redeemed = S.task_log.some(l => l.kind === 'reward' && new Date(l.done_at) >= ws);
  if (reached && !redeemed) {
    if (!confirm(`${h.reward} einlösen? 🎉`)) return;
    await act(async () => {
      await db.insert('task_log', { task_name: h.reward, points: 0, by_who: S.me, kind: 'reward' });
      const r = S.rewards.find(x => `${x.emoji} ${x.name}` === h.reward);
      if (r) await db.update('rewards', r.id, { redeemed_count: r.redeemed_count + 1 });
    });
    toast(pick(TOAST.redeemed), DUR.important);
    return;
  }
  showView('aufgaben');
  setTimeout(() => $('#rewards').scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
};

/* ---------- Einkauf ---------- */
const nameMatch = (itemName, stockName) => {
  const a = itemName.toLowerCase(), b = stockName.toLowerCase();
  return a.startsWith(b) || (a.length >= 3 && b.startsWith(a));
};
const onList = name => S.shopping_items.some(x => !x.done && nameMatch(x.name, name));
/* Angebote: Einträge mit offer=true, Laden (shop) und Zeitraum. Abgelaufene fliegen aus der Liste in „Verpasst“. */
const STORES = ['Aldi', 'Edeka', 'Rewe', 'Lidl', 'Kaufland', 'Netto', 'Penny', 'dm', 'Rossmann'];
const fmtWd = s => parseDay(s).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' });
const offerExpired = s => s.offer && s.offer_until && s.offer_until < today();
const offerUpcoming = s => s.offer && s.offer_from && s.offer_from > today();
function offerTag(s) {
  const price = s.offer_price ? ' ' + euro(Number(s.offer_price)) : '';
  const left = s.offer_until ? daysBetween(today(), s.offer_until) : null;
  const when = offerUpcoming(s) ? `ab ${fmtWd(s.offer_from)}` : left === null ? '' : left === 0 ? 'nur heute!' : left === 1 ? 'bis morgen' : `bis ${fmtWd(s.offer_until)}`;
  const cls = offerUpcoming(s) ? '' : left !== null && left <= 1 ? 'red' : 'cheese';
  return `<span class="tag ${cls}" style="flex:none">🏷️ ${esc(s.shop || 'Angebot')}${price}</span>${when ? `<small class="offer-when">${when}</small>` : ''}`;
}
let shopStore = store.get('mm-store') || 'all';
function renderShop() {
  const all = S.shopping_items.filter(s => !s.done), got = S.shopping_items.filter(s => s.done);
  const missed = all.filter(offerExpired);
  const live = all.filter(s => !offerExpired(s));
  const stores = [...new Set(live.filter(s => s.offer && s.shop).map(s => s.shop))].sort();
  if (shopStore !== 'all' && !stores.includes(shopStore)) shopStore = 'all';
  $('#shop-store').hidden = !stores.length;
  $('#shop-store').innerHTML = stores.length ? [['all', 'Überall'], ...stores.map(x => [x, '🏪 ' + x])].map(([k, l]) => `<button class="chip ${k === shopStore ? 'on' : ''}" data-store="${esc(k)}">${esc(l)}</button>`).join('') : '';
  // Im Laden: normale Artikel + Angebote genau dieses Ladens. Andere Angebote nur als Hinweis.
  const here = s => shopStore === 'all' || !s.offer || s.shop === shopStore || !s.shop;
  const open = live.filter(here), elsewhere = live.filter(s => !here(s));
  const row = s => {
    const sub = [s.qty, s.offer ? '' : s.source].filter(Boolean).map(esc).join(' · ');
    return `<div class="item ${s.done ? 'done' : ''} ${s.offer ? 'offer' : ''} ${offerUpcoming(s) ? 'later' : ''}" data-item="${s.id}"><button class="check" aria-label="${esc(s.name)} abhaken">${tick}</button><div class="t"><b>${esc(s.name)}</b>${sub ? `<small>${sub}</small>` : ''}</div>${s.offer && !s.done ? `<div class="offer-meta">${offerTag(s)}</div>` : ''}<button class="more" data-edit-item="${s.id}" aria-label="Bearbeiten">⋯</button></div>`;
  };
  const aisles = AISLES.filter(a => open.some(s => s.aisle === a)).concat([...new Set(open.map(s => s.aisle))].filter(a => !AISLES.includes(a)));
  const byAisle = a => open.filter(s => s.aisle === a).sort((x, y) => offerUpcoming(x) - offerUpcoming(y));
  const otherShops = [...new Set(elsewhere.map(s => s.shop))];
  $('#shop').innerHTML = (open.length ? aisles.map(a => `<div class="aisle">${esc(a)}</div><div class="card flush">${byAisle(a).map(row).join('')}</div>`).join('') : `<p class="empty" style="margin-top:16px">${empty('shop')}</p>`)
    + (elsewhere.length ? `<p class="small muted" style="margin:10px 4px">🏷️ ${elsewhere.length} ${elsewhere.length === 1 ? 'Angebot' : 'Angebote'} bei ${otherShops.map(esc).join(', ')} ausgeblendet – <button class="link" data-store="all">alle zeigen</button></p>` : '')
    + (missed.length ? `<div class="aisle row" style="justify-content:space-between">⌛ Angebot verpasst (${missed.length})<button class="link" id="clear-missed">Weg damit</button></div><div class="card flush" style="opacity:.6">${missed.map(s => `<div class="item" data-missed="${s.id}"><div class="t" style="margin-left:6px"><b>${esc(s.name)}</b><small>${esc(s.shop || '')} · lief bis ${fmtWd(s.offer_until)}</small></div><button class="link" data-keep="${s.id}" style="flex:none">trotzdem kaufen</button></div>`).join('')}</div>` : '')
    + (got.length ? `<div class="aisle row" style="justify-content:space-between">✅ Im Korb (${got.length})<button class="link" id="clear-done">Korb leeren</button></div><div class="card flush" style="opacity:.7">${got.map(row).join('')}</div>` : '');
  const n = live.length;
  $('#shop-cnt').textContent = n ? `${n} offen` : '';
  $('#shop-dot').hidden = !n; $('#shop-dot').textContent = n;
}
const OFFER_FIELDS = [
  { k: 'name', label: 'Was gibt’s günstig?', req: true, ph: 'z. B. Lachsfilet, Kaffee, Windeln' },
  [{ k: 'shop', label: 'Wo?', req: true, list: STORES, ph: 'z. B. Aldi' },
   { k: 'offer_price', label: 'Preis € (optional)', type: 'number' }],
  [{ k: 'offer_from', label: 'Gültig ab', type: 'date' },
   { k: 'offer_until', label: 'Gültig bis', type: 'date', req: true }],
  { k: 'qty', label: 'Menge (optional)', ph: 'z. B. 2 Packungen' },
];
// Prospekt kommt sonntags: Angebote gelten meist Mo–Sa der neuen Woche
function offerDefaults() {
  const from = new Date().getDay() === 0 ? addDays(today(), 1) : today();
  const until = addDays(from, (6 - parseDay(from).getDay() + 7) % 7);
  return { offer_from: from, offer_until: until };
}
const cleanOffer = v => ({ ...v, shop: v.shop.trim(), offer_price: Number(v.offer_price) > 0 ? v.offer_price : null, offer_from: v.offer_from || null, offer_until: v.offer_until || null });
const offerErr = e => { if (/offer|shop|column/i.test(e.message || '')) throw new Error('Für Angebote erst supabase/008_angebote.sql in Supabase ausführen.'); throw e; };
function newOffer(prev = {}) {
  sheet({
    title: '🏷️ Angebot eintragen',
    fields: [...OFFER_FIELDS, { k: 'more', label: 'Danach gleich das nächste (gleicher Laden & Zeitraum)', type: 'checkbox' }],
    values: { ...offerDefaults(), more: store.get('mm-offer-more') === '1', ...prev },
    saveLabel: 'Auf die Liste',
    onSave: async ({ more, ...v }) => {
      store.set('mm-offer-more', more ? '1' : '0');
      const n = parseFloat(String(v.qty).replace(',', '.'));
      await db.insert('shopping_items', { ...cleanOffer(v), offer: true, add_qty: n > 0 ? n : 1, aisle: guessAisle(v.name), created_by: S.me }).catch(offerErr);
      toast(`🏷️ ${v.name} – Schnäppchen gemerkt!`);
      if (more) setTimeout(() => newOffer({ shop: v.shop, offer_from: v.offer_from, offer_until: v.offer_until, more: true }), 50);
    },
  });
}
$('#add-offer').onclick = () => newOffer();
$('#shop-store').onclick = e => {
  const c = e.target.closest('[data-store]'); if (!c) return;
  shopStore = c.dataset.store; store.set('mm-store', shopStore); renderShop();
};
$('#f-shop').onsubmit = e => {
  e.preventDefault();
  const v = $('#shop-in').value.trim(); if (!v) return;
  const [name, ...rest] = v.split(','); const qty = rest.join(',').trim();
  const n = parseFloat(qty.replace(',', '.'));
  $('#shop-in').value = '';
  act(() => db.insert('shopping_items', { name: name.trim(), qty, add_qty: n > 0 ? n : 1, aisle: guessAisle(name), created_by: S.me }));
};
$('#shop').onclick = async e => {
  if (e.target.closest('#clear-done')) {
    const done = S.shopping_items.filter(s => s.done);
    return act(async () => { for (const s of done) await db.remove('shopping_items', s.id); });
  }
  if (e.target.closest('#clear-missed')) {
    const gone = S.shopping_items.filter(s => !s.done && offerExpired(s));
    return act(async () => { for (const s of gone) await db.remove('shopping_items', s.id); });
  }
  const st = e.target.closest('[data-store]');
  if (st) { shopStore = 'all'; store.set('mm-store', 'all'); return renderShop(); }
  const keep = e.target.closest('[data-keep]'); // verpasstes Angebot wird ein normaler Artikel
  if (keep) return act(() => db.update('shopping_items', keep.dataset.keep, { offer: false, offer_price: null, offer_from: null, offer_until: null }));
  const ed = e.target.closest('[data-edit-item]');
  if (ed) {
    const s = S.shopping_items.find(x => x.id === ed.dataset.editItem);
    if (s.offer) return sheet({
      title: '🏷️ Angebot bearbeiten', fields: OFFER_FIELDS, values: { ...s, offer_price: s.offer_price ?? '' },
      onSave: v => db.update('shopping_items', s.id, cleanOffer(v)), onDelete: () => db.remove('shopping_items', s.id),
    });
    return sheet({
      title: 'Artikel bearbeiten',
      fields: [{ k: 'name', label: 'Artikel', req: true }, { k: 'qty', label: 'Menge' }, { k: 'aisle', label: 'Gang', type: 'select', options: AISLES.map(a => [a, a]) }],
      values: s, onSave: v => db.update('shopping_items', s.id, v), onDelete: () => db.remove('shopping_items', s.id),
    });
  }
  const it = e.target.closest('.item'); if (!it) return;
  const s = S.shopping_items.find(x => x.id === it.dataset.item); if (!s) return;
  const done = !s.done;
  it.classList.toggle('done', done);
  await act(async () => {
    await db.update('shopping_items', s.id, { done, done_at: done ? new Date().toISOString() : null });
    const st = S.stock_items.find(x => nameMatch(s.name, x.name));
    if (st) {
      const q = Math.max(0, Number(st.qty) + (done ? 1 : -1) * Number(s.add_qty || 1));
      await db.update('stock_items', st.id, { qty: q });
      if (done) toast(`🧺 ${st.name} → Vorrat (${q} ${st.unit})`);
    }
  });
  if (done && !S.shopping_items.some(x => !x.done && x.id !== s.id)) toast(pick(TOAST.cartDone));
};

/* ---------- Vorrat ---------- */
const isLow = s => Number(s.qty) < Number(s.min_qty);
const AREAS = ['Kühlschrank', 'Tiefkühler', 'Trockenware', 'Konserven', 'Drogerie', 'Vorrat'];
function renderStock() {
  const low = S.stock_items.filter(isLow);
  $('#low-cnt').textContent = low.length ? `${low.length} Artikel` : '';
  $('#low').innerHTML = low.length
    ? low.map(s => {
        const on = onList(s.name);
        return `<div class="stock"><div class="t"><b>${esc(s.name)}</b><small>noch ${s.qty} ${esc(s.unit)} · Ziel ${s.min_qty}</small></div><span class="tag ${Number(s.qty) ? 'cheese' : 'red'}">${Number(s.qty) ? 'knapp' : 'leer'}</span><button class="mini ${on ? 'in' : ''}" data-buy="${s.id}" aria-label="Auf die Einkaufsliste">${on ? '✓' : '🛒'}</button></div>`;
      }).join('') + (low.some(s => !onList(s.name)) ? '<button class="btn" id="buy-all" style="margin-top:10px">🛒 Alles Knappe auf die Liste</button>' : '')
    : `<p class="empty">${empty('stockOk')}</p>`;
  const has = n => S.stock_items.some(s => s.name.toLowerCase() === n.toLowerCase() && Number(s.qty) > 0);
  // Eigene Rezepte aus der Rezeptbox + feste Ideen; sortiert nach "am wenigsten fehlt"
  const fromBox = S.recipes.map(r => {
    const chk = checkAgainstStock(r.ingredients.map(parseLine), S.stock_items).filter(x => x.status !== 'grund');
    return { e: '🍳', n: esc(r.title), p: estimate(r.ingredients.map(parseLine), r.servings).protein, need: chk.map(x => x.key), miss: chk.filter(x => x.status === 'fehlt').map(x => esc(x.key)), rid: r.id };
  });
  const fixed = DISHES.map(d => ({ ...d, miss: d.need.filter(x => !has(x)) }));
  $('#cookable').innerHTML = fromBox.concat(fixed)
    .sort((a, b) => a.miss.length / a.need.length - b.miss.length / b.need.length)
    .slice(0, 8)
    .map(d => `<div class="cook" ${d.rid ? `data-recipe="${d.rid}" style="cursor:pointer"` : ''}><span class="e">${d.e}</span><div class="t"><b>${d.n}</b><small>${d.miss.length ? 'fehlt: ' + d.miss.slice(0, 4).join(', ') + (d.miss.length > 4 ? ' …' : '') : 'alles da, sofort kochbar'} · ≈ ${d.p} g Eiweiß</small></div><span class="tag ${d.miss.length ? 'cheese' : 'green'}">${d.miss.length ? (d.need.length - d.miss.length) + '/' + d.need.length : '✅'}</span></div>`).join('');
  const groups = AREAS.filter(a => S.stock_items.some(s => s.area === a)).concat([...new Set(S.stock_items.map(s => s.area))].filter(a => !AREAS.includes(a)));
  $('#stock').innerHTML = groups.map(g => `<div class="aisle">${esc(g)}</div><div class="card flush">${S.stock_items.filter(s => s.area === g).sort((a, b) => a.name.localeCompare(b.name)).map(s => `<div class="stock"><button class="t" data-edit-stock="${s.id}" style="text-align:left"><b>${esc(s.name)}</b><small>${esc(s.unit)} · Ziel ${s.min_qty}</small></button>${isLow(s) ? `<span class="tag ${Number(s.qty) ? 'cheese' : 'red'}">${Number(s.qty) ? 'knapp' : 'leer'}</span>` : ''}<div class="step"><button data-d="-1" data-s="${s.id}" aria-label="weniger">−</button><b>${s.qty}</b><button data-d="1" data-s="${s.id}" aria-label="mehr">+</button></div></div>`).join('')}</div>`).join('')
    || `<p class="empty">${empty('stock')}</p>`;
}
const STOCK_FIELDS = [{ k: 'name', label: 'Produkt', req: true, ph: 'z. B. Haferflocken' }, [{ k: 'qty', label: 'Bestand', type: 'number', def: 1 }, { k: 'min_qty', label: 'Mindestens', type: 'number', def: 1 }], [{ k: 'unit', label: 'Einheit', def: 'Stk.', ph: 'Pck., Dosen …' }, { k: 'area', label: 'Wo?', type: 'select', options: AREAS.map(a => [a, a]), def: 'Vorrat' }]];
$('#add-stock').onclick = () => sheet({ title: 'Neu in den Vorrat', fields: STOCK_FIELDS, saveLabel: 'Anlegen', onSave: v => db.insert('stock_items', v) });
const addLowToList = s => db.insert('shopping_items', { name: s.name, qty: `${Number(s.min_qty) - Number(s.qty)} ${s.unit}`, add_qty: Number(s.min_qty) - Number(s.qty), aisle: guessAisle(s.name), source: 'aus dem Vorrat', created_by: S.me });
$('#p-vorrat').onclick = async e => {
  const st = e.target.closest('[data-s]');
  if (st) {
    const s = S.stock_items.find(x => x.id === st.dataset.s);
    s.qty = Math.max(0, Number(s.qty) + Number(st.dataset.d)); renderStock();
    return act(() => db.update('stock_items', s.id, { qty: s.qty }));
  }
  const ed = e.target.closest('[data-edit-stock]');
  if (ed) {
    const s = S.stock_items.find(x => x.id === ed.dataset.editStock);
    return sheet({ title: 'Vorrat bearbeiten', fields: STOCK_FIELDS, values: s, onSave: v => db.update('stock_items', s.id, v), onDelete: () => db.remove('stock_items', s.id) });
  }
  const b = e.target.closest('[data-buy]');
  if (b) {
    const s = S.stock_items.find(x => x.id === b.dataset.buy);
    if (onList(s.name)) return toast(pick(TOAST.onList));
    await act(() => addLowToList(s)); return toast(`„${s.name}“ steht auf der Liste 🛒`);
  }
  if (e.target.closest('#buy-all')) {
    const todo = S.stock_items.filter(isLow).filter(s => !onList(s.name));
    await act(async () => { for (const s of todo) await addLowToList(s); });
    toast(`${todo.length} Artikel auf die Liste gesetzt 🛒`);
  }
};
function showPane(p) {
  $$('#seg button').forEach(x => x.classList.toggle('on', x.dataset.p === p));
  $$('#v-einkauf .pane').forEach(x => x.classList.toggle('on', x.id === 'p-' + p));
}
$('#seg').onclick = e => { const b = e.target.closest('button'); if (b) showPane(b.dataset.p); };

/* ---------- Verträge ---------- */
const OWNER = { g: 'Gemeinsam', p: 'Püßmaus', m: 'Müßmaus' };
const euro = n => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
let cFilter = 'all';
function renderContracts() {
  if (S.missing?.includes('contracts')) {
    $('#contract-sum').innerHTML = '<p class="small" style="font-weight:700">🛠️ Für die Verträge muss einmalig <b>supabase/002_vertraege.sql</b> im Supabase SQL Editor ausgeführt werden. Danach die App neu laden.</p>';
    $('#contracts').innerHTML = ''; $('#c-chips').hidden = true; $('#add-contract').hidden = true; return;
  }
  $('#c-chips').hidden = false; $('#add-contract').hidden = false;
  const list = S.contracts.filter(c => cFilter === 'all' || c.owner === cFilter)
    .map(c => [c, contractStatus(c)]).sort((a, b) => (a[1].days ?? 1e9) - (b[1].days ?? 1e9) || a[0].name.localeCompare(b[0].name));
  const sum = list.reduce((a, [c]) => a + monthly(c), 0);
  const existing = new Set(S.contracts.map(c => c.name.toLowerCase()));
  const quick = QUICK.filter(([, n]) => !existing.has(n.toLowerCase()));
  $('#contract-sum').innerHTML = `<div class="row"><span class="t"><b>Fixkosten ${cFilter === 'all' ? 'gesamt' : OWNER[cFilter]}</b><small>${list.length} ${list.length === 1 ? 'Vertrag' : 'Verträge'} · ${euro(sum * 12)} pro Jahr</small></span><b style="font-size:20px">${euro(sum)}<span class="small muted">/Mon.</span></b></div>`
    + (quick.length ? `<div class="aisle" style="margin:12px 0 6px">Schnell anlegen</div><div class="chips" style="flex-wrap:wrap">${quick.map(([k, n]) => `<button class="chip" data-quick="${k}" data-name="${esc(n)}">${CATS[k].e} ${esc(n)}</button>`).join('')}</div>` : '');
  $('#contracts').innerHTML = list.map(([c]) => {
    const [cls, txt] = statusTag(c);
    return `<div class="contract" data-contract="${c.id}" style="cursor:pointer"><span style="font-size:24px;width:32px;text-align:center">${CATS[c.category]?.e || '📄'}</span><div class="t"><b>${esc(c.name)}</b><small>${esc(c.provider || OWNER[c.owner])} · ${euro(monthly(c))}/Mon.${c.owner !== 'g' ? ' · ' + OWNER[c.owner] : ''}</small></div><span class="tag ${cls}">${esc(txt)}</span></div>`;
  }).join('') || `<p class="empty">${empty('contracts')}</p>`;
}
const CONTRACT_FIELDS = [
  [{ k: 'category', label: 'Art', type: 'select', options: Object.entries(CATS).map(([k, v]) => [k, `${v.e} ${v.n}`]) },
   { k: 'owner', label: 'Für wen?', type: 'select', options: Object.entries(OWNER) }],
  { k: 'name', label: 'Bezeichnung', req: true, ph: 'z. B. Strom' },
  { k: 'provider', label: 'Anbieter', ph: 'z. B. Stadtwerke' },
  [{ k: 'cost', label: 'Kosten €', type: 'number' },
   { k: 'billing', label: 'pro', type: 'select', options: [['monat', 'Monat'], ['quartal', 'Quartal'], ['jahr', 'Jahr']] }],
  [{ k: 'end_date', label: 'Laufzeit endet am', type: 'date' },
   { k: 'notice_months', label: 'Kündigungsfrist', type: 'select', num: true, options: [[0, 'keine'], [1, '1 Monat'], [2, '2 Monate'], [3, '3 Monate'], [6, '6 Monate']] }],
  [{ k: 'renewal_months', label: 'Danach', type: 'select', num: true, options: [[0, 'monatlich kündbar'], [12, '+12 Monate'], [24, '+24 Monate'], [1, '+1 Monat']] },
   { k: 'remind_weeks', label: 'Erinnern', type: 'select', num: true, options: [[2, '2 Wochen vorher'], [4, '4 Wochen vorher'], [6, '6 Wochen vorher'], [8, '8 Wochen vorher'], [12, '3 Monate vorher']] }],
  { k: 'price_until', label: 'Preisgarantie bis (optional)', type: 'date' },
  { k: 'customer_no', label: 'Kunden-/Vertragsnummer (optional)' },
  { k: 'note', label: 'Notiz', type: 'textarea', ph: 'z. B. Login-Hinweis, Zählernummer …' },
];
const cleanContract = v => ({ ...v, end_date: v.end_date || null, price_until: v.price_until || null });
function newContract(values = {}) {
  sheet({ title: 'Neuer Vertrag', fields: CONTRACT_FIELDS, saveLabel: 'Anlegen',
    values: { owner: 'g', billing: 'monat', notice_months: 1, renewal_months: 0, remind_weeks: 6, ...values },
    onSave: v => db.insert('contracts', cleanContract(v)) });
}
function editContract(c) {
  sheet({ title: 'Vertrag bearbeiten', fields: CONTRACT_FIELDS, values: c,
    onSave: v => db.update('contracts', c.id, cleanContract(v)), onDelete: () => db.remove('contracts', c.id) });
}
function downloadIcs(c) {
  const ics = contractIcs(c);
  if (!ics) return toast('Erst ein Laufzeitende eintragen 📅');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  a.download = `milzmaeuse-${c.name.replace(/[^\wäöüÄÖÜß-]+/g, '-')}.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('📅 Kalenderdatei erstellt – öffnen und „Hinzufügen“ tippen');
}
function contractHelp(c) {
  const txt = letter(c);
  infoSheet(`🔁 Wechselhilfe: ${esc(c.name)}`,
    HELP[CATS[c.category]?.help || 'abo'] + `<h5>Kündigungsvorlage</h5><pre>${esc(txt)}</pre><p class="small muted">Allgemeine Hinweise, keine Rechtsberatung. Im Zweifel in die Vertragsunterlagen schauen.</p>`,
    [{ label: '📋 Vorlage kopieren', cls: 'pink', onClick: async () => { await navigator.clipboard.writeText(txt); toast('Kündigungsvorlage kopiert 📋'); } }]);
}
function showContract(c) {
  const s = contractStatus(c), [cls, txt] = statusTag(c), cat = CATS[c.category] || CATS.sonstiges;
  const row = (k, v) => v ? `<div class="row" style="justify-content:space-between;gap:12px"><span class="muted">${k}</span><b style="text-align:right">${v}</b></div>` : '';
  const priceSoon = c.price_until && c.price_until >= today() && daysBetween(today(), c.price_until) <= 60;
  infoSheet(`${cat.e} ${esc(c.name)}`,
    `<span class="tag ${cls}" style="align-self:flex-start">${esc(txt)}</span>`
    + row('Anbieter', esc(c.provider)) + row('Für', OWNER[c.owner])
    + row('Kosten', `${euro(Number(c.cost))} / ${{ monat: 'Monat', quartal: 'Quartal', jahr: 'Jahr' }[c.billing]}`)
    + row('Laufzeit bis', s.end ? fmtDate(s.end) : '') + row('Kündigen bis', s.deadline ? fmtDate(s.deadline) : '')
    + row('Erinnerung ab', s.remind ? fmtDate(s.remind) : '') + row('Preisgarantie bis', c.price_until ? fmtDate(c.price_until) : '')
    + row('Kunden-Nr.', esc(c.customer_no))
    + (priceSoon ? '<p class="small" style="color:var(--cheese-deep);font-weight:800">⚠️ Preisgarantie endet bald – auf Preiserhöhung achten (Sonderkündigungsrecht!).</p>' : '')
    + (c.note ? `<pre>${esc(c.note)}</pre>` : ''),
    [{ label: '🔁 Wechselhilfe', onClick: () => contractHelp(c) },
     { label: '📅 Kalender', onClick: () => downloadIcs(c) },
     { label: '✏️', onClick: () => editContract(c) }]);
}
$('#add-contract').onclick = () => newContract();
$('#c-chips').onclick = e => {
  const c = e.target.closest('.chip'); if (!c) return; cFilter = c.dataset.f;
  $$('#c-chips .chip').forEach(x => x.classList.toggle('on', x === c)); renderContracts();
};
$('#contract-sum').onclick = e => {
  const q = e.target.closest('[data-quick]'); if (!q) return;
  const k = q.dataset.quick;
  newContract({ category: k, name: q.dataset.name, owner: ['handy', 'streaming'].includes(k) ? S.me : 'g', ...CATS[k].def });
};
document.addEventListener('click', e => {
  const c = e.target.closest('[data-contract]'); if (!c) return;
  const ct = S.contracts.find(x => x.id === c.dataset.contract); if (ct) showContract(ct);
});

/* ---------- Gutscheine ---------- */
const vDays = v => v.valid_until ? daysBetween(today(), v.valid_until) : null;
const VOUCHER_SOON = 30; // Tage vor Ablauf: rot + Hinweis auf „Heute“
function voucherTag(v) {
  if (v.used_at) return ['', `eingelöst ${fmtDay(v.used_at)}`];
  const d = vDays(v);
  if (d === null) return ['green', 'ohne Ablaufdatum'];
  if (d < 0) return ['', 'abgelaufen'];
  if (d === 0) return ['red', 'nur noch heute!'];
  if (d <= VOUCHER_SOON) return ['red', `noch ${d} ${d === 1 ? 'Tag' : 'Tage'}`];
  if (d <= 90) return ['cheese', `bis ${fmtDate(v.valid_until)}`];
  return ['green', `bis ${fmtDate(v.valid_until)}`];
}
let vFilter = 'open';
function renderVouchers() {
  if (S.missing?.includes('vouchers')) {
    $('#voucher-sum').outerHTML = `<div id="voucher-sum">${needSql('007_gutscheine.sql')}</div>`;
    $('#vouchers').innerHTML = ''; $('#v-chips').hidden = true; $('#add-voucher').hidden = true; return;
  }
  $('#v-chips').hidden = false; $('#add-voucher').hidden = false;
  const open = S.vouchers.filter(v => !v.used_at && (vDays(v) ?? 0) >= 0);
  const sum = open.reduce((a, v) => a + (Number(v.value) || 0), 0);
  const soon = open.filter(v => vDays(v) !== null && vDays(v) <= VOUCHER_SOON).length;
  $('#voucher-sum').innerHTML = `<div class="row"><span class="t"><b>${open.length} ${open.length === 1 ? 'Gutschein' : 'Gutscheine'} im Mäusenest</b><small>${soon ? `⏳ ${soon} ${soon === 1 ? 'läuft' : 'laufen'} bald ab` : 'Nichts läuft in den nächsten 30 Tagen ab'}</small></span>${sum ? `<b style="font-size:20px">${euro(sum)}</b>` : ''}</div>`;
  const list = (vFilter === 'open' ? S.vouchers.filter(v => !v.used_at) : S.vouchers.filter(v => v.used_at))
    .sort(vFilter === 'open'
      ? (a, b) => (vDays(a) ?? 1e9) - (vDays(b) ?? 1e9) || a.title.localeCompare(b.title)
      : (a, b) => b.used_at.localeCompare(a.used_at));
  $('#vouchers').innerHTML = list.map(v => {
    const [cls, txt] = voucherTag(v);
    const sub = [v.shop, v.value ? euro(Number(v.value)) : '', v.place ? '🗄️ ' + v.place : '', v.file_path ? '📎 Anhang' : '', v.owner !== 'g' ? OWNER[v.owner] : ''].filter(Boolean).map(esc).join(' · ');
    return `<div class="contract" data-voucher="${v.id}" style="cursor:pointer${vDays(v) < 0 && !v.used_at ? ';opacity:.6' : ''}"><span style="font-size:24px;width:32px;text-align:center">${v.used_at ? '✅' : '🎟️'}</span><div class="t"><b>${esc(v.title)}</b><small>${sub || 'tippen für Details'}</small></div><span class="tag ${cls}">${esc(txt)}</span></div>`;
  }).join('') || `<p class="empty">${empty(vFilter === 'open' ? 'vouchers' : 'vouchersUsed')}</p>`;
}
function voucherFields(v = {}) {
  return [
    { k: 'title', label: 'Was für ein Gutschein?', req: true, ph: 'z. B. Thalia-Gutschein von Oma' },
    [{ k: 'shop', label: 'Gültig bei', ph: 'z. B. Thalia, online + Filiale' },
     { k: 'value', label: 'Wert € (optional)', type: 'number' }],
    [{ k: 'valid_until', label: 'Gültig bis (optional)', type: 'date' },
     { k: 'owner', label: 'Für wen?', type: 'select', options: Object.entries(OWNER) }],
    { k: 'place', label: 'Liegt wo? (optional)', ph: 'z. B. Schublade Flur, Ordner „Wichtiges“' },
    { k: 'code', label: 'Code / PIN (optional, bei digitalen Gutscheinen)' },
    { k: 'file', label: v.file_path ? `📎 Anhang ersetzen (jetzt: ${v.file_name || 'Datei'})` : '📎 Anhang (optional)', type: 'file', accept: 'application/pdf,image/*', ph: 'PDF oder Foto, max. 10 MB – sehen beide Mäuse' },
    ...(v.file_path ? [{ k: 'drop_file', label: 'Anhang löschen', type: 'checkbox' }] : []),
    { k: 'note', label: 'Notiz', type: 'textarea', ph: 'z. B. Restwert nach Teil-Einlösung, nur im Laden …' },
  ];
}
// Datei hochladen, Felder aufräumen. Alter Anhang wird erst nach erfolgreichem Speichern gelöscht.
async function voucherRow(v, old = {}) {
  const { file, drop_file, ...row } = v;
  row.value = Number(row.value) > 0 ? row.value : null;
  row.valid_until = row.valid_until || null;
  let stale = null;
  if (file) {
    toast('📎 Anhang wird hochgeladen …', 20000);
    row.file_path = await db.uploadFile(file, S.household.id);
    row.file_name = file.name;
    stale = old.file_path || null;
  } else if (drop_file) { row.file_path = null; row.file_name = null; stale = old.file_path || null; }
  return [row, stale];
}
function newVoucher() {
  sheet({ title: '🎟️ Neuer Gutschein', fields: voucherFields(), values: { owner: 'g' }, saveLabel: 'Ab ins Mäusenest',
    onSave: async v => {
      const [row] = await voucherRow(v);
      await db.insert('vouchers', { ...row, created_by: S.me });
      toast('🎟️ Gutschein verstaut – mausgezeichnet!');
    } });
}
function editVoucher(x) {
  sheet({ title: 'Gutschein bearbeiten', fields: voucherFields(x), values: { ...x, value: x.value ?? '' },
    onSave: async v => {
      const [row, stale] = await voucherRow(v, x);
      await db.update('vouchers', x.id, row);
      if (stale) await db.removeFile(stale).catch(console.error);
      toast('Gespeichert 🐾');
    },
    onDelete: async () => {
      await db.remove('vouchers', x.id);
      if (x.file_path) await db.removeFile(x.file_path).catch(console.error);
    } });
}
async function showVoucher(x) {
  // Link vorher holen: Ein echter <a>-Link öffnet auch im iPhone-Homescreen-Modus zuverlässig
  let url = null;
  if (x.file_path) url = await act(() => db.fileUrl(x.file_path));
  const [cls, txt] = voucherTag(x);
  const row = (k, v) => v ? `<div class="row" style="justify-content:space-between;gap:12px"><span class="muted">${k}</span><b style="text-align:right;white-space:normal">${v}</b></div>` : '';
  infoSheet(`🎟️ ${esc(x.title)}`,
    `<span class="tag ${cls}" style="align-self:flex-start">${esc(txt)}</span>`
    + row('Gültig bei', esc(x.shop)) + row('Wert', x.value ? euro(Number(x.value)) : '')
    + row('Gültig bis', x.valid_until ? fmtDate(x.valid_until) : '') + row('Liegt', esc(x.place))
    + row('Für', x.owner !== 'g' ? OWNER[x.owner] : '') + row('Code', x.code ? `<code>${esc(x.code)}</code>` : '')
    + (x.file_path ? (url ? `<a class="btn soft" href="${esc(url)}" target="_blank" rel="noopener">📎 ${esc(x.file_name || 'Anhang')} öffnen</a>` : '<p class="small muted">📎 Anhang konnte gerade nicht geladen werden.</p>') : '')
    + (x.note ? `<pre>${esc(x.note)}</pre>` : '')
    + `<p class="small muted">Eingetragen von ${esc(NAME(x.created_by))}</p>`,
    [...(x.code ? [{ label: '📋 Code', onClick: async () => { await navigator.clipboard.writeText(x.code); toast('Code kopiert 📋'); } }] : []),
     x.used_at
       ? { label: '↩️ Doch nicht', onClick: async () => { await db.update('vouchers', x.id, { used_at: null }); $('#sheet').close(); } }
       : { label: '✅ Eingelöst', cls: 'pink', onClick: async () => { await db.update('vouchers', x.id, { used_at: today() }); $('#sheet').close(); toast(daily(['Eingelöst! Geschenkte Mäuse sind die besten Mäuse 🐭💶', 'Eingelöst – das war ein mausgezeichneter Deal 🎟️'], x.id)); } },
     { label: '✏️', onClick: () => editVoucher(x) }]);
}
$('#add-voucher').onclick = () => newVoucher();
$('#v-chips').onclick = e => {
  const c = e.target.closest('.chip'); if (!c) return; vFilter = c.dataset.f;
  $$('#v-chips .chip').forEach(x => x.classList.toggle('on', x === c)); renderVouchers();
};
document.addEventListener('click', e => {
  const c = e.target.closest('[data-voucher]'); if (!c) return;
  const v = S.vouchers.find(x => x.id === c.dataset.voucher); if (v) showVoucher(v);
});

/* ---------- Packlisten ---------- */
const PACK_TABLES = ['pack_modules', 'pack_items', 'trips', 'trip_items'];
let packView = { kind: 'list' }, packFilter = 'all';
const tripItems = id => S.trip_items.filter(i => i.trip_id === id);
const packedOf = list => list.filter(i => i.packed).length;
const modOrder = () => [...S.pack_modules].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
const AV = { g: ['z', '👫'], p: ['p', 'P'], m: ['m', 'M'] };
const avatar = o => `<span class="av ${AV[o][0]}">${AV[o][1]}</span>`;
const pbar = (a, n) => `<div class="pbar"><i style="width:${n ? Math.round(a / n * 100) : 0}%"></i></div>`;
function tripWhen(t) {
  const n = nights(t);
  if (!t.start_date) return WHO[t.who];
  return `${fmtDay(t.start_date)}${t.end_date && t.end_date !== t.start_date ? ' – ' + fmtDay(t.end_date) : ''}${n ? ` · ${n} ${n === 1 ? 'Nacht' : 'Nächte'}` : ''} · ${WHO[t.who]}`;
}
function tripCard(t, past = false) {
  const it = tripItems(t.id), a = packedOf(it);
  const d = t.start_date ? daysBetween(today(), t.start_date) : null;
  const soon = d === null || past ? '' : d < 0 ? 'unterwegs 🐾' : d === 0 ? 'heute geht’s los!' : d === 1 ? 'morgen' : `in ${d} Tagen`;
  return `<div class="card trip" data-pk-trip="${t.id}" role="button" tabindex="0"><div class="row" style="justify-content:space-between;gap:8px"><span class="t"><b>${esc(t.name)}</b><small>${esc(tripWhen(t))}</small></span>${past ? `<button class="chip" data-pk-copy="${t.id}" style="flex:none">🔁 Wie letztes Mal</button>` : `<span class="small muted" style="font-weight:800;flex:none">${soon}</span>`}</div>${past ? '' : `${pbar(a, it.length)}<small class="muted" style="font-weight:800">${a === it.length && it.length ? '✅ Alles eingepackt' : `${a}/${it.length} eingepackt`}</small>`}</div>`;
}
function renderPack() {
  const el = $('#pack');
  if (PACK_TABLES.some(t => S.missing?.includes(t))) { el.innerHTML = needSql('009_packlisten.sql'); return; }
  if (packView.kind === 'trip' && !S.trips.some(t => t.id === packView.id)) packView = { kind: 'list' };
  if (packView.kind === 'module' && !S.pack_modules.some(m => m.id === packView.id)) packView = { kind: 'list' };
  el.innerHTML = packView.kind === 'trip' ? packTripHtml(S.trips.find(t => t.id === packView.id))
    : packView.kind === 'module' ? packModuleHtml(S.pack_modules.find(m => m.id === packView.id)) : packListHtml();
}
function packListHtml() {
  const td = today();
  const upcoming = S.trips.filter(t => !t.end_date || t.end_date >= td).sort((a, b) => (a.start_date || '9').localeCompare(b.start_date || '9'));
  const past = S.trips.filter(t => t.end_date && t.end_date < td).sort((a, b) => b.end_date.localeCompare(a.end_date));
  const mods = modOrder();
  return `<h2 class="sec">Reisen 🧳 <span class="r"><button data-pk="new-trip">+ Reise</button></span></h2>`
    + (upcoming.length ? upcoming.map(t => tripCard(t)).join('') : `<p class="empty">${empty('trips')}</p>`)
    + (past.length ? `<details class="card" style="margin-top:10px"><summary style="font-weight:800;cursor:pointer">Vergangene Reisen (${past.length})</summary><div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">${past.map(t => tripCard(t, true)).join('')}</div></details>` : '')
    + `<h2 class="sec">Pack-Bausteine <span class="r"><button data-pk="new-mod">+ Baustein</button></span></h2>`
    + (mods.length ? `<div class="card flush">${mods.map(m => { const n = S.pack_items.filter(i => i.module_id === m.id).length; return `<div class="item" data-pk-mod="${m.id}" style="cursor:pointer"><span style="font-size:22px;width:28px;text-align:center">${esc(m.emoji)}</span><div class="t"><b>${esc(m.name)}</b><small>${n} ${n === 1 ? 'Sache' : 'Sachen'}</small></div><span class="muted">›</span></div>`; }).join('')}</div>`
      : `<div class="card"><p class="small" style="font-weight:700;margin-bottom:10px">Bausteine sind wiederverwendbare Teillisten (Basis, Übernachtung, Strand, Heimat, Kliniktasche …). Pro Reise kombiniert ihr sie.</p><button class="btn pink" data-pk="seed">🧳 Start-Bausteine einrichten</button></div>`)
    + `<p class="small muted" style="margin:14px 4px">„Jede Maus“ = jede mitreisende Maus bekommt eins. „Einmal gemeinsam“ = nur einmal für alle. „Pro Nacht“ rechnet die Menge nach der Reisedauer aus.</p>`;
}
function packRow(i, trip) {
  const extra = !i.module_id;
  const sub = [i.qty > 1 ? `${i.qty}×` : '', extra ? 'nur diesmal' : ''].filter(Boolean).join(' · ');
  return `<div class="item ${i.packed ? 'done' : ''}" data-pk-item="${i.id}"><button class="check" aria-label="${esc(i.name)} abhaken">${tick}</button><div class="t"><b>${esc(i.name)}</b>${sub || extra ? `<small>${sub}${extra ? ` · <button class="link" data-pk-adopt="${i.id}">→ in Baustein</button>` : ''}</small>` : ''}</div>${i.packed ? '' : `<button class="mini" data-pk-buy="${i.id}" aria-label="Auf die Einkaufsliste">🛒</button>`}${trip.who === 'b' ? avatar(i.owner) : ''}<button class="more" data-pk-edit="${i.id}" aria-label="Bearbeiten">⋯</button></div>`;
}
function packTripHtml(t) {
  const all = tripItems(t.id), a = packedOf(all);
  const owners = t.who === 'b' ? ['g', 'p', 'm'].filter(o => all.some(i => i.owner === o)) : [];
  if (packFilter !== 'all' && !owners.includes(packFilter)) packFilter = 'all';
  const list = all.filter(i => packFilter === 'all' || i.owner === packFilter);
  const label = { g: '👫 Gemeinsam', p: '🐭 Püß', m: '🐭 Müß' };
  const cats = PACK_CATS.filter(c => list.some(i => i.cat === c)).concat([...new Set(list.map(i => i.cat))].filter(c => !PACK_CATS.includes(c)));
  const review = t.end_date && t.end_date < today() && !t.reviewed;
  const mods = modOrder();
  return `<button class="link" data-pk="back" style="margin:4px 0 6px">‹ Alle Reisen</button>
    <h2 class="sec" style="margin-top:4px">${esc(t.name)} <span class="r"><button data-pk="edit-trip">✏️ Ändern</button></span></h2>
    <div class="card"><small class="muted" style="font-weight:800">${esc(tripWhen(t))}</small>${pbar(a, all.length)}<b>${a === all.length && all.length ? '✅ Alles eingepackt – mausgezeichnet!' : `${a} von ${all.length} eingepackt`}</b></div>`
    + (review ? `<div class="card" style="margin-top:10px;background:var(--cheese-soft);border:0"><b>Wie war’s? Was hat gefehlt? 🤔</b><p class="small" style="margin:4px 0 10px;font-weight:700">Kommt dauerhaft in einen Baustein, damit es nächstes Mal dabei ist.</p><form class="add" id="pk-review" autocomplete="off"><input name="name" placeholder="z. B. Adapter, Regenschirm" aria-label="Was hat gefehlt?"><button aria-label="Merken">+</button></form>${mods.length ? `<select name="mod" form="pk-review" class="pk-sel" aria-label="Baustein">${mods.map(m => `<option value="${m.id}">${esc(m.emoji)} ${esc(m.name)}</option>`).join('')}</select>` : ''}<button class="btn soft" data-pk="reviewed" style="margin-top:10px">Rückblick fertig 👍</button></div>` : '')
    + (owners.length > 1 ? `<div class="chips" style="margin-top:12px"><button class="chip ${packFilter === 'all' ? 'on' : ''}" data-pk-f="all">Alle ${a}/${all.length}</button>${owners.map(o => { const l = all.filter(i => i.owner === o); return `<button class="chip ${packFilter === o ? 'on' : ''}" data-pk-f="${o}">${label[o]} ${packedOf(l)}/${l.length}</button>`; }).join('')}</div>` : '')
    + `<form class="add" id="pk-add" autocomplete="off" style="margin-top:12px"><input name="name" placeholder="Noch was? z. B. Adapter" aria-label="Sache hinzufügen" enterkeyhint="done">${t.who === 'b' ? `<select name="owner" class="pk-sel" aria-label="Für wen">${['g', 'p', 'm'].map(o => `<option value="${o}" ${o === (packFilter === 'all' ? 'g' : packFilter) ? 'selected' : ''}>${{ g: '👫', p: 'Püß', m: 'Müß' }[o]}</option>`).join('')}</select>` : ''}<button aria-label="Hinzufügen">+</button></form>`
    + (cats.length ? cats.map(c => `<div class="aisle">${c === 'Vor der Abfahrt' ? '🚪 ' : ''}${esc(c)}</div><div class="card flush">${list.filter(i => i.cat === c).sort((x, y) => x.packed - y.packed || x.name.localeCompare(y.name)).map(i => packRow(i, t)).join('')}</div>`).join('') : `<p class="empty">Noch nichts auf der Liste. Oben eintippen oder über „✏️ Ändern“ Bausteine wählen.</p>`)
    + `<p class="small muted" style="margin:14px 4px">🛒 setzt eine Sache auf die Einkaufsliste (z. B. leere Sonnencreme).</p>`;
}
function packModuleHtml(m) {
  const items = S.pack_items.filter(i => i.module_id === m.id);
  const cats = PACK_CATS.filter(c => items.some(i => i.cat === c)).concat([...new Set(items.map(i => i.cat))].filter(c => !PACK_CATS.includes(c)));
  const own = { e: 'jede Maus', g: 'einmal gemeinsam', p: 'nur Püß', m: 'nur Müß' };
  return `<button class="link" data-pk="back" style="margin:4px 0 6px">‹ Zurück</button>
    <h2 class="sec" style="margin-top:4px">${esc(m.emoji)} ${esc(m.name)} <span class="r"><button data-pk="edit-mod">✏️</button></span></h2>
    <form class="add" id="pk-madd" autocomplete="off"><input name="name" placeholder="Neue Sache, z. B. Adapter" aria-label="Sache hinzufügen" enterkeyhint="done"><select name="owner" class="pk-sel" aria-label="Für wen">${Object.entries({ e: 'Jede', g: '👫', p: 'Püß', m: 'Müß' }).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><button aria-label="Hinzufügen">+</button></form>`
    + (items.length ? cats.map(c => `<div class="aisle">${esc(c)}</div><div class="card flush">${items.filter(i => i.cat === c).sort((x, y) => x.name.localeCompare(y.name)).map(i => `<div class="item" data-pk-pi="${i.id}" style="cursor:pointer"><div class="t" style="margin-left:6px"><b>${esc(i.name)}</b><small>${own[i.owner]}${i.per_night ? ` · ${i.qty > 1 ? i.qty + '× ' : ''}pro Nacht (+1)` : i.qty > 1 ? ` · ${i.qty}×` : ''}</small></div><span class="muted">⋯</span></div>`).join('')}</div>`).join('') : `<p class="empty">Noch leer. Oben die erste Sache eintragen.</p>`);
}
// Reise anlegen/ändern: Bausteine als Häkchen
function tripSheet(t = null, copyFrom = null) {
  const src = t || copyFrom || {};
  const mods = modOrder();
  const chosen = new Set(src.modules || mods.filter(m => /^(Basis|Übernachtung)$/.test(m.name)).map(m => m.id));
  const modFields = mods.map(m => ({ k: 'mod_' + m.id, label: `${m.emoji} ${m.name}`, type: 'checkbox' }));
  const pairs = []; for (let i = 0; i < modFields.length; i += 2) pairs.push(modFields.slice(i, i + 2));
  const values = { name: src.name || '', who: src.who || 'b', start_date: t?.start_date || '', end_date: t?.end_date || '' };
  mods.forEach(m => (values['mod_' + m.id] = chosen.has(m.id)));
  sheet({
    title: t ? '✏️ Reise ändern' : copyFrom ? '🔁 Wie letztes Mal' : '🧳 Neue Reise',
    fields: [
      { k: 'name', label: 'Wohin?', req: true, ph: 'z. B. Ostsee, Heimat, Hamburg-Marathon' },
      [{ k: 'start_date', label: 'Los geht’s am', type: 'date' }, { k: 'end_date', label: 'Zurück am', type: 'date' }],
      { k: 'who', label: 'Wer fährt?', type: 'select', options: Object.entries(WHO) },
      ...(mods.length ? pairs : []),
    ],
    values, saveLabel: t ? 'Speichern' : 'Liste packen',
    onSave: async v => {
      const modules = mods.filter(m => v['mod_' + m.id]).map(m => m.id);
      const row = { name: v.name, who: v.who, start_date: v.start_date || null, end_date: v.end_date || v.start_date || null, modules };
      if (t) { await db.update('trips', t.id, row); await syncTrip({ ...t, ...row }); return toast('Reise aktualisiert 🧳'); }
      const [nt] = await db.insert('trips', { ...row, created_by: S.me });
      const items = buildTripItems(nt, modules, S.pack_items);
      if (items.length) await db.insert('trip_items', items.map(i => ({ ...i, trip_id: nt.id })));
      packView = { kind: 'trip', id: nt.id }; packFilter = 'all';
      toast(`🧳 ${items.length} Sachen auf der Liste – ab in den Koffer!`);
    },
    onDelete: t ? () => db.remove('trips', t.id) : null, delConfirm: 'Reise samt Packliste löschen?',
  });
}
// Nach Änderung (Bausteine, Dauer, wer fährt): Baustein-Einträge abgleichen, Gepacktes und „nur diesmal“ bleiben
async function syncTrip(t) {
  const want = buildTripItems(t, t.modules, S.pack_items), key = i => i.name.toLowerCase() + '|' + i.owner;
  const have = tripItems(t.id).filter(i => i.module_id);
  const wantKeys = new Map(want.map(i => [key(i), i])), haveKeys = new Set(have.map(key));
  for (const h of have) {
    const w = wantKeys.get(key(h));
    if (!w && !h.packed) await db.remove('trip_items', h.id);
    else if (w && !h.packed && w.qty !== h.qty) await db.update('trip_items', h.id, { qty: w.qty });
  }
  const add = want.filter(w => !haveKeys.has(key(w)) && !tripItems(t.id).some(i => key(i) === key(w)));
  if (add.length) await db.insert('trip_items', add.map(i => ({ ...i, trip_id: t.id })));
}
function packItemSheet(i) {
  sheet({
    title: 'Sache im Baustein',
    fields: [{ k: 'name', label: 'Was?', req: true },
      [{ k: 'owner', label: 'Für wen?', type: 'select', options: Object.entries(PACK_OWNERS) }, { k: 'cat', label: 'Kategorie', type: 'select', options: PACK_CATS.map(c => [c, c]) }],
      [{ k: 'qty', label: 'Menge', type: 'number' }, { k: 'per_night', label: 'pro Nacht (+1)', type: 'checkbox' }]],
    values: i,
    onSave: v => db.update('pack_items', i.id, { ...v, qty: Math.max(1, Math.round(v.qty) || 1) }),
    onDelete: () => db.remove('pack_items', i.id), delConfirm: '',
  });
}
function tripItemSheet(i, t) {
  sheet({
    title: 'Sache bearbeiten',
    fields: [{ k: 'name', label: 'Was?', req: true },
      [{ k: 'qty', label: 'Menge', type: 'number' }, { k: 'cat', label: 'Kategorie', type: 'select', options: PACK_CATS.map(c => [c, c]) }],
      ...(t.who === 'b' ? [{ k: 'owner', label: 'Für wen?', type: 'select', options: Object.entries(OWNER) }] : [])],
    values: i,
    onSave: v => db.update('trip_items', i.id, { ...v, qty: Math.max(1, Math.round(v.qty) || 1) }),
    onDelete: () => db.remove('trip_items', i.id), delConfirm: '',
  });
}
function moduleSheet(m = null) {
  sheet({
    title: m ? 'Baustein bearbeiten' : 'Neuer Baustein',
    fields: [[{ k: 'emoji', label: 'Emoji', max: 4 }, { k: 'name', label: 'Name', req: true, ph: 'z. B. Camping' }]],
    values: m || { emoji: '🎒' }, saveLabel: m ? 'Speichern' : 'Anlegen',
    onSave: async v => {
      if (m) return db.update('pack_modules', m.id, v);
      const [nm] = await db.insert('pack_modules', { ...v, sort: S.pack_modules.length });
      packView = { kind: 'module', id: nm.id };
    },
    onDelete: m ? () => db.remove('pack_modules', m.id) : null, delConfirm: 'Baustein mit allen Sachen löschen? Bestehende Reiselisten bleiben.',
  });
}
async function seedPack() {
  if (S.pack_modules.length) return;
  for (const [i, [emoji, name, items]] of PACK_SEED.entries()) {
    const [m] = await db.insert('pack_modules', { emoji, name, sort: i });
    await db.insert('pack_items', items.map(x => ({ ...x, module_id: m.id })));
  }
  toast('🧳 Start-Bausteine sind da – passt sie gern an!');
}
async function togglePacked(i, el) {
  const packed = !i.packed;
  el?.classList.toggle('done', packed);
  i.packed = packed; // gleich mitzählen, damit der Bonus nicht auf das Neuladen wartet
  await db.update('trip_items', i.id, { packed, packed_by: packed ? S.me : null });
  const t = S.trips.find(x => x.id === i.trip_id), all = tripItems(i.trip_id);
  if (packed && t && !t.packed_at && all.length && all.every(x => x.packed)) {
    t.packed_at = new Date().toISOString();
    await db.update('trips', t.id, { packed_at: t.packed_at });
    await db.insert('task_log', { task_name: `Fertig gepackt: ${t.name}`, points: 10, by_who: S.me, kind: 'bonus' });
    if (el) crumbs(el);
    toast(`🧳 Alles eingepackt für „${t.name}“! +10 🧀 – die Koffermaus schlägt zu`, DUR.important);
  }
}
$('#pack').addEventListener('click', async e => {
  const g = sel => e.target.closest(sel);
  const trip = packView.kind === 'trip' ? S.trips.find(t => t.id === packView.id) : null;
  let b;
  if ((b = g('[data-pk-copy]'))) { e.stopPropagation(); return tripSheet(null, S.trips.find(t => t.id === b.dataset.pkCopy)); }
  if ((b = g('[data-pk]'))) {
    const a = b.dataset.pk;
    if (a === 'back') { packView = { kind: 'list' }; renderPack(); return scrollTo({ top: 0 }); }
    if (a === 'new-trip') return tripSheet();
    if (a === 'new-mod') return moduleSheet();
    if (a === 'seed') return act(seedPack);
    if (a === 'edit-trip' && trip) return tripSheet(trip);
    if (a === 'edit-mod') return moduleSheet(S.pack_modules.find(m => m.id === packView.id));
    if (a === 'reviewed' && trip) return act(async () => { await db.update('trips', trip.id, { reviewed: true }); toast('Danke! Nächstes Mal packt sich’s noch mausiger 🐭'); });
  }
  if ((b = g('[data-pk-f]'))) { packFilter = b.dataset.pkF; return renderPack(); }
  if ((b = g('[data-pk-trip]'))) { packView = { kind: 'trip', id: b.dataset.pkTrip }; packFilter = 'all'; renderPack(); return scrollTo({ top: 0 }); }
  if ((b = g('[data-pk-mod]'))) { packView = { kind: 'module', id: b.dataset.pkMod }; renderPack(); return scrollTo({ top: 0 }); }
  if ((b = g('[data-pk-pi]'))) return packItemSheet(S.pack_items.find(i => i.id === b.dataset.pkPi));
  if ((b = g('[data-pk-edit]'))) return tripItemSheet(S.trip_items.find(i => i.id === b.dataset.pkEdit), trip);
  if ((b = g('[data-pk-buy]'))) {
    const i = S.trip_items.find(x => x.id === b.dataset.pkBuy);
    return act(async () => { await db.insert('shopping_items', { name: i.name, aisle: guessAisle(i.name), source: `für: ${trip.name}`, created_by: S.me }); toast(`🛒 ${i.name} steht auf der Einkaufsliste`); });
  }
  if ((b = g('[data-pk-adopt]'))) {
    const i = S.trip_items.find(x => x.id === b.dataset.pkAdopt), mods = modOrder();
    if (!mods.length) return toast('Erst einen Baustein anlegen 🧳');
    return sheet({
      title: `„${esc(i.name)}“ dauerhaft merken`,
      fields: [{ k: 'mod', label: 'In welchen Baustein?', type: 'select', options: mods.map(m => [m.id, `${m.emoji} ${m.name}`]) },
        { k: 'owner', label: 'Für wen?', type: 'select', options: Object.entries(PACK_OWNERS) }],
      values: { owner: i.owner === 'g' ? 'g' : 'e' }, saveLabel: 'Merken',
      onSave: async v => {
        await db.insert('pack_items', { module_id: v.mod, name: i.name, owner: v.owner, cat: i.cat, qty: i.qty });
        await db.update('trip_items', i.id, { module_id: v.mod });
        toast('Gemerkt – kommt nächstes Mal automatisch mit 🐾');
      },
    });
  }
  if ((b = g('[data-pk-item]'))) {
    const i = S.trip_items.find(x => x.id === b.dataset.pkItem); if (i) act(() => togglePacked(i, b));
  }
});
$('#pack').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, name = f.elements.name?.value.trim(); if (!name) return;
  f.elements.name.value = '';
  if (f.id === 'pk-add') {
    const t = S.trips.find(x => x.id === packView.id);
    const owner = t.who === 'b' ? f.elements.owner.value : t.who;
    return act(() => db.insert('trip_items', { trip_id: t.id, name, owner, cat: guessPackCat(name), qty: 1 }));
  }
  if (f.id === 'pk-madd') return act(() => db.insert('pack_items', { module_id: packView.id, name, owner: f.elements.owner.value, cat: guessPackCat(name) }));
  if (f.id === 'pk-review') {
    const mod = $('#pack select[name=mod]')?.value; if (!mod) return toast('Erst einen Baustein anlegen 🧳');
    return act(async () => { await db.insert('pack_items', { module_id: mod, name, owner: 'e', cat: guessPackCat(name) }); toast(`„${name}“ gemerkt – nächstes Mal ist’s dabei 🐾`); });
  }
});
// von „Heute“ direkt in die Reise springen
document.addEventListener('click', e => {
  const b = e.target.closest('[data-trip-go]'); if (!b) return;
  packView = { kind: 'trip', id: b.dataset.tripGo }; packFilter = 'all';
  showView('mehr'); showMPane('packen'); renderPack();
});

/* ---------- Mauseloch-Reiter ---------- */
function showMPane(m) {
  $$('#m-tabs .chip').forEach(x => x.classList.toggle('on', x.dataset.m === m));
  $$('#v-mehr .mpane').forEach(x => x.classList.toggle('on', x.id === 'm-' + m));
  store.set('mm-mpane', m);
}
$('#m-tabs').onclick = e => { const b = e.target.closest('.chip'); if (b) { showMPane(b.dataset.m); scrollTo({ top: 0 }); } };
showMPane(store.get('mm-mpane') || 'pinnwand');
const needSql = file => `<div class="card"><p class="small" style="font-weight:700">🛠️ Dafür muss einmalig <b>supabase/${file}</b> im Supabase SQL Editor ausgeführt werden. Danach die App neu laden.</p></div>`;

/* ---------- Ideen-Pinnwand ---------- */
const IDEA_CATS = {
  wohnung: ['🏠', 'Wohnung'], anschaffungen: ['🛍️', 'Anschaffungen'], ausfluege: ['✈️', 'Ausflüge'], restaurants: ['🍽️', 'Restaurants'],
  geschenke: ['🎁', 'Geschenke'], baby: ['👶', 'Baby'], app: ['💡', 'App-Wünsche'],
};
const IDEA_STATUS = { idee: '💭 Idee', geplant: '📅 Geplant', erledigt: '✅ Erledigt' };
let iFilter = 'all', showDoneIdeas = false;
function ideaCard(i) {
  const [e, n] = IDEA_CATS[i.category] || ['📌', 'Sonstiges'];
  const paws = i.paws || [], mine = paws.includes(S.me);
  const link = /^https?:\/\//.test(i.link) ? `<a class="paw" href="${esc(i.link)}" target="_blank" rel="noopener" data-stop>🔗</a>` : '';
  return `<div class="idea ${i.status === 'erledigt' ? 'done' : ''}" data-idea="${i.id}" role="button" tabindex="0">
    <span class="cat">${e} ${n}</span><b>${esc(i.title)}</b>${i.body ? `<p>${esc(i.body)}</p>` : ''}
    <div class="foot2"><button class="paw ${mine ? 'on' : ''}" data-paw="${i.id}" aria-label="Pfote draufsetzen">🐾 ${paws.length || ''}</button>${link}
    <span class="small muted" style="margin-left:auto;font-weight:800">${esc(NAME(i.created_by)).slice(0, 3)}</span></div></div>`;
}
function renderIdeas() {
  if (S.missing?.includes('ideas')) { $('#ideas').innerHTML = needSql('004_pinnwand_rezepte.sql'); $('#i-chips').innerHTML = ''; $('#add-idea').hidden = true; return; }
  $('#add-idea').hidden = false;
  const open = S.ideas.filter(i => i.status !== 'erledigt');
  $('#i-chips').innerHTML = `<button class="chip ${iFilter === 'all' ? 'on' : ''}" data-f="all">Alle ${open.length || ''}</button>`
    + Object.entries(IDEA_CATS).map(([k, [e, n]]) => { const c = open.filter(i => i.category === k).length; return `<button class="chip ${iFilter === k ? 'on' : ''}" data-f="${k}">${e} ${n}${c ? ' ' + c : ''}</button>`; }).join('');
  const list = S.ideas.filter(i => iFilter === 'all' || i.category === iFilter);
  const sort = a => a.sort((x, y) => (y.paws?.length || 0) - (x.paws?.length || 0) || y.created_at.localeCompare(x.created_at));
  const planned = sort(list.filter(i => i.status === 'geplant')), ideas = sort(list.filter(i => i.status === 'idee')), done = list.filter(i => i.status === 'erledigt').sort((a, b) => (b.done_at || '').localeCompare(a.done_at || ''));
  const block = (title, arr) => arr.length ? `<div class="aisle">${title}</div><div class="ideas">${arr.map(ideaCard).join('')}</div>` : '';
  $('#ideas').innerHTML = (planned.length + ideas.length ? block('📅 Geplant', planned) + block('💭 Ideen', ideas) : `<p class="empty">${empty('ideas')}</p>`)
    + (done.length ? `<div class="aisle row" style="justify-content:space-between">✅ Erledigt (${done.length})<button class="link" id="toggle-done-ideas">${showDoneIdeas ? 'ausblenden' : 'anzeigen'}</button></div>${showDoneIdeas ? `<div class="ideas">${done.map(ideaCard).join('')}</div>` : ''}` : '');
}
const ideaFields = (withTask) => [
  [{ k: 'category', label: 'Kategorie', type: 'select', options: Object.entries(IDEA_CATS).map(([k, [e, n]]) => [k, `${e} ${n}`]) },
   { k: 'status', label: 'Status', type: 'select', options: Object.entries(IDEA_STATUS) }],
  { k: 'title', label: 'Idee', req: true, ph: 'z. B. Kinderwagen ausprobieren' },
  { k: 'body', label: 'Details (optional)', type: 'textarea', ph: 'Gedanken, Preis, Ort …' },
  { k: 'link', label: 'Link (optional)', type: 'url', ph: 'https://…' },
  ...(withTask ? [{ k: 'make_task', label: '🧹 Als Aufgabe anlegen<small>Landet im Putz-Parcours, die Idee wird auf „Geplant“ gesetzt</small>', type: 'checkbox' }] : []),
];
async function saveIdea(v, old) {
  const { make_task, ...patch } = v;
  if (make_task && patch.status === 'idee') patch.status = 'geplant';
  patch.done_at = patch.status === 'erledigt' ? (old?.done_at || new Date().toISOString()) : null;
  let row = old;
  if (old) await db.update('ideas', old.id, patch);
  else [row] = await db.insert('ideas', { ...patch, created_by: S.me, paws: [] });
  if (make_task) { await db.insert('tasks', { name: patch.title, points: 10, minutes: 30, assignee: 'b', due: today() }); toast('🧹 Als Aufgabe angelegt'); }
  if (patch.status === 'erledigt' && old?.status !== 'erledigt' && confirm('Erledigt! 🎉 Als Mäuse-Moment ins Tagebuch übernehmen?')) {
    await db.insert('diary', { body: patch.title, emoji: (IDEA_CATS[patch.category] || ['💛'])[0], day: today(), created_by: S.me });
    toast('📖 Im Tagebuch festgehalten');
  }
  return row;
}
$('#add-idea').onclick = () => sheet({
  title: 'Neue Idee 💡', fields: ideaFields(true), saveLabel: 'Anpinnen',
  values: { category: iFilter === 'all' ? 'wohnung' : iFilter, status: 'idee' }, onSave: v => saveIdea(v),
});
$('#i-chips').onclick = e => { const c = e.target.closest('.chip'); if (c) { iFilter = c.dataset.f; renderIdeas(); } };
$('#ideas').addEventListener('click', async e => {
  if (e.target.closest('[data-stop]')) return;
  if (e.target.closest('#toggle-done-ideas')) { showDoneIdeas = !showDoneIdeas; return renderIdeas(); }
  const pw = e.target.closest('[data-paw]');
  if (pw) {
    const i = S.ideas.find(x => x.id === pw.dataset.paw), paws = i.paws || [];
    const on = !paws.includes(S.me);
    i.paws = on ? [...paws, S.me] : paws.filter(x => x !== S.me); renderIdeas();
    if (on) crumbs(pw);
    return act(() => db.update('ideas', i.id, { paws: i.paws }));
  }
  const card = e.target.closest('[data-idea]'); if (!card) return;
  const i = S.ideas.find(x => x.id === card.dataset.idea);
  sheet({ title: 'Idee bearbeiten', fields: ideaFields(i.status !== 'erledigt'), values: i, onSave: v => saveIdea(v, i), onDelete: () => db.remove('ideas', i.id) });
});
function renderIdeaOfWeek() {
  const open = S.ideas.filter(i => i.status === 'idee').sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (!open.length) { $('#idea-week').innerHTML = ''; return; }
  const wk = Math.floor((weekStart() - new Date(2026, 0, 5)) / (7 * 864e5));
  const i = open[((wk % open.length) + open.length) % open.length], [e] = IDEA_CATS[i.category] || ['💡'];
  $('#idea-week').innerHTML = `<h2 class="sec">💡 Idee der Woche</h2><button class="card row" id="goto-ideas" style="width:100%;text-align:left;background:var(--cheese-soft);border:0"><span style="font-size:26px">${e}</span><span class="t"><b style="white-space:normal">${esc(i.title)}</b><small>Steht schon eine Weile auf der Pinnwand. Wie wär's? 🐾 ${(i.paws || []).length}</small></span><span class="muted">›</span></button>`;
}
$('#idea-week').onclick = e => { if (e.target.closest('#goto-ideas')) { showView('mehr'); showMPane('pinnwand'); } };

/* ---------- Rezeptbox ---------- */
const DEFAULT_SERVINGS = 4; // Abendessen + Mittag zum Mitnehmen
// Anteil der Zutaten, die im Vorrat sind (ohne Salz, Öl & Co.)
function stockInfo(r) {
  const parsed = r.ingredients.map(parseLine), chk = checkAgainstStock(parsed, S.stock_items).filter(x => x.status !== 'grund');
  const have = chk.filter(x => x.status !== 'fehlt').length;
  return { parsed, have, total: chk.length, share: chk.length ? have / chk.length : 0 };
}
const daysSinceCooked = r => (r.last_cooked ? daysBetween(r.last_cooked, today()) : 999);
let rSort = store.get('mm-rsort') || 'new';
function renderRecipes() {
  renderIdeaOfWeek(); renderPlan(); renderMenuToday();
  if (S.missing?.includes('recipes')) { $('#recipes').innerHTML = needSql('004_pinnwand_rezepte.sql'); return; }
  $$('#r-sort .chip').forEach(c => c.classList.toggle('on', c.dataset.s === rSort));
  const info = new Map(S.recipes.map(r => [r.id, stockInfo(r)]));
  const SORTS = {
    new: (a, b) => b.created_at.localeCompare(a.created_at),
    often: (a, b) => (b.cooked_count || 0) - (a.cooked_count || 0) || a.title.localeCompare(b.title),
    long: (a, b) => daysSinceCooked(b) - daysSinceCooked(a) || a.title.localeCompare(b.title),
    stock: (a, b) => info.get(b.id).share - info.get(a.id).share || a.title.localeCompare(b.title),
  };
  const list = S.recipes.slice().sort(SORTS[rSort] || SORTS.new);
  $('#recipe-cnt').textContent = list.length ? `${list.length} Rezepte` : '';
  $('#recipes').innerHTML = list.map(r => {
    const { parsed, have, total } = info.get(r.id), est = estimate(parsed, r.servings);
    const pin = r.plan_week === wkStr(0) ? ' · 📌 diese Woche' : r.plan_week === wkStr(1) ? ' · 📌 nächste Woche' : '';
    const last = r.last_cooked ? ` · zuletzt ${daysSinceCooked(r) === 0 ? 'heute' : `vor ${daysSinceCooked(r)} T.`}` : '';
    return `<button class="card recipe" data-recipe="${r.id}">${r.image ? `<img src="${esc(r.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : '<span class="ph">🍳</span>'}
      <span class="t"><b>${esc(r.title)}</b><small>≈ ${est.protein} g Eiweiß/Portion · ${have}/${total} im Vorrat${r.cooked_count ? ` · ${r.cooked_count}× gekocht` : ''}${rSort === 'long' ? last : ''}${pin}</small></span></button>`;
  }).join('') || `<p class="empty">${empty('recipes')}</p>`;
}
$('#r-sort').onclick = e => {
  const c = e.target.closest('[data-s]'); if (!c) return;
  rSort = c.dataset.s; store.set('mm-rsort', rSort); renderRecipes();
};

/* ---------- Wochenkarte: Rezepte werden nur markiert, die Rezeptbox bleibt vollständig ---------- */
const DAY_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const COOK = { p: ['P', 'Püßmaus kocht'], m: ['M', 'Müßmaus kocht'], b: ['👫', 'Ihr kocht zusammen'] };
const UNPLAN = { plan_week: null, plan_day: null, plan_cook: null, plan_done: false };
const wkStr = (off = 0) => { const d = weekStart(); d.setDate(d.getDate() + 7 * off); return d.toLocaleDateString('sv-SE'); };
const todayIdx = () => (new Date().getDay() + 6) % 7;
const hasPlan = () => DEMO || S.recipes.some(r => 'plan_week' in r); // Spalten erst nach supabase/006_*.sql
const plannedFor = off => S.recipes.filter(r => r.plan_week === wkStr(off))
  .sort((a, b) => (a.plan_day ?? 9) - (b.plan_day ?? 9) || a.title.localeCompare(b.title));
let planOff = 0, cleaning = false;
// Neue Woche: Gekochtes aus den Vorwochen wandert still zurück in die Box, Ungekochtes wird angeboten
async function cleanOldPlans() {
  const old = S.recipes.filter(r => r.plan_week && r.plan_week < wkStr(0) && r.plan_done);
  if (cleaning || !old.length) return;
  cleaning = true;
  try { for (const r of old) await db.update('recipes', r.id, UNPLAN); } finally { cleaning = false; }
}
function planRow(r) {
  const isToday = planOff === 0 && r.plan_day === todayIdx();
  const [av, who] = COOK[r.plan_cook] || ['', 'wer kocht? noch offen'];
  const day = r.plan_day == null ? 'irgendwann' : DAY_LONG[r.plan_day] + (isToday ? ' · heute!' : '');
  return `<div class="task ${r.plan_done ? 'waiting' : ''}">
    ${r.plan_done ? '<span class="check wait" aria-hidden="true">😋</span>' : `<button class="check" data-cooked="${r.id}" aria-label="${esc(r.title)} gekocht">${tick}</button>`}
    <button class="t plan-t" data-recipe="${r.id}"><b>${esc(r.title)}</b><small>${day} · ${who}${r.plan_done ? ' · gekocht' : ''}</small></button>
    <span class="av ${r.plan_cook === 'b' ? 'z' : r.plan_cook || ''}">${av}</span>
    <button class="more" data-plan="${r.id}" aria-label="Planung ändern">⋯</button></div>`;
}
// Vorschläge: lange nicht gekocht + viel im Vorrat
function planSuggestions() {
  return S.recipes.filter(r => !r.plan_week || r.plan_week < wkStr(0))
    .map(r => [r, Math.min(daysSinceCooked(r), 60) / 12 + stockInfo(r).share * 5])
    .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([r]) => r);
}
function renderPlan() {
  const el = $('#plan');
  $('#plan-wk').hidden = !hasPlan() || S.missing?.includes('recipes');
  if (S.missing?.includes('recipes')) { el.innerHTML = ''; return; }
  if (!hasPlan()) { el.innerHTML = S.recipes.length ? needSql('006_wochenkarte.sql') : `<p class="empty">Erst ein paar Rezepte sammeln, dann hier für die Woche anpinnen. 📌</p>`; return; }
  cleanOldPlans().catch(console.error);
  $$('#plan-wk button').forEach(b => b.classList.toggle('on', Number(b.dataset.w) === planOff));
  $('#plan-range').textContent = `${fmtDay(wkStr(planOff))} – ${fmtDay(addDays(wkStr(planOff), 6))}`;
  const list = plannedFor(planOff);
  const left = planOff === 0 ? S.recipes.filter(r => r.plan_week && r.plan_week < wkStr(0) && !r.plan_done) : [];
  let h = '';
  if (left.length) h += `<div class="card" style="background:var(--cheese-soft);border:0;margin-bottom:10px"><b class="small">Letzte Woche nicht gekocht. Mitnehmen?</b>`
    + left.map(r => `<div class="row" style="margin-top:8px;gap:6px"><span class="t" style="flex:1;min-width:0"><b style="white-space:normal">${esc(r.title)}</b></span><button class="btn pink" style="width:auto;padding:8px 12px" data-carry="${r.id}">📌 Ja</button><button class="btn soft" style="width:auto;padding:8px 12px" data-unplan="${r.id}">Nein</button></div>`).join('') + '</div>';
  h += list.length ? `<div class="card flush">${list.map(planRow).join('')}</div>`
    : `<p class="empty">${planOff ? 'Für nächste Woche ist noch nichts angepinnt. Vorplanen spart Mäuse! 🐭' : empty('plan')}</p>`;
  if (list.some(r => !r.plan_done)) h += `<button class="btn pink" id="plan-shop" style="margin-top:10px">🛒 Zutaten für ${planOff ? 'nächste' : 'diese'} Woche</button>`;
  const sug = list.length < 4 ? planSuggestions() : [];
  if (sug.length) h += `<p class="small muted" style="margin:12px 4px 6px;font-weight:800">💡 Vorschläge: lange nicht gekocht oder viel im Vorrat</p><div class="chips">${sug.map(r => `<button class="chip" data-plan="${r.id}">📌 ${esc(r.title)}</button>`).join('')}</div>`;
  el.innerHTML = h;
}
$('#plan-wk').onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; planOff = Number(b.dataset.w); renderPlan(); };
function planSheet(r) {
  const cur = r.plan_week && r.plan_week >= wkStr(0);
  sheet({
    title: `📌 ${esc(r.title)}`, saveLabel: cur ? 'Speichern' : 'Anpinnen',
    fields: [
      { k: 'plan_week', label: 'Welche Woche?', type: 'select', options: [[wkStr(0), `Diese Woche (ab ${fmtDay(wkStr(0))})`], [wkStr(1), `Nächste Woche (ab ${fmtDay(wkStr(1))})`]] },
      [{ k: 'plan_day', label: 'Tag (optional)', type: 'select', num: true, options: [['null', 'irgendwann'], ...DAY_LONG.map((d, i) => [i, d])] },
       { k: 'plan_cook', label: 'Wer kocht?', type: 'select', options: [['b', '👫 Zusammen'], ['p', 'Püßmaus'], ['m', 'Müßmaus']] }],
    ],
    values: { plan_week: cur ? r.plan_week : wkStr(planOff), plan_day: r.plan_day ?? 'null', plan_cook: r.plan_cook || 'b' },
    onSave: async v => { await db.update('recipes', r.id, { ...v, plan_done: r.plan_week === v.plan_week ? r.plan_done : false }); toast(`📌 Auf der Wochenkarte${v.plan_day == null ? '' : ` für ${DAY_LONG[v.plan_day]}`}`); },
    onDelete: cur ? () => db.update('recipes', r.id, UNPLAN) : undefined, delLabel: 'Abpinnen', delConfirm: '',
  });
}
// Zutaten aller ungekochten Rezepte der Woche zusammenrechnen und mit dem Vorrat abgleichen
function planShop() {
  const agg = new Map();
  for (const r of plannedFor(planOff).filter(x => !x.plan_done)) {
    const f = DEFAULT_SERVINGS / (Number(r.servings) || 2);
    for (const x of checkAgainstStock(r.ingredients.map(parseLine), S.stock_items)) {
      if (x.status === 'grund') continue;
      // "Zwiebel" + "Zwiebeln" zusammenfassen: Mehrzahl-n/-s abschneiden
      const k = x.key.toLowerCase().replace(/(?<=[a-zäöüß]{3})[ns]$/, '') + '|' + (x.unit || ''), add = x.qty == null ? null : x.qty * f, a = agg.get(k);
      if (!a) agg.set(k, { ...x, sq: add, from: [r.title] });
      else { a.sq = a.sq == null || add == null ? null : a.sq + add; if (!a.from.includes(r.title)) a.from.push(r.title); }
    }
  }
  const ORDER = { fehlt: 0, knapp: 1, da: 2 };
  const items = [...agg.values()].sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.key.localeCompare(b.key));
  const sel = new Set(items.map((x, i) => (x.status === 'da' ? -1 : i)).filter(i => i >= 0));
  infoSheet(`🛒 Zutaten für ${planOff ? 'nächste' : 'diese'} Woche`,
    `<p class="small muted" style="font-weight:700">Für je ${DEFAULT_SERVINGS} Portionen zusammengerechnet. Was fehlt oder knapp ist, ist schon angehakt.</p>
     <div class="legend2"><span>✅ da</span><span>⚠️ knapp</span><span>🛒 fehlt</span></div>`
    + items.map((x, i) => `<label class="ing"><input type="checkbox" data-pi="${i}" ${sel.has(i) ? 'checked' : ''}><span class="q">${esc(fmtQty(x.sq, x.unit))}</span><span class="n">${esc(x.name)}<small class="muted" style="display:block;font-weight:600">${esc(x.from.join(', '))}</small></span><span class="s">${STATUS_ICON[x.status]}</span></label>`).join(''),
    [{ label: '🛒 Auf die Liste', cls: 'pink', onClick: async () => {
      const chosen = $$('#sheet-form [data-pi]').filter(c => c.checked).map(c => items[Number(c.dataset.pi)]);
      if (!chosen.length) return toast('Nichts ausgewählt.');
      const n = await addIngredientsToList(chosen.map(x => ({ ...x, src: x.from.join(', ') })), 'Wochenkarte');
      $('#sheet').close(); toast(`🛒 ${n.added} neu auf der Liste${n.merged ? `, ${n.merged} zusammengefasst` : ''}`, DUR.important);
    } }]);
}
$('#plan').addEventListener('click', e => {
  const id = x => S.recipes.find(r => r.id === x);
  const b = e.target.closest('[data-carry],[data-unplan],[data-plan],[data-cooked],#plan-shop'); if (!b) return;
  if (b.id === 'plan-shop') return planShop();
  if (b.dataset.carry) return act(() => db.update('recipes', b.dataset.carry, { plan_week: wkStr(0), plan_done: false }));
  if (b.dataset.unplan) return act(() => db.update('recipes', b.dataset.unplan, UNPLAN));
  if (b.dataset.plan) return planSheet(id(b.dataset.plan));
  if (b.dataset.cooked) { const r = id(b.dataset.cooked); crumbs(b); return cookRecipe(r, checkAgainstStock(r.ingredients.map(parseLine), S.stock_items)); }
});
// Auf "Heute": was steht heute auf der Karte?
function renderMenuToday() {
  const list = hasPlan() ? S.recipes.filter(x => x.plan_week === wkStr(0) && x.plan_day === todayIdx() && !x.plan_done) : [];
  $('#menu-today').innerHTML = list.length ? `<h2 class="sec">Heute im Mausbau-Menü 🍽️</h2>` + list.map(x => {
    const who = x.plan_cook === 'b' ? 'Ihr kocht heute zusammen 👫' : x.plan_cook === S.me ? 'Du bist heute Chefkoch-Maus 👨‍🍳' : x.plan_cook ? `${NAME(x.plan_cook)} kocht heute für dich 😋` : 'Wer kocht? Noch offen';
    return `<button class="card row" data-recipe="${x.id}" style="width:100%;text-align:left;background:var(--cheese-soft);border:0;margin-bottom:8px">${x.image ? `<img src="${esc(x.image)}" alt="" style="width:44px;height:44px;border-radius:12px;object-fit:cover" referrerpolicy="no-referrer">` : '<span style="font-size:26px">🍳</span>'}<span class="t"><b style="white-space:normal">${esc(x.title)}</b><small>${who}</small></span><span class="muted">›</span></button>`;
  }).join('') : '';
}
const STATUS_ICON = { da: '✅', knapp: '⚠️', fehlt: '🛒', grund: '🧂' };

// Rezeptansicht: data = { title, image, url, servings, ingredients[] }, saved = Datenbankzeile (falls schon gespeichert)
function openRecipe(data, saved) {
  let target = DEFAULT_SERVINGS;
  const parsed = data.ingredients.map(parseLine);
  const selected = new Set();
  const chk0 = checkAgainstStock(parsed, S.stock_items);
  chk0.forEach((x, i) => { if (x.status === 'fehlt' || x.status === 'knapp') selected.add(i); });
  const body = () => {
    const f = target / (Number(data.servings) || 2), chk = checkAgainstStock(parsed, S.stock_items);
    const est = estimate(parsed, data.servings), warn = pregnancyWarnings(parsed);
    return `${data.image ? `<img class="hero-img" src="${esc(data.image)}" alt="" referrerpolicy="no-referrer">` : ''}
      ${data.url ? `<a href="${esc(data.url)}" target="_blank" rel="noopener">${/kptncook/.test(data.url) ? 'In KptnCook öffnen ↗' : 'Originalrezept öffnen ↗'}</a>` : ''}
      <div class="row" style="justify-content:space-between"><span class="servings"><button type="button" data-sv="-1" aria-label="weniger Portionen">−</button><b>${target} Portionen</b><button type="button" data-sv="1" aria-label="mehr Portionen">+</button></span><span class="small muted">Original: ${data.servings}</span></div>
      <p class="small" style="font-weight:800">≈ ${est.protein} g Eiweiß · ${est.kcal} kcal pro Portion <span class="muted">(geschätzt${est.known < .7 ? ', unvollständig' : ''})</span></p>
      ${est.protein < 25 ? '<p class="small muted">💡 Eiweiß-Boost: Skyr- oder Joghurt-Topping, ein Ei oder Kichererbsen dazu (+8–12 g).</p>' : ''}
      ${warn.length ? `<p class="small" style="color:var(--red);font-weight:800">🤰 ${warn.join(' · ')}</p>` : ''}
      <div class="legend2"><span>✅ da</span><span>⚠️ knapp</span><span>🛒 fehlt</span><span>🧂 Grundvorrat</span></div>
      <div>${chk.map((x, i) => `<label class="ing"><input type="checkbox" data-ing="${i}" ${selected.has(i) ? 'checked' : ''}><span class="q">${esc(fmtQty(x.qty == null ? null : x.qty * f, x.unit))}</span><span class="n">${esc(x.name)}</span><span class="s" title="${x.status}">${STATUS_ICON[x.status]}</span></label>`).join('')}</div>`;
  };
  const rerender = () => { $('#rx-body').innerHTML = body(); };
  const ensureSaved = async () => {
    if (saved) return saved;
    [saved] = await db.insert('recipes', { title: data.title, source_url: data.url || '', image: data.image || '', servings: Number(data.servings) || 2, ingredients: data.ingredients, created_by: S.me });
    return saved;
  };
  const actions = [
    { label: `🛒 Auf die Liste`, cls: 'pink', onClick: async () => {
      if (!selected.size) return toast('Nichts ausgewählt. Häkchen bei den Zutaten setzen.');
      await ensureSaved();
      const f = target / (Number(data.servings) || 2);
      const n = await addIngredientsToList([...selected].map(i => ({ ...parsed[i], sq: parsed[i].qty == null ? null : parsed[i].qty * f })), data.title);
      $('#sheet').close(); toast(`🛒 ${n.added} neu auf der Liste${n.merged ? `, ${n.merged} zusammengefasst` : ''}`, DUR.important);
    } },
    ...(saved && hasPlan() ? [{ label: saved.plan_week >= wkStr(0) ? '📌 Geplant' : '📌 Planen', onClick: () => planSheet(saved) }] : []),
    ...(saved ? [{ label: '🍳 Gekocht!', onClick: () => cookRecipe(saved, chk0) }]
      : [{ label: '💾 Speichern', onClick: async () => { await ensureSaved(); $('#sheet').close(); toast('💾 In der Rezeptbox gespeichert'); } }]),
    ...(saved ? [{ label: '🗑️', onClick: async () => { if (confirm('Rezept aus der Rezeptbox löschen?')) { await db.remove('recipes', saved.id); $('#sheet').close(); } } }] : []),
  ];
  infoSheet(esc(data.title), '<div id="rx-body" style="display:flex;flex-direction:column;gap:10px"></div>', actions);
  rerender();
  $('#rx-body').addEventListener('click', e => {
    const sv = e.target.closest('[data-sv]');
    if (sv) { target = Math.min(12, Math.max(1, target + Number(sv.dataset.sv))); rerender(); }
  });
  $('#rx-body').addEventListener('change', e => {
    const c = e.target.closest('[data-ing]'); if (!c) return;
    c.checked ? selected.add(Number(c.dataset.ing)) : selected.delete(Number(c.dataset.ing));
  });
}
// Zutaten auf die Einkaufsliste; gleiche Artikel werden zusammengefasst
async function addIngredientsToList(items, title) {
  let added = 0, merged = 0;
  for (const it of items) {
    const qtyTxt = fmtQty(it.sq, it.unit);
    const ex = S.shopping_items.find(x => !x.done && (matchesStock(it.key, x.name) || matchesStock(x.name, it.key)));
    if (ex) {
      const p = parseLine(`${ex.qty || ''} x`);
      const q = p.qty != null && p.unit === it.unit && it.sq != null ? fmtQty(p.qty + it.sq, it.unit) : [ex.qty, qtyTxt].filter(Boolean).join(' + ');
      await db.update('shopping_items', ex.id, { qty: q, source: ex.source || `für: ${it.src || title}` });
      ex.qty = q; merged++;
    } else {
      await db.insert('shopping_items', { name: it.key, qty: qtyTxt, add_qty: 1, aisle: guessAisle(it.key), source: `für: ${it.src || title}`, created_by: S.me });
      added++;
    }
  }
  return { added, merged };
}
// Gekocht: Vorrat abziehen, Käse verdienen, Zähler hochsetzen
function cookRecipe(r, chk) {
  const used = [...new Map(chk.filter(x => x.stock && Number(x.stock.qty) > 0).map(x => [x.stock.id, x.stock])).values()];
  // Auf der Wochenkarte (diese oder letzte Woche): als gekocht markieren; "zusammen" teilt den Käse
  const onPlan = r.plan_week && r.plan_week <= wkStr(0), team = onPlan && r.plan_cook === 'b';
  infoSheet(`🍳 ${esc(r.title)} gekocht?`,
    (used.length ? `<p class="small muted" style="font-weight:700">Was ist dabei aufgebraucht worden? Wird je 1 vom Vorrat abgezogen.</p>`
      + used.map(s => `<label class="ing"><input type="checkbox" data-use="${s.id}" checked><span class="n">${esc(s.name)}</span><span class="small muted">noch ${s.qty} ${esc(s.unit)}</span></label>`).join('')
      : '<p class="small muted">Keine Vorratsartikel betroffen.</p>') + `<p class="small" style="font-weight:800">Kochen zählt als Haushalt: +15 🧀${team ? ', geteilt zwischen euch 👫' : ''}</p>`,
    [{ label: '🍳 Ja, gekocht!', cls: 'pink', onClick: async () => {
      const ids = $$('#sheet-form [data-use]').filter(c => c.checked).map(c => c.dataset.use);
      for (const id of ids) { const s = S.stock_items.find(x => x.id === id); if (s) await db.update('stock_items', id, { qty: Math.max(0, Number(s.qty) - 1) }); }
      await db.update('recipes', r.id, { cooked_count: (r.cooked_count || 0) + 1, last_cooked: today(), ...(onPlan ? { plan_done: true } : {}) });
      const task = { name: `„${r.title}“ gekocht`, points: 15 };
      const logs = team ? await logTogether({ id: null, name: task.name, points: 15 }) : await db.insert('task_log', { task_name: task.name, points: 15, by_who: S.me });
      $('#sheet').close(); lastDone = null; praise(task, logs);
    } }]);
}
async function importFrom(url) {
  url = findUrl(url) || url;
  if (!/^https?:\/\//.test(url)) return toast('Das sieht nicht nach einem Link aus 🤔');
  const dup = S.recipes.find(r => r.source_url && (r.source_url === url));
  if (dup) { toast('Steht schon in der Rezeptbox 📦'); return openRecipe({ ...dup, url: dup.source_url }, dup); }
  $('#import-hint').textContent = '⏳ Rezept wird geholt …';
  try {
    const data = await db.importRecipe(url);
    if (!data?.ingredients?.length) throw new Error('Keine Zutaten gefunden. Tipp: „Zutaten als Text“.');
    const dup2 = S.recipes.find(r => r.source_url === data.url);
    if (dup2) { toast('Steht schon in der Rezeptbox 📦'); return openRecipe({ ...dup2, url: dup2.source_url }, dup2); }
    $('#import-url').value = '';
    openRecipe(data);
  } catch (e) { toast('Hoppla: ' + e.message, DUR.important); }
  finally { $('#import-hint').textContent = 'In KptnCook auf „Teilen“ tippen und Milzmäuse wählen, oder den Link kopieren und hier einfügen.'; }
}
$('#f-import').onsubmit = e => { e.preventDefault(); importFrom($('#import-url').value.trim()); };
$('#paste-link').onclick = async () => {
  try { const t = await navigator.clipboard.readText(); if (!t) throw new Error(); $('#import-url').value = findUrl(t) || t; importFrom(t); }
  catch { toast('Zwischenablage nicht lesbar: lange ins Feld tippen und „Einsetzen“ wählen.', DUR.important); $('#import-url').focus(); }
};
$('#paste-text').onclick = () => sheet({
  title: '✍️ Zutaten als Text', saveLabel: 'Weiter',
  fields: [{ k: 'title', label: 'Rezeptname', req: true }, { k: 'servings', label: 'Für wie viele Portionen?', type: 'number', def: 2 },
    { k: 'ingredients', label: 'Zutaten (eine pro Zeile)', type: 'textarea', req: true, ph: '200 g Feta\n2 Zwiebeln\n1 EL Olivenöl' },
    { k: 'url', label: 'Link (optional)', type: 'url' }],
  onSave: v => setTimeout(() => openRecipe({ title: v.title, servings: v.servings || 2, ingredients: splitLines(v.ingredients), url: v.url, image: '' }), 50),
});
document.addEventListener('click', e => {
  const r = e.target.closest('[data-recipe]'); if (!r) return;
  const x = S.recipes.find(y => y.id === r.dataset.recipe); if (x) openRecipe({ ...x, url: x.source_url }, x);
});

/* ---------- Mauseloch: Infos ---------- */
const NOTE_FIELDS = [[{ k: 'emoji', label: 'Emoji', max: 4, def: '📌' }, { k: 'pinned', label: 'Oben anpinnen', type: 'checkbox' }], { k: 'title', label: 'Titel', req: true, ph: 'z. B. Müllabfuhr' }, { k: 'body', label: 'Inhalt', type: 'textarea', ph: 'Alles, was sonst im Chat verloren geht …' }];
function renderNotes() {
  const list = S.notes.slice().sort((a, b) => (b.pinned - a.pinned) || b.created_at.localeCompare(a.created_at));
  $('#notes').innerHTML = list.map(n => `<button class="card note" data-note="${n.id}"><b>${esc(n.emoji)} ${esc(n.title)}${n.pinned ? ' 📌' : ''}</b><span>${esc(n.body)}</span></button>`).join('')
    + '<button class="card note add-note" id="add-note">+ Info</button>';
}
$('#notes').onclick = e => {
  if (e.target.closest('#add-note')) return sheet({ title: 'Neue Info', fields: NOTE_FIELDS, saveLabel: 'Anlegen', onSave: v => db.insert('notes', { ...v, created_by: S.me }) });
  const b = e.target.closest('[data-note]'); if (!b) return;
  const n = S.notes.find(x => x.id === b.dataset.note);
  sheet({ title: 'Info bearbeiten', fields: NOTE_FIELDS, values: n, onSave: v => db.update('notes', n.id, v), onDelete: () => db.remove('notes', n.id) });
};

/* ---------- Tagebuch ---------- */
const EMOS = ['💛', '😂', '🍝', '🌳', '👶', '🎉', '✈️', '🥰'];
let emo = EMOS[0];
$('#emo').innerHTML = EMOS.map((x, i) => `<button type="button" class="${i ? '' : 'on'}">${x}</button>`).join('');
$('#emo').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; emo = b.textContent;
  $$('#emo button').forEach(x => x.classList.toggle('on', x === b));
};
function renderDiary() {
  const list = S.diary.slice().sort((a, b) => b.day.localeCompare(a.day) || b.created_at.localeCompare(a.created_at));
  $('#diary').innerHTML = list.map(x => `<div class="entry"><div class="card"><div style="flex:1;min-width:0"><div class="d">${x.day === today() ? 'Heute' : fmtDay(x.day)} · ${esc(NAME(x.created_by))}</div><p>${esc(x.emoji)} ${esc(x.body)}</p></div><button class="more" data-diary="${x.id}" aria-label="Bearbeiten">⋯</button></div></div>`).join('')
    || `<p class="empty">${empty('diary')}</p>`;
}
$('#f-diary').onsubmit = e => {
  e.preventDefault(); const v = $('#diary-in').value.trim(); if (!v) return;
  $('#diary-in').value = '';
  act(async () => { await db.insert('diary', { body: v, emoji: emo, day: today(), created_by: S.me }); toast(pick(TOAST.diary)); });
};
$('#diary').onclick = e => {
  const b = e.target.closest('[data-diary]'); if (!b) return;
  const x = S.diary.find(d => d.id === b.dataset.diary);
  sheet({
    title: 'Moment bearbeiten',
    fields: [[{ k: 'emoji', label: 'Emoji', max: 4 }, { k: 'day', label: 'Tag', type: 'date' }], { k: 'body', label: 'Was war schön?', type: 'textarea', req: true }],
    values: x, onSave: v => db.update('diary', x.id, v), onDelete: () => db.remove('diary', x.id),
  });
};

/* ---------- Baby-Checkliste ---------- */
const BABY_FIELDS = [{ k: 'name', label: 'Was?', req: true }, { k: 'hint', label: 'Hinweis' }, [{ k: 'due_label', label: 'Bis wann?', ph: 'z. B. bis März' }, { k: 'sort', label: 'Reihenfolge', type: 'number', def: 10 }], { k: 'urgent', label: '🚨 Dringend', type: 'checkbox' }];
function renderBaby() {
  const list = S.baby_todos.slice().sort((a, b) => (a.done - b.done) || a.sort - b.sort);
  $('#baby').innerHTML = list.map(b => `<div class="task ${b.done ? 'done' : ''}" data-baby="${b.id}"><button class="check bcheck" aria-label="${esc(b.name)} erledigt">${tick}</button><div class="t wrap"><b>${esc(b.name)}</b><small>${esc(b.hint)}</small></div>${b.done ? '' : `<span class="tag ${b.urgent ? 'red' : 'cheese'}">${esc(b.due_label || 'offen')}</span>`}<button class="more" data-edit-baby="${b.id}" aria-label="Bearbeiten">⋯</button></div>`).join('')
    || `<p class="empty">${empty('baby')}</p>`;
}
$('#baby').addEventListener('click', e => {
  e.stopPropagation(); // nicht als Haushaltsaufgabe behandeln
  const ed = e.target.closest('[data-edit-baby]');
  if (ed) {
    const b = S.baby_todos.find(x => x.id === ed.dataset.editBaby);
    return sheet({ title: 'Punkt bearbeiten', fields: BABY_FIELDS, values: b, onSave: v => db.update('baby_todos', b.id, v), onDelete: () => db.remove('baby_todos', b.id) });
  }
  const c = e.target.closest('.bcheck'); if (!c) return;
  const b = S.baby_todos.find(x => x.id === c.closest('[data-baby]').dataset.baby);
  if (!b.done) { crumbs(c); toast(pick(TOAST.baby)); }
  act(() => db.update('baby_todos', b.id, { done: !b.done }));
});
$('#add-baby').onclick = () => sheet({ title: 'Neuer Punkt', fields: BABY_FIELDS, saveLabel: 'Anlegen', onSave: v => db.insert('baby_todos', v) });

/* ---------- Einstellungen ---------- */
function renderSettings() { $('#invite-code').textContent = S.household.invite_code; }
$('#edit-due').onclick = () => sheet({
  title: 'Geburtstermin', fields: [{ k: 'due_date', label: 'Errechneter Termin', type: 'date', req: true }],
  values: S.household, onSave: v => db.updateHousehold(S.household.id, v),
});
$('#sign-out').onclick = async () => {
  if (!confirm(DEMO ? 'Demo zurücksetzen? Alle Demo-Daten werden gelöscht.' : 'Wirklich abmelden?')) return;
  await db.signOut(); location.reload();
};

/* ============ Navigation ============ */
function showView(v) {
  $$('#tabs button').forEach(x => x.classList.toggle('on', x.dataset.v === v));
  $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v));
  scrollTo({ top: 0 });
}
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) showView(b.dataset.v); };

/* ============ Los geht's ============ */
const APP_VERSION = 'v15'; // gleich halten mit VERSION in sw.js
$('.foot').textContent = `Die Milzmäuse ${APP_VERSION} · mausgezeichnet mit 🧀 gebaut`;
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  // Kommt eine neue Version, einmal automatisch neu laden, damit alte und neue Dateien nicht gemischt laufen
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
}
(async () => {
  try {
    db = await createDb();
    // Nach jeder eigenen Änderung sofort neu laden (zusätzlich zum Live-Sync)
    for (const m of ['insert', 'update', 'remove']) {
      const f = db[m];
      db[m] = async (t, ...a) => { const r = await f(t, ...a); scheduleReload(t); return r; };
    }
    const uh = db.updateHousehold;
    db.updateHousehold = async (...a) => { const r = await uh(...a); scheduleReload('households'); return r; };
    await route();
  }
  catch (e) {
    console.error(e);
    showAuth('login'); authErr('Verbindung fehlgeschlagen: ' + e.message);
  }
})();
