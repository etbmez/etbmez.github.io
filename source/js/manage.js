// المرحلة الثالثة: الورشات، العمال، الحضور
import * as fb from './firebase.js';
import { icon } from './icons.js';

export const manage = (() => {
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' }).format(new Date());
  const STATUS = { present: 'حاضر', absent: 'غائب', late: 'متأخر', half: 'نصف يوم' };
  const SITE = { active: 'نشطة', stopped: 'متوقفة', done: 'مكتملة' };
  let me, sites = [], users = [], workers = [], wages = [], transfers = [], records = [], todays = [];
  let ui = {}, stops = [], workerStops = [], attStop = null, attKey = '', toast = () => {}, draw = () => {};

  const admin = () => me?.role === 'admin';
  const sees = () => me?.role === 'admin' || me?.role === 'viewer';
  const viewer = () => me?.role === 'viewer';
  const fail = e => toast(e.code === 'permission-denied' ? 'ليست لديك صلاحية (تأكد من نشر القواعد الجديدة)' : 'خطأ: ' + e.code);
  const siteName = id => sites.find(s => s.id === id)?.name ?? 'بدون ورشة';
  const userName = id => users.find(u => u.id === id)?.name ?? (id === me.id ? me.name : '—');
  const supervisors = s => s.supervisorIds ?? (s.supervisorId ? [s.supervisorId] : []);
  const wageOf = id => wages.find(w => w.id === id)?.amount;
  const opt = (value, label, selected) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
  const head = (t, s, add) => `<div class="head"><div><h1>${t}</h1><p>${s}</p></div>${add ? `<button class="btn" data-act="${add[0]}">${icon('plus')}${add[1]}</button>` : ''}</div>`;
  const empty = t => `<div class="card empty"><strong>${t}</strong></div>`;
  const field = (label, name, value = '', attrs = '') => `<label class="field">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
  const select = (label, name, options) => `<label class="field">${label}<select name="${name}">${options}</select></label>`;
  const chips = list => `<div class="chips">${list.map(([l, v]) => `<div class="chip"><b>${v}</b>${l}</div>`).join('')}</div>`;

  // العامل المحذوف يختفي من القوائم وتبقى سجلاته القديمة
  const live = () => workers.filter(w => !w.deleted);
  function subscribeWorkers() {
    workerStops.forEach(s => s()); workerStops = []; workers = [];
    if (sees()) return workerStops.push(fb.watchWhere('workers', [], l => { workers = l; draw(); }, fail));
    const parts = {};
    sites.forEach(s => workerStops.push(fb.watchWhere('workers', [['siteId', s.id]], l => {
      parts[s.id] = l; workers = Object.values(parts).flat(); draw();
    }, fail)));
  }
  function start(profile, hooks) {
    stop();
    me = profile; toast = hooks.toast; draw = hooks.draw;
    if (!sees()) return;
    subscribeWorkers();
    stops.push(fb.watchWhere('wages', [], l => { wages = l; draw(); }, fail));
    stops.push(fb.watchWhere('transfers', [], l => { transfers = l; draw(); }, fail));
    stops.push(fb.watchWhere('attendance', [['date', today()]], l => { todays = l; draw(); }, fail));
  }
  function stop() {
    [...stops, ...workerStops, attStop].forEach(s => s?.());
    dayStop?.(); dayStop = null; dayKey = ''; dayRows = [];
    stops = []; workerStops = []; attStop = null; attKey = ''; ui = {};
    sites = []; users = []; workers = []; wages = []; transfers = []; records = []; todays = []; me = null;
  }
  function setSites(list) { sites = list; if (!sees()) subscribeWorkers(); }
  function setUsers(list) { users = list; }

  /* ---------- الورشات ---------- */
  function sitesView(id) {
    if (ui.edit === 'site') return siteForm();
    const s = sites.find(x => x.id === id);
    if (s) {
      const team = live().filter(w => w.siteId === s.id);
      return head(esc(s.name), `${esc(s.code)} · ${esc(s.location)}`) + `<div class="card">
        <p>الحالة: <b>${SITE[s.status]}</b></p>${sees() ? `<p>المسؤولون: ${esc(supervisors(s).map(userName).join('، ') || 'غير معيّن')}</p>` : ''}
        ${s.notes ? `<p>${esc(s.notes)}</p>` : ''}
        ${admin() ? `<br><button class="btn" data-act="editSite" data-id="${s.id}">تعديل</button>` : ''}</div>
        <br><h2>عمال الورشة (${team.length})</h2>${team.map(workerRow).join('') || empty('لا يوجد عمال')}`;
    }
    return head('الورشات', `${sites.length} ورشة`, admin() && ['newSite', 'ورشة جديدة']) + (sites.map(x =>
      `<a class="card row" href="#/sites/${x.id}"><div><b>${esc(x.name)}</b><small>${esc(x.location)} · ${SITE[x.status]}</small></div>
       <span class="pill">${live().filter(w => w.siteId === x.id).length} عامل</span></a>`).join('') || empty('لا توجد ورشات'));
  }
  function siteForm() {
    const s = sites.find(x => x.id === ui.id) ?? { status: 'active' };
    return head(ui.id ? 'تعديل الورشة' : 'ورشة جديدة', '') + `<form class="card" id="siteForm">
      ${field('اسم الورشة', 'name', s.name, 'required')}${field('رمز الورشة', 'code', s.code, 'required')}
      ${field('الموقع', 'location', s.location, 'required')}
      <fieldset class="checks"><legend>مسؤولو الورشة (يمكن اختيار أكثر من واحد)</legend>${users.filter(u => u.role === 'supervisor' && u.active).map(u =>
        `<label><input type="checkbox" name="supervisorIds" value="${esc(u.id)}" ${supervisors(s).includes(u.id) ? 'checked' : ''}>${esc(u.name)}</label>`).join('') || '<p>أنشئ حساب مسؤول ورشة أولاً</p>'}</fieldset>
      ${select('الحالة', 'status', Object.entries(SITE).map(([k, v]) => opt(k, v, s.status)).join(''))}
      ${field('ملاحظات', 'notes', s.notes)}
      <button class="btn block">حفظ</button><button type="button" class="link" data-act="cancel">إلغاء</button></form>`;
  }

  /* ---------- العمال ---------- */
  const workerRow = w => `<div class="card row"><div class="who"><span class="av">${esc(w.name.trim()[0] ?? '')}</span><div><b>${esc(w.name)}</b><small>${esc(siteName(w.siteId))}${w.active ? '' : ' · غير نشط'}${
    w.kind === 'job' ? ' · حسب العمل' : sees() && wageOf(w.id) != null ? ` · ${wageOf(w.id)} دج/يوم` : ''}${w.phone ? ` · ${esc(w.phone)}` : ''}</small></div></div>${
    admin() ? `<button class="btn" data-act="editWorker" data-id="${w.id}">تعديل</button>` : ''}</div>`;
  const found = () => live().filter(w => (!ui.filter || w.siteId === ui.filter) && w.name.includes(ui.search ?? ''))
    .sort((a, b) => a.name.localeCompare(b.name, 'ar')).map(workerRow).join('') || empty('لا يوجد عمال');
  function workersView() {
    if (ui.edit === 'worker') return workerForm();
    return head('العمال', `${live().length} عامل`, admin() && ['newWorker', 'عامل جديد']) +
      `<div class="filters">${select('الورشة', 'filter', opt('', 'كل الورشات', ui.filter) + sites.map(s => opt(s.id, s.name, ui.filter)).join(''))}
      <label class="field">بحث<input type="search" name="search" value="${esc(ui.search)}" placeholder="الاسم واللقب"></label></div><div id="workerList">${found()}</div>`;
  }
  function workerForm() {
    const w = workers.find(x => x.id === ui.id) ?? { joined: today(), active: true };
    const moves = transfers.filter(t => t.workerId === ui.id).sort((a, b) => b.date.localeCompare(a.date));
    return head(ui.id ? 'تعديل العامل' : 'عامل جديد', '') + `<form class="card" id="workerForm">
      ${field('الاسم واللقب', 'name', w.name, 'required')}${field('الهاتف (اختياري)', 'phone', w.phone, 'type="tel" dir="ltr"')}
      ${ui.id ? `<p>نوع العامل: <b>${w.kind === 'job' ? 'عامل حسب العمل' : 'عامل بالأجرة اليومية'}</b></p><input type="hidden" name="kind" value="${w.kind === 'job' ? 'job' : 'daily'}">`
        : select('نوع العامل', 'kind', opt('daily', 'عامل بالأجرة اليومية', ui.kind ?? 'daily') + opt('job', 'عامل حسب العمل', ui.kind ?? 'daily'))}
      ${w.kind === 'job' ? '' : `<div id="wageField"${!ui.id && ui.kind === 'job' ? ' hidden' : ''}>${field('الأجرة اليومية (دج)', 'wage', wageOf(ui.id), `type="number" min="0" inputmode="numeric" ${!ui.id && ui.kind === 'job' ? 'disabled' : 'required'}`)}</div>`}
      ${select('الورشة الحالية', 'siteId', opt('', 'بدون ورشة', w.siteId) + sites.map(s => opt(s.id, s.name, w.siteId)).join(''))}
      ${field('تاريخ الالتحاق', 'joined', w.joined, 'type="date" required')}
      ${select('الحالة', 'active', opt('1', 'نشط', w.active ? '1' : '0') + opt('0', 'غير نشط', w.active ? '1' : '0'))}
      ${field('ملاحظات', 'notes', w.notes)}
      <button class="btn block">حفظ</button><button type="button" class="link" data-act="cancel">إلغاء</button>
      ${ui.id ? `<button type="button" class="link danger" data-act="deleteWorker" data-id="${ui.id}">حذف العامل</button>` : ''}</form>
      ${moves.length ? `<br><h2>سجل التنقلات</h2>${moves.map(t => `<div class="card row"><div><b>${esc(t.date)}</b><small>${esc(siteName(t.from))} ← ${esc(siteName(t.to))}</small></div></div>`).join('')}` : ''}`;
  }

  /* ---------- الحضور ---------- */
  function subscribeAttendance() {
    const key = ui.site + ui.date.slice(0, 7);
    if (!ui.site || key === attKey) return;
    attStop?.(); attKey = key; records = [];
    attStop = fb.watchWhere('attendance', [['siteId', ui.site], ['month', ui.date.slice(0, 7)]], l => { records = l; draw(); }, fail);
  }
  function attendanceView() {
    ui.date ||= today();
    if (!sites.some(s => s.id === ui.site)) ui.site = sites[0]?.id ?? '';
    if (!ui.site) return head('الحضور', '') + empty(admin() ? 'أضف ورشة أولاً' : 'لم تُعيَّن لك أي ورشة بعد');
    subscribeAttendance();
    const site = sites.find(s => s.id === ui.site);
    const day = records.filter(r => r.date === ui.date);
    const team = workers.filter(w => w.kind !== 'job' && w.siteId === ui.site && w.active && w.joined <= ui.date);
    const rows = [...team.map(w => ({ id: w.id, name: w.name })),
      ...day.filter(r => !team.some(w => w.id === r.workerId)).map(r => ({ id: r.workerId, name: r.workerName }))]
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    const open = viewer() ? false : admin() ? ui.date <= today() : ui.date === today() && site.status === 'active';
    const count = k => day.filter(r => r.status === k).length;
    let body;
    if (ui.month) {
      const all = new Map(records.map(r => [r.workerId, r.workerName]));
      body = [...all].map(([id, name]) => {
        const mine = records.filter(r => r.workerId === id).sort((a, b) => a.date.localeCompare(b.date));
        return `<details class="card"><summary><b>${esc(name)}</b><small>${Object.entries(STATUS).map(([k, v]) => `${v}: ${mine.filter(r => r.status === k).length}`).join(' · ')}</small></summary>
          ${mine.map(r => `<p>${r.date}: ${STATUS[r.status]}${r.note ? ` (${esc(r.note)})` : ''}</p>`).join('')}</details>`;
      }).join('') || empty('لا توجد تسجيلات هذا الشهر');
    } else {
      body = rows.map(w => {
        const r = day.find(x => x.workerId === w.id);
        const mayEdit = open && (admin() || !r || r.by === me.id);
        const time = r?.at?.toDate ? r.at.toDate().toLocaleTimeString('ar-DZ', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Algiers' }) : '';
        return `<div class="card att"><div class="who"><span class="av">${esc(w.name.trim()[0] ?? '')}</span><b>${esc(w.name)}</b></div><div class="seg">${Object.entries(STATUS).map(([k, v]) =>
          `<button type="button" class="${r?.status === k ? 'on ' + k : ''}" data-act="mark" data-id="${w.id}" data-v="${k}" aria-pressed="${r?.status === k}" ${mayEdit ? '' : 'disabled'}>${v}</button>`).join('')}</div>
          ${r ? `<small>${time} · ${esc(r.byName)}${r.note ? ` · ${esc(r.note)}` : ''} ${mayEdit ? `<button type="button" class="link" data-act="note" data-id="${w.id}">ملاحظة</button>` : ''}</small>` : ''}</div>`;
      }).join('') || empty('لا يوجد عمال في هذه الورشة');
    }
    return head('الحضور', open ? 'اضغط على الحالة لتُحفظ مباشرة' : viewer() ? 'للاطلاع فقط' : 'هذا اليوم مقفل للتعديل') +
      `<div class="filters">${select('الورشة', 'site', sites.map(s => opt(s.id, s.name, ui.site)).join(''))}${field('التاريخ', 'date', ui.date, `type="date" max="${today()}"`)}</div>
      <p class="tabline"><button class="btn" data-act="month">${ui.month ? 'عرض اليوم' : 'تقرير الشهر'}</button>
      ${!ui.month && open && rows.some(w => !day.some(r => r.workerId === w.id)) ? '<button class="btn" data-act="all">الباقون حاضرون</button>' : ''}</p>` +
      (ui.month ? '' : chips(Object.entries(STATUS).map(([k, v]) => [v, count(k)]))) + body;
  }
  let dayStop = null, dayKey = '', dayRows = [];
  // حضور اليوم لورشة واحدة (للصفحة الرئيسية)
  function dayCount(site) {
    const key = site + today();
    if (key !== dayKey) {
      dayStop?.(); dayKey = key; dayRows = [];
      dayStop = fb.watchWhere('attendance', [['siteId', site], ['date', today()]], l => { dayRows = l; draw(); }, fail);
    }
    return { present: dayRows.filter(r => r.status !== 'absent').length,
      total: Math.max(dayRows.length, live().filter(w => w.kind !== 'job' && w.siteId === site && w.active).length) };
  }
  function record(workerId, patch) {
    const id = `${ui.date}_${ui.site}_${workerId}`;
    const old = records.find(r => r.id === id);
    const name = workers.find(w => w.id === workerId)?.name ?? old?.workerName;
    const data = { date: ui.date, month: ui.date.slice(0, 7), day: fb.dayOf(ui.date), siteId: ui.site, workerId, workerName: name,
      status: old?.status ?? 'present', note: old?.note ?? '', ...patch, by: me.id, byName: me.name, at: fb.stamp() };
    const before = old ? { status: old.status, note: old.note } : null;
    return fb.save([{ path: ['attendance', id], data, before }], old ? 'تعديل حضور' : 'تسجيل حضور', admin());
  }

  /* ---------- الأحداث ---------- */
  const online = () => navigator.onLine || (toast('لا يوجد اتصال بالإنترنت، لم يُحفظ شيء'), false);
  function click(t) {
    const { act, id, v } = t.dataset;
    if (!act) return;
    if (act === 'newSite' || act === 'editSite') { ui.edit = 'site'; ui.id = id ?? ''; }
    if (act === 'newWorker' || act === 'editWorker') { ui.edit = 'worker'; ui.id = id ?? ''; if (!location.hash.startsWith('#/workers')) return void (location.hash = '#/workers'); }
    if (act === 'cancel') ui.edit = null;
    if (act === 'deleteWorker') {
      const w = workers.find(x => x.id === id);
      if (!w || !online() || !confirm(`حذف العامل «${w.name}»؟ تبقى سجلاته السابقة محفوظة.`)) return;
      fb.save([{ path: ['workers', id], data: { deleted: true, active: false }, before: { name: w.name, active: w.active } }], 'حذف عامل', true)
        .then(() => toast('تم حذف العامل'), fail);
      ui.edit = null;
    }
    if (act === 'month') ui.month = !ui.month;
    if (['mark', 'note', 'all'].includes(act)) {
      if (!online()) return;
      if (act === 'mark') record(id, { status: v }).catch(fail);
      if (act === 'note') {
        const text = prompt('ملاحظة', records.find(r => r.id === `${ui.date}_${ui.site}_${id}`)?.note ?? '');
        if (text !== null) record(id, { note: text.trim() }).catch(fail);
      }
      if (act === 'all') workers.filter(w => w.kind !== 'job' && w.siteId === ui.site && w.active && w.joined <= ui.date
        && !records.some(r => r.date === ui.date && r.workerId === w.id)).forEach(w => record(w.id, { status: 'present' }).catch(fail));
      return;
    }
    draw(true);
  }
  function change(el) {
    // حقل الأجرة لا يظهر للعامل حسب العمل، دون إعادة رسم النموذج
    if (el.name === 'kind' && el.closest('#workerForm')) {
      const box = document.getElementById('wageField'), input = box.querySelector('input'), job = el.value === 'job';
      box.hidden = input.disabled = job; input.required = !job;
    }
    if (el.closest('form')) return;
    if (el.name === 'search') { ui.search = el.value; document.getElementById('workerList').innerHTML = found(); return; }
    if (['filter', 'site', 'date'].includes(el.name) && (el.name !== 'date' || el.value)) { ui[el.name] = el.value; draw(true); }
  }
  async function submit(form, d) {
    if (!online()) return;
    Object.keys(d).forEach(k => d[k] = d[k].trim());
    if (form.id === 'siteForm') {
      const old = sites.find(s => s.id === ui.id);
      d.supervisorIds = new FormData(form).getAll('supervisorIds');
      d.supervisorId = d.supervisorIds[0] ?? '';
      await fb.save([{ path: ['sites', ui.id || fb.newId('sites')], data: d, before: old ?? null }], old ? 'تعديل ورشة' : 'إضافة ورشة', true);
    } else {
      const old = workers.find(w => w.id === ui.id);
      const id = ui.id || fb.newId('workers');
      const { wage, ...rest } = d;
      const data = { ...rest, active: d.active === '1' };
      const writes = [{ path: ['workers', id], data, before: old ?? null }];
      const oldWage = wageOf(id);
      if (data.kind !== 'job' && Number(wage) !== oldWage) {
        const history = wages.find(w => w.id === id)?.history ?? [];
        writes.push({ path: ['wages', id], data: { amount: Number(wage), history: [...history, { from: old ? today() : d.joined, amount: Number(wage) }] } });
      }
      if (old && old.siteId !== d.siteId) writes.push({ path: ['transfers', fb.newId('transfers')], data: { workerId: id, from: old.siteId, to: d.siteId, date: today(), by: me.id } });
      await fb.save(writes, old ? 'تعديل عامل' : 'إضافة عامل', true);
    }
    ui.edit = null; toast('تم الحفظ'); draw(true);
  }
  const summary = () => ({ active: sites.filter(s => s.status === 'active').length,
    present: todays.filter(r => r.status === 'present' || r.status === 'late' || r.status === 'half').length,
    absent: todays.filter(r => r.status === 'absent').length });
  const editing = () => !!ui.edit;
  const data = () => ({ workers, wages, users });
  const leave = () => { ui.edit = null; };
  const pick = id => { ui.site = ui.filter = id; };

  return { data, start, stop, setSites, setUsers, sitesView, workersView, attendanceView, click, change, submit, summary, editing, leave, pick, dayCount };
})();
