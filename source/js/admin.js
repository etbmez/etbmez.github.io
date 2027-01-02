// المرحلتان الخامسة والسادسة (للمدير فقط): لوحة التحكم، الأجور، التقارير، السجل
import * as fb from './firebase.js';
import { icon } from './icons.js';
import { valueOn, statement } from './payroll.js';

export const WORK_TYPES = ['تركيب البلاط', 'الطلاء والدهان', 'التلبيس', 'النجارة', 'الكهرباء', 'السباكة', 'أعمال البناء', 'أعمال أخرى'];

export const office = (() => {
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' }).format(new Date());
  const shift = (date, n) => { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const money = n => `${Number(n).toLocaleString('en-US')} دج`;
  const sum = (list, f) => list.reduce((a, r) => a + f(r), 0);
  const STATUS = { present: 'حاضر', absent: 'غائب', late: 'متأخر', half: 'نصف يوم' };
  const opt = (v, label, sel) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(label)}</option>`;
  const select = (label, name, options) => `<label class="field">${label}<select name="${name}">${options}</select></label>`;
  const field = (label, name, value = '', attrs = '') => `<label class="field">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
  const head = (t, s, add) => `<div class="head"><div><h1>${t}</h1><p>${s}</p></div>${add ? `<button class="btn" data-act="${add[0]}">${icon('plus')}${add[1]}</button>` : ''}</div>`;
  const empty = t => `<div class="card empty"><strong>${t}</strong></div>`;
  const chips = list => `<div class="chips">${list.map(([l, v]) => `<div class="chip"><b>${v}</b>${l}</div>`).join('')}</div>`;
  const table = (cols, rows) => rows.length ? `<div class="card scroll"><table><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr>${
    rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>` : empty('لا توجد بيانات في هذه الفترة');
  const printButton = '<button type="button" class="btn noprint" data-act="print">طباعة / حفظ PDF</button>';

  let me, ctx, ui = {}, store = {}, ready = {}, stops = {}, pending = null, timer;
  const fail = e => ctx.toast(e.code === 'permission-denied' ? 'ليست لديك صلاحية (تأكد من نشر القواعد الجديدة)' : 'خطأ: ' + e.code);
  // اشتراك عند الحاجة فقط
  function need(name, key = name, open = cb => fb.watchWhere(name, [], cb, fail)) {
    if (stops[name]?.key !== key) {
      stops[name]?.stop();
      store[name] = []; ready[name] = false;
      stops[name] = { key };
      stops[name].stop = open(list => { store[name] = list; ready[name] = true; clearTimeout(timer); timer = setTimeout(() => ctx.draw(), 30); });
    }
    return store[name];
  }
  function start(profile, hooks) { stop(); me = profile; ctx = hooks; }
  function stop() { Object.values(stops).forEach(s => s.stop?.()); stops = {}; store = {}; ready = {}; ui = {}; pending = null; me = null; }

  const sites = () => ctx.sites();
  const data = () => ctx.data();
  const siteName = id => sites().find(s => s.id === id)?.name ?? '—';
  const userName = id => data().users.find(u => u.id === id)?.name ?? '—';
  const workerName = id => data().workers.find(w => w.id === id)?.name ?? '—';
  const siteOptions = (value, all) => (all ? opt('', 'كل الورشات', value) : '') + sites().map(s => opt(s.id, s.name, value)).join('');
  const lateHistory = () => need('settings').find(s => s.id === 'late')?.history;

  /* ---------- لوحة التحكم ---------- */
  function dashboardView() {
    ui.dashDate ||= today();
    const date = ui.dashDate, site = ui.dashSite ?? '';
    const week = Array.from({ length: 7 }, (_, i) => shift(date, i - 6));
    const mine = list => list.filter(r => !site || r.siteId === site);
    const att = mine(need('dashAtt', date, cb => fb.watchWhere('attendance', [['date', date]], cb, fail)));
    const meals = mine(need('dashMeals', date, cb => fb.watchWhere('meals', [['date', date]], cb, fail)));
    const exp = mine(need('dashExp', date, cb => fb.watchIn('expenses', 'date', week, cb, fail))).filter(r => !r.cancelled);
    const logs = need('logs', 'logs', cb => fb.watchLogs(cb, fail));
    const perDay = week.map(d => sum(exp.filter(r => r.date === d), r => r.amount));
    const max = Math.max(...perDay, 1);
    const stat = (i, l, v) => `<div class="card stat"><span class="ic">${icon(i)}</span><div><small>${l}</small><b>${v}</b></div></div>`;
    return head('لوحة التحكم', 'نظرة سريعة على الورشات') +
      `<div class="filters">${select('الورشة', 'dashSite', siteOptions(site, true))}${field('التاريخ', 'dashDate', date, `type="date" max="${today()}"`)}</div>
      <div class="stats">${stat('site', 'الورشات النشطة', sites().filter(s => s.status === 'active' && (!site || s.id === site)).length)}
      ${stat('users', 'الحاضرون', att.filter(r => r.status !== 'absent').length)}${stat('users', 'الغائبون', att.filter(r => r.status === 'absent').length)}
      ${stat('money', 'المصاريف', money(perDay[6]))}${stat('meal', 'الوجبات', sum(meals, r => r.count))}${stat('wallet', 'تكلفة الوجبات', money(sum(meals, r => r.total)))}</div>
      <div class="cols"><section><h2>المصاريف خلال آخر 7 أيام</h2><div class="card bars">${perDay.map((v, i) =>
        `<div><small>${v ? v.toLocaleString('en-US') : ''}</small><i style="height:${Math.round(v / max * 100)}px"></i><span>${week[i].slice(8)}</span></div>`).join('')}</div></section>
      <section><h2>أحدث التسجيلات</h2>${logs.slice(0, 8).map(logRow).join('') || empty('لا توجد تسجيلات بعد')}</section></div>`;
  }

  /* ---------- الأجور والتسبيقات ---------- */
  // مسؤول الورشة يقرأ سجلات كل عامل من ورشته على حدة (هكذا تسمح قواعد الحماية)
  const boss = () => me.role === 'admin' || me.role === 'viewer'; // يقرأ كل الورشات
  const viewer = () => me.role === 'viewer';
  const perWorker = (prefix, name, id) => need(prefix + id, id, cb => fb.watchWhere(name, [['workerId', id]], cb, fail));
  const recordsOf = id => boss() ? need('attendance').filter(r => r.workerId === id) : perWorker('att_', 'attendance', id);
  const advancesOf = id => (boss() ? need('advances').filter(a => a.workerId === id) : perWorker('adv_', 'advances', id)).filter(a => a.kind !== 'job');
  const wageDoc = id => boss() ? data().wages.find(x => x.id === id) : need('wage_' + id, id, cb => fb.watchDoc('wages', id, cb, fail))[0];
  const loaded = id => boss() || ['att_', 'adv_', 'wage_'].every(p => ready[p + id]);
  function account(workerId, month) {
    return statement(recordsOf(workerId), advancesOf(workerId), wageDoc(workerId)?.history, lateHistory(), month);
  }
  const mayAdvance = () => !viewer() && (boss() || sites().find(s => s.id === ui.paySite)?.status === 'active');
  function payrollView(workerId) {
    ui.month ||= today().slice(0, 7);
    if (pending && pending.kind !== 'job') { ui.edit = 'advance'; ui.id = pending.id ?? ''; ui.record = pending.id ? pending : null; ui.back = !!pending.id; pending = null; }
    if (!boss() && !sites().some(s => s.id === ui.paySite)) ui.paySite = sites()[0]?.id ?? '';
    lateHistory();
    if (ui.edit === 'advance') return advanceForm();
    if (workerId) return statementView(workerId);
    const records = boss() ? need('attendance').filter(r => r.month === ui.month && (!ui.paySite || r.siteId === ui.paySite)) : [];
    const list = data().workers.filter(w => w.kind !== 'job' && (!ui.paySite || w.siteId === ui.paySite || records.some(r => r.workerId === w.id)) && (boss() || !w.deleted))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar')).map(w => ({ w, s: account(w.id, ui.month) }))
      .filter(x => !x.w.deleted || x.s.earned || x.s.remaining);
    const waiting = list.some(x => !loaded(x.w.id));
    const earned = sum(records, r => {
      const factor = { present: 1, half: .5, absent: 0 }[r.status] ?? valueOn(lateHistory(), r.date, 'factor', 1);
      return factor * valueOn(wageDoc(r.workerId)?.history, r.date, 'amount', 0);
    });
    const top = head('الأجور والتسبيقات', 'المستحقات الشهرية وترحيل التسبيقات', mayAdvance() && ['newAdvance', 'تسبيق جديد']) +
      `<div class="filters">${select('الورشة', 'paySite', siteOptions(ui.paySite, boss()))}${field('الشهر', 'month', ui.month, 'type="month"')}</div>`;
    if (waiting) return top + empty('جارٍ التحميل…');
    return top + `<div class="hero"><small>صافي مستحقات العمال</small><b class="big">${money(sum(list, x => x.s.net))}</b></div>` +
      chips([...(boss() ? [[ui.paySite ? 'أجور الورشة' : 'مجموع الأجور', money(Math.round(earned))]] : []), ['تسبيقات متبقية', money(sum(list, x => x.s.remaining))]]) +
      (list.map(({ w, s }) => `<a class="card row" href="#/payroll/${w.id}"><div class="who"><span class="av">${esc(w.name.trim()[0] ?? '')}</span><div><b>${esc(w.name)}${w.deleted ? ' (محذوف)' : ''}</b><small>مستحق ${money(s.earned)} · خصم ${money(s.deducted)}${s.remaining ? ` · متبقٍّ ${money(s.remaining)}` : ''}</small></div></div><span class="pill">${money(s.net)}</span></a>`).join('') || empty('لا يوجد عمال'));
  }
  function statementView(id) {
    const w = data().workers.find(x => x.id === id);
    if (!w) return empty('جارٍ التحميل…');
    const s = account(id, ui.month);
    if (!loaded(id)) return empty('جارٍ التحميل…');
    const rate = valueOn(wageDoc(id)?.history, ui.month + '-31', 'amount', 0);
    const worked = [...new Set(recordsOf(id).filter(r => r.month === ui.month).map(r => r.siteId))].filter(x => sites().some(s => s.id === x));
    const advances = advancesOf(id).filter(a => !a.cancelled && a.month === ui.month).sort((a, b) => a.date.localeCompare(b.date));
    return `<div class="filters noprint">${field('الشهر', 'month', ui.month, 'type="month"')}</div><div class="sheet"><img src="assets/logo.png" alt="ETB.MEZ">
      <h1>كشف حساب شهري</h1>${table(['البيان', 'القيمة'], [['العامل', esc(w.name)], ['الورشة', esc((worked.length ? worked : [w.siteId]).map(siteName).join('، '))],
        ['الشهر', ui.month], ['الأجرة اليومية', money(rate)], ['أيام الحضور', s.present], ['أنصاف الأيام', s.half], ['أيام الغياب', s.absent], ['أيام التأخر', s.late],
        ['مجموع الأجور المستحقة', money(s.earned)], ['تسبيقات الشهر', money(s.fresh)], ['تسبيقات مرحّلة من قبل', money(s.carried)],
        ['المبلغ المخصوم', money(s.deducted)], ['صافي المستحقات', `<b>${money(s.net)}</b>`], ['متبقٍّ من التسبيقات (يُرحّل)', money(s.remaining)]])}
      ${advances.length ? `<h2>تسبيقات الشهر</h2><div class="adv">${table(['التاريخ', 'المبلغ', 'ملاحظات', 'سجّلها', ''], advances.map(a => [a.date, money(a.amount), esc(a.note), esc(a.byName),
        boss() && !viewer() ? `<button type="button" class="link noprint" data-act="editAdvance" data-id="${a.id}">تعديل</button>` : '']))}</div>` : ''}<div class="sign"><p>حُرّر في: ${today()}</p><div><span>توقيع العامل</span><span>توقيع وختم الإدارة</span></div></div></div><br>${printButton}`;
  }
  function advanceForm() {
    const a = (ui.id && ui.record) || { date: today(), workerId: location.hash.split('/')[2], fromCash: true };
    const workers = data().workers.filter(w => ui.id ? w.id === a.workerId : w.kind !== 'job' && !w.deleted && (!ui.paySite || w.siteId === ui.paySite));
    return head(ui.id ? 'تعديل التسبيق' : 'تسبيق جديد', boss() ? '' : 'يُخصم المبلغ من خزينة الورشة، ولا يمكنك تعديله بعد الحفظ') + `<form class="card" id="advanceForm">
      ${select('العامل', 'workerId', workers.map(w => opt(w.id, w.name, a.workerId)).join(''))}
      ${field('المبلغ (دج)', 'amount', a.amount, 'type="number" min="1" inputmode="numeric" required')}
      ${boss() ? field('التاريخ', 'date', a.date, `type="date" max="${today()}" required`) : ''}${field('ملاحظات', 'note', a.note)}
      ${boss() ? select('يُدفع من', 'source', opt('cash', 'خزينة ورشة العامل', a.fromCash ? 'cash' : 'admin') + opt('admin', 'الإدارة مباشرة (لا يُخصم من الخزينة)', a.fromCash ? 'cash' : 'admin')) : ''}
      ${ui.id ? select('الحالة', 'cancelled', opt('0', 'مسجَّل', a.cancelled ? '1' : '0') + opt('1', 'ملغى', a.cancelled ? '1' : '0')) : ''}
      <button class="btn block">حفظ</button><button type="button" class="link" data-act="cancelOffice">إلغاء</button></form>`;
  }
  const finish = () => { ui.edit = null; if (ui.back) { ui.back = false; location.hash = '#/cash'; } else ctx.draw(true); };
  const openAdvance = record => { pending = record; location.hash = record.kind === 'job' ? '#/jobs' : '#/payroll'; };
  const newAdvance = () => openAdvance({});

  /* ---------- العمال حسب العمل: توثيق ما دُفع فعلاً، دون أي حساب للأجرة ---------- */
  const jobWorkers = () => data().workers.filter(w => w.kind === 'job');
  const jobSiteOpen = id => sites().find(s => s.id === id)?.status === 'active';
  const mayPay = () => !viewer() && (boss() || jobSiteOpen(ui.jobSite));
  const jobPayments = () => (boss() ? need('advances') : ui.jobSite ? need('job_adv', ui.jobSite, cb => fb.watchWhere('advances', [['siteId', ui.jobSite]], cb, fail)) : [])
    .filter(a => a.kind === 'job' && !a.cancelled && (!ui.jobSite || a.siteId === ui.jobSite));
  const newest = (a, b) => b.date.localeCompare(a.date) || (b.at?.toMillis?.() ?? 0) - (a.at?.toMillis?.() ?? 0);
  const payment = a => `<div class="card att"><div class="row"><b>${esc(a.workType)}</b><span class="pill">${money(a.amount)}</span></div>${a.note ? `<p>${esc(a.note)}</p>` : ''}
    <small>${a.date} · ${esc(a.byName)} · ${a.fromCash ? 'من خزينة ' + esc(siteName(a.siteId)) : 'من الإدارة مباشرة'}</small>
    ${boss() && !viewer() ? `<button type="button" class="link" data-act="editJob" data-id="${a.id}">تعديل</button>` : ''}</div>`;
  function jobsView(workerId) {
    if (pending?.kind === 'job') { ui.edit = 'job'; ui.id = pending.id; ui.record = pending; ui.back = true; pending = null; }
    if (!boss() && !sites().some(s => s.id === ui.jobSite)) ui.jobSite = sites()[0]?.id ?? '';
    if (ui.edit === 'job') return jobForm(workerId);
    const paid = jobPayments();
    const add = mayPay() && ['newJob', 'دفعة جديدة'];
    if (workerId) {
      const w = data().workers.find(x => x.id === workerId);
      const mine = paid.filter(a => a.workerId === workerId).sort(newest);
      return head(esc(w?.name ?? mine[0]?.workerName ?? ''), 'الدفعات المسجلة', w && !w.deleted && add) + `<a class="link" href="#/jobs">رجوع</a>
        <div class="hero"><small>مجموع المدفوع</small><b class="big">${money(sum(mine, a => a.amount))}</b></div>${mine.map(payment).join('') || empty('لا توجد دفعات بعد')}`;
    }
    const list = jobWorkers().filter(w => (!w.deleted && (!ui.jobSite || w.siteId === ui.jobSite)) || paid.some(a => a.workerId === w.id))
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    return head('عمال حسب العمل', 'توثيق المبالغ المدفوعة لهم', add) +
      `<div class="filters">${select('الورشة', 'jobSite', siteOptions(ui.jobSite, boss()))}</div>
      <div class="hero"><small>مجموع المدفوع</small><b class="big">${money(sum(paid, a => a.amount))}</b></div>` +
      (list.map(w => { const mine = paid.filter(a => a.workerId === w.id);
        return `<a class="card row" href="#/jobs/${w.id}"><div class="who"><span class="av">${esc(w.name.trim()[0] ?? '')}</span><div><b>${esc(w.name)}${w.deleted ? ' (محذوف)' : ''}</b><small>${mine.length} دفعة</small></div></div><span class="pill">${money(sum(mine, a => a.amount))}</span></a>`; }).join('')
        || empty('لا يوجد عمال حسب العمل. أضفهم من صفحة العمال'));
  }
  function jobForm(workerId) {
    const a = (ui.id && ui.record) || { date: today(), workerId, fromCash: true };
    const team = jobWorkers().filter(w => ui.id ? w.id === a.workerId : !w.deleted && (!ui.jobSite || w.siteId === ui.jobSite));
    const title = head(ui.id ? 'تعديل الدفعة' : 'دفعة جديدة', boss() ? '' : 'يُخصم المبلغ من خزينة الورشة، ولا يمكنك تعديله بعد الحفظ');
    if (!team.length && !ui.id) return title + empty('لا يوجد عمال حسب العمل في هذه الورشة') + '<button type="button" class="link" data-act="cancelOffice">رجوع</button>';
    return title + `<form class="card" id="jobForm">
      ${select('العامل', 'workerId', (team.length ? team : [{ id: a.workerId, name: a.workerName }]).map(w => opt(w.id, w.name, a.workerId)).join(''))}
      ${select('نوع العمل', 'workType', WORK_TYPES.map(t => opt(t, t, a.workType)).join(''))}
      ${field('المبلغ المدفوع (دج)', 'amount', a.amount, 'type="number" min="1" inputmode="numeric" required')}
      ${boss() ? field('التاريخ', 'date', a.date, `type="date" max="${today()}" required`) : ''}${field('ملاحظات', 'note', a.note)}
      ${boss() ? select('يُدفع من', 'source', opt('cash', 'خزينة ورشة العامل', a.fromCash ? 'cash' : 'admin') + opt('admin', 'الإدارة مباشرة (لا يُخصم من الخزينة)', a.fromCash ? 'cash' : 'admin')) : ''}
      ${ui.id ? select('الحالة', 'cancelled', opt('0', 'مسجَّل', a.cancelled ? '1' : '0') + opt('1', 'ملغى', a.cancelled ? '1' : '0')) : ''}
      <button class="btn block">حفظ</button><button type="button" class="link" data-act="cancelOffice">إلغاء</button></form>`;
  }

  /* ---------- التقارير: كل ورشة مستقلة ---------- */
  const REPORTS = { daily: 'الحضور اليومي', monthly: 'الحضور الشهري', absence: 'الغياب والتأخر', expenses: 'المصاريف', meals: 'وجبات العمال', wages: 'أجور العمال', advances: 'التسبيقات', jobs: 'دفعات العمال حسب العمل' };
  function reportsView() {
    ui.report ||= 'daily'; ui.period ||= 'month'; ui.from ||= today().slice(0, 8) + '01'; ui.to ||= today(); ui.ref ||= today();
    if (!sites().some(s => s.id === ui.repSite)) ui.repSite = sites()[0]?.id ?? '';
    if (!ui.repSite) return head('التقارير', '') + empty('أضف ورشة أولاً');
    let [from, to] = [ui.ref, ui.ref];
    if (ui.period === 'week') { from = shift(ui.ref, -((new Date(ui.ref + 'T00:00:00Z').getUTCDay() + 1) % 7)); to = shift(from, 6); }
    if (ui.period === 'month') [from, to] = [ui.ref.slice(0, 8) + '01', ui.ref.slice(0, 8) + '31'];
    if (ui.period === 'custom') [from, to] = [ui.from, ui.to];
    const here = name => need('rep_' + name, ui.repSite, cb => fb.watchWhere(name, [['siteId', ui.repSite]], cb, fail))
      .filter(r => r.date >= from && r.date <= to).sort((a, b) => a.date.localeCompare(b.date));
    const type = ui.report;
    const count = (list, s) => list.filter(r => r.status === s).length;
    const byWorker = list => [...new Set(list.map(r => r.workerId))].map(id => list.filter(r => r.workerId === id));
    let out;
    if (type === 'daily') out = table(['التاريخ', 'العامل', 'الحالة', 'ملاحظة', 'سجّلها'], here('attendance').map(r => [r.date, esc(r.workerName), STATUS[r.status], esc(r.note), esc(r.byName)]));
    if (type === 'monthly') out = table(['العامل', 'حاضر', 'غائب', 'متأخر', 'نصف يوم'], byWorker(here('attendance')).map(l => [esc(l[0].workerName), ...Object.keys(STATUS).map(s => count(l, s))]));
    if (type === 'absence') out = table(['التاريخ', 'العامل', 'الحالة', 'ملاحظة'], here('attendance').filter(r => r.status === 'absent' || r.status === 'late').map(r => [r.date, esc(r.workerName), STATUS[r.status], esc(r.note)]));
    if (type === 'expenses') {
      const l = here('expenses').filter(r => !r.cancelled);
      out = chips([['المجموع', money(sum(l, r => r.amount))]]) + table(['التاريخ', 'النوع', 'الوصف', 'المبلغ', 'سجّلها'], l.map(r => [r.date, esc(r.type), esc(r.desc), money(r.amount), esc(r.byName)]));
    }
    if (type === 'meals') {
      const l = here('meals');
      out = chips([['عدد الوجبات', sum(l, r => r.count)], ['التكلفة', money(sum(l, r => r.total))]]) + table(['التاريخ', 'العدد', 'السعر', 'المجموع', 'سجّلها'], l.map(r => [r.date, r.count, money(r.price), money(r.total), esc(r.byName)]));
    }
    if (type === 'wages') {
      const late = lateHistory();
      const pay = r => ({ present: 1, half: .5, absent: 0 }[r.status] ?? valueOn(late, r.date, 'factor', 1)) * valueOn(data().wages.find(w => w.id === r.workerId)?.history, r.date, 'amount', 0);
      const l = here('attendance');
      out = chips([['مجموع الأجور', money(Math.round(sum(l, pay)))]]) + table(['العامل', 'أيام مسجلة', 'المستحق', 'الكشف'], byWorker(l).map(x => [esc(x[0].workerName), x.length, money(Math.round(sum(x, pay))), `<a class="link" href="#/payroll/${x[0].workerId}">عرض</a>`]));
    }
    if (type === 'advances') {
      const team = new Set(data().workers.filter(w => w.siteId === ui.repSite).map(w => w.id));
      const l = need('advances').filter(a => team.has(a.workerId) && a.kind !== 'job' && !a.cancelled && a.date >= from && a.date <= to).sort((a, b) => a.date.localeCompare(b.date));
      out = chips([['المجموع', money(sum(l, a => a.amount))]]) + table(['التاريخ', 'العامل', 'المبلغ', 'ملاحظات'], l.map(a => [a.date, esc(workerName(a.workerId)), money(a.amount), esc(a.note)]));
    }
    if (type === 'jobs') {
      const l = need('advances').filter(a => a.kind === 'job' && a.siteId === ui.repSite && !a.cancelled && a.date >= from && a.date <= to).sort((a, b) => a.date.localeCompare(b.date));
      out = chips([['المجموع', money(sum(l, a => a.amount))]]) + table(['التاريخ', 'العامل', 'نوع العمل', 'المبلغ', 'ملاحظات'], l.map(a => [a.date, esc(a.workerName), esc(a.workType), money(a.amount), esc(a.note)]));
    }
    return `<div class="noprint">${head('التقارير', 'تقرير مستقل لكل ورشة')}<div class="filters">${select('التقرير', 'report', Object.entries(REPORTS).map(([k, v]) => opt(k, v, type)).join(''))}
      ${select('الورشة', 'repSite', siteOptions(ui.repSite))}${select('الفترة', 'period', opt('day', 'يوم', ui.period) + opt('week', 'أسبوع', ui.period) + opt('month', 'شهر', ui.period) + opt('custom', 'فترة مخصصة', ui.period))}
      ${ui.period === 'custom' ? field('من', 'from', ui.from, 'type="date"') + field('إلى', 'to', ui.to, 'type="date"') : field('التاريخ', 'ref', ui.ref, 'type="date"')}</div></div>
      <div class="sheet"><img src="assets/logo.png" alt="ETB.MEZ"><h2>${REPORTS[type]} — ${esc(siteName(ui.repSite))}</h2><p>من ${from} إلى ${to > today() ? today() : to}</p>${out}<div class="sign"><p>حُرّر في: ${today()}</p><div><span>توقيع مسؤول الورشة</span><span>توقيع وختم الإدارة</span></div></div></div><br>${printButton}`;
  }

  /* ---------- سجل العمليات ---------- */
  const LABELS = { name: 'الاسم', source: 'مصدر الأموال', status: 'الحالة', amount: 'المبلغ', count: 'العدد', total: 'المجموع', desc: 'الوصف', type: 'النوع', workType: 'نوع العمل', price: 'السعر', note: 'ملاحظة', siteId: 'الورشة', workerName: 'العامل', date: 'التاريخ', active: 'نشط', code: 'الرمز', location: 'الموقع', supervisorIds: 'المسؤولون', phone: 'الهاتف', role: 'الدور', cancelled: 'ملغى' };
  const values = o => !o ? '' : Object.entries(LABELS).filter(([k]) => o[k] !== undefined && o[k] !== '').map(([k, l]) =>
    `${l}: ${esc(k === 'cancelled' ? (o[k] ? 'نعم' : 'لا') : k === 'siteId' ? siteName(o[k]) : k === 'supervisorIds' ? o[k].map(userName).join('، ') : k === 'status' ? STATUS[o[k]] ?? { active: 'نشطة', stopped: 'متوقفة', done: 'مكتملة' }[o[k]] ?? o[k] : o[k])}`).join(' · ');
  const when = l => l.at?.toDate ? l.at.toDate().toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Algiers' }) : '';
  const logRow = l => `<div class="card att"><b>${esc(l.action)}</b><small>${esc(userName(l.by))} · ${when(l)}</small></div>`;
  function logView() {
    const logs = need('logs', 'logs', cb => fb.watchLogs(cb, fail));
    return head('سجل العمليات', 'آخر 200 عملية، لا يمكن محوها') + (logs.map(l => `<details class="card"><summary><b>${esc(l.action)}</b><small>${esc(userName(l.by))} · ${when(l)}</small></summary>
      ${l.before ? `<p>قبل: ${values(l.before)}</p>` : ''}<p>${l.before ? 'بعد' : 'البيانات'}: ${values(l.after)}</p></details>`).join('') || empty('السجل فارغ'));
  }

  /* ---------- الأحداث ---------- */
  function click(t) {
    const { act, id } = t.dataset;
    if (act === 'print') window.print();
    if (act === 'newAdvance' || act === 'editAdvance') {
      ui.edit = 'advance'; ui.id = id ?? ''; ui.back = false;
      ui.record = id ? need('advances').find(a => a.id === id) : null; ctx.draw(true);
    }
    if (act === 'newJob' || act === 'editJob') {
      ui.edit = 'job'; ui.id = id ?? ''; ui.back = false;
      ui.record = id ? need('advances').find(a => a.id === id) : null; ctx.draw(true);
    }
    if (act === 'cancelOffice') finish();
  }
  function change(el) {
    if (el.closest('form') || !el.value && !['dashSite', 'paySite', 'jobSite'].includes(el.name)) return;
    if (['dashSite', 'dashDate', 'paySite', 'jobSite', 'month', 'report', 'repSite', 'period', 'ref', 'from', 'to'].includes(el.name)) { ui[el.name] = el.value; ctx.draw(true); }
  }
  async function submit(form, d) {
    if (form.id !== 'advanceForm' && form.id !== 'jobForm') return;
    const job = form.id === 'jobForm';
    if (!navigator.onLine) return ctx.toast('لا يوجد اتصال بالإنترنت، لم يُحفظ شيء');
    if (d.cancelled === '1' && !confirm('إلغاء العملية؟ ستختفي من القوائم وتبقى في سجل العمليات فقط.')) return;
    const old = ui.id ? ui.record : null;
    const worker = data().workers.find(w => w.id === d.workerId);
    const siteId = old?.siteId || worker?.siteId || '';
    const fromCash = !!siteId && (!boss() || d.source === 'cash');
    const date = d.date ?? today();
    if (!boss() && !confirm(`${job ? 'دفعة' : 'تسبيق'} ${d.amount} دج للعامل «${worker?.name}» من خزينة الورشة؟`)) return;
    const row = { workerId: d.workerId, workerName: worker?.name ?? '', siteId, fromCash, amount: Number(d.amount), date, month: date.slice(0, 7),
      day: fb.dayOf(date), note: d.note.trim(), cancelled: d.cancelled === '1', ...(job ? { kind: 'job', workType: d.workType } : {}),
      ...(old ? { editedBy: me.id, editedByName: me.name, editedAt: fb.stamp() } : { by: me.id, byName: me.name, at: fb.stamp() }) };
    await fb.save([{ path: ['advances', ui.id || fb.newId('advances')], data: row,
      before: old ? { amount: old.amount, date: old.date, note: old.note, cancelled: !!old.cancelled, ...(job ? { workType: old.workType } : {}) } : null }],
    `${row.cancelled ? 'إلغاء' : old ? 'تعديل' : 'تسجيل'} ${job ? 'دفعة حسب العمل' : 'تسبيق'}`);
    ctx.toast('تم الحفظ'); finish();
  }
  const editing = () => !!ui.edit;
  const leave = () => { ui.edit = null; };
  const pick = id => { ui.jobSite = ui.paySite = ui.dashSite = ui.repSite = id; };

  return { start, stop, dashboardView, jobsView, payrollView, reportsView, logView, click, change, submit, editing, leave, pick, openAdvance, newAdvance };
})();
