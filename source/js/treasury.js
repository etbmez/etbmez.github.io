// الخزينة المالية: حساب مستقل لكل ورشة. الرصيد = الأموال المرسلة − مصاريف الورشة − التسبيقات المدفوعة من الخزينة
import * as fb from './firebase.js';
import { icon } from './icons.js';

export const treasury = (() => {
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' }).format(new Date());
  const num = n => Number(n).toLocaleString('en-US');
  const money = n => `<bdi dir="ltr">${num(n)}</bdi> دج`;
  const signed = r => `<b class="${r.kind}"><bdi dir="ltr">${r.kind === 'in' ? '+' : '-'}${num(r.amount)}</bdi> دج</b>`;
  const total = (list, kind) => list.reduce((a, r) => a + (r.kind === kind && !r.cancelled ? r.amount : 0), 0);
  const opt = (v, label, sel) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(label)}</option>`;
  const select = (label, name, options) => `<label class="field">${label}<select name="${name}">${options}</select></label>`;
  const field = (label, name, value = '', attrs = '') => `<label class="field">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
  const empty = t => `<div class="card empty"><strong>${t}</strong></div>`;
  const button = (act, text, id = '') => `<button type="button" class="link noprint" data-act="${act}" data-id="${id}">${text}</button>`;

  let me, ctx, ui = {}, funds = null, spent = null, given = null, logs = [], key = '', stops = [], logStop = null;
  const admin = () => me?.role === 'admin';
  const sees = () => admin() || me?.role === 'viewer';
  const fail = e => ctx.toast(e.code === 'permission-denied' ? 'ليست لديك صلاحية (تأكد من نشر القواعد الجديدة)' : 'خطأ: ' + e.code);
  const unsubscribe = () => { stops.forEach(s => s()); logStop?.(); stops = []; logStop = null; key = ''; funds = spent = given = null; logs = []; };
  function start(profile, hooks) { stop(); me = profile; ctx = hooks; }
  function stop() { unsubscribe(); ui = {}; me = null; }

  const sites = () => ctx.sites();
  const supervisor = s => (s.supervisorIds ?? []).map(id => ctx.users().find(u => u.id === id)?.name).filter(Boolean).join('، ');
  function subscribe() {
    if (key === ui.site) return;
    unsubscribe(); key = ui.site; ui.history = '';
    stops = [fb.watchWhere('funds', [['siteId', key]], l => { funds = l; ctx.draw(); }, fail),
      fb.watchWhere('expenses', [['siteId', key]], l => { spent = l; ctx.draw(); }, fail),
      fb.watchWhere('advances', [['siteId', key]], l => { given = l; ctx.draw(); }, fail)];
  }
  const all = () => [...funds.map(r => ({ ...r, kind: 'in', col: 'funds', title: r.source })),
    ...spent.map(r => ({ ...r, kind: 'out', col: 'expenses', title: r.type })),
    ...given.filter(r => r.fromCash).map(r => ({ ...r, kind: 'out', col: 'advances', type: r.kind === 'job' ? 'أجور حسب العمل' : 'تسبيقات', title: r.kind === 'job' ? `${r.workType} — ${r.workerName}` : `تسبيق — ${r.workerName}`, desc: r.note }))]
    .filter(r => !r.cancelled)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.at?.toMillis?.() ?? 0) - (b.at?.toMillis?.() ?? 0));
  const inPeriod = r => (!ui.from || r.date >= ui.from) && (!ui.to || r.date <= ui.to);
  const periodFields = () => field('من تاريخ', 'cashFrom', ui.from, 'type="date"') + field('إلى تاريخ', 'cashTo', ui.to, 'type="date"');

  function view() {
    if (!sites().some(s => s.id === ui.site)) ui.site = sites()[0]?.id ?? '';
    if (!ui.site) return `<div class="head"><h1>الخزينة المالية</h1></div>` + empty(admin() ? 'أضف ورشة أولاً' : 'لم تُعيَّن لك أي ورشة بعد');
    subscribe();
    const site = sites().find(s => s.id === ui.site);
    if (ui.edit) return fundForm(site);
    const picker = select('الورشة', 'cashSite', sites().map(s => opt(s.id, sees() && supervisor(s) ? `${s.name} — ${supervisor(s)}` : s.name, ui.site)).join(''));
    if (!funds || !spent || !given) return `<div class="head"><h1>الخزينة المالية</h1></div><div class="filters">${picker}</div>` + empty('جارٍ التحميل…');
    const list = all();
    const balance = total(list, 'in') - total(list, 'out');
    if (ui.statement) return statement(site, list);
    const shown = list.filter(r => inPeriod(r) && (!ui.kind || r.kind === ui.kind) && (!ui.cat || (r.kind === 'out' && r.type === ui.cat))).reverse();
    const cats = [...new Set(list.filter(r => r.kind === 'out').map(r => r.type))];
    const mayAdd = me.role !== 'viewer' && (admin() || site.status === 'active');
    return `<div class="head"><div><h1>الخزينة المالية</h1><p>${esc(site.name)}</p></div></div><div class="filters">${picker}</div>
      <div class="hero${balance < 0 ? ' minus' : ''}" style="text-align:center"><small>الرصيد المتبقي</small><b class="big">${money(balance)}</b></div>
      <div class="chips"><div class="chip"><b class="in">${money(total(list, 'in'))}</b>إجمالي المستلم</div><div class="chip"><b class="out">${money(total(list, 'out'))}</b>إجمالي المصاريف</div></div>
      <p class="tabline">${admin() ? `<button class="btn" data-act="fund">${icon('plus')}إرسال أموال</button>` : ''}
        ${mayAdd ? `<button class="btn" data-act="cashExpense">${icon('plus')}تسجيل مصروف</button>` : ''}
        <button class="btn" data-act="cashStatement">كشف مالي</button></p>
      <div class="filters">${periodFields()}${select('نوع العملية', 'cashKind', opt('', 'الكل', ui.kind) + opt('in', 'أموال داخلة', ui.kind) + opt('out', 'مصاريف', ui.kind))}
        ${select('تصنيف المصروف', 'cashCat', opt('', 'كل التصنيفات', ui.cat) + cats.map(c => opt(c, c, ui.cat)).join(''))}</div>
      ${shown.map(row).join('') || empty('لا توجد عمليات')}`;
  }
  // ملخص الورشة للصفحة الرئيسية
  function overview(id) {
    ui.site = id; ui.history = '';
    subscribe();
    if (!funds || !spent || !given) return null;
    const list = all();
    const recent = list.slice(-3).reverse().map(r => `<a class="card row" href="#/cash"><div class="who"><span class="mini">${icon({ funds: 'safe', expenses: 'money', advances: 'wallet' }[r.col])}</span><div><b>${esc(r.title)}</b><small>${esc(r.desc || r.notes || r.date)}</small></div></div>${signed(r)}</a>`).join('');
    return { balance: total(list, 'in') - total(list, 'out'), received: total(list, 'in'), spent: total(list, 'out'), recent };
  }
  function row(r) {
    const path = `${r.col}/${r.id}`;
    return `<div class="card att op ${r.kind}${r.cancelled ? ' off' : ''}"><div class="row"><div class="who"><span class="mini">${icon({ funds: 'safe', expenses: 'money', advances: 'wallet' }[r.col])}</span><b>${esc(r.title)}</b></div>${signed(r)}</div>
      ${r.kind === 'out' ? `<p>${esc(r.desc)}</p>` : r.notes ? `<p>${esc(r.notes)}</p>` : ''}
      <small>${r.date} · ${esc(r.byName)}${r.cancelled ? ' · ملغى' : ''}${r.editedByName ? ` · عدّلها ${esc(r.editedByName)} ${when(r.editedAt)}` : ''}</small>
      ${r.hasReceipt ? button('receipt', 'عرض الفاتورة', r.id) : ''}
      ${admin() ? button({ funds: 'editFund', expenses: 'editCashExpense', advances: 'editCashAdvance' }[r.col], 'تصحيح', r.id) : ''}
      ${sees() && r.editedByName ? button('history', 'سجل التعديلات', path) : ''}
      ${ui.history === path ? history() : ''}</div>`;
  }
  const when = t => t?.toDate ? t.toDate().toLocaleString('ar-DZ', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Algiers' }) : '';
  const values = o => !o ? '' : [o.date, o.source ?? o.type ?? o.workType, o.amount != null ? `${num(o.amount)} دج` : '', o.desc ?? o.notes ?? o.note, o.cancelled ? 'ملغى' : ''].filter(Boolean).map(esc).join(' · ');
  const history = () => `<div class="history">${[...logs].sort((a, b) => (a.at?.toMillis?.() ?? 0) - (b.at?.toMillis?.() ?? 0)).filter(l => l.before)
    .map(l => `<p><small>${when(l.at)}</small>قبل: ${values(l.before)}<br>بعد: ${values(l.after)}</p>`).join('') || '<p>جارٍ التحميل…</p>'}</div>`;

  function statement(site, list) {
    const live = list.filter(r => !r.cancelled);
    const before = live.filter(r => ui.from && r.date < ui.from);
    let balance = total(before, 'in') - total(before, 'out');
    const opening = balance, rows = live.filter(inPeriod);
    const lines = rows.map(r => {
      balance += r.kind === 'in' ? r.amount : -r.amount;
      return `<tr><td>${r.date}</td><td>${esc(r.title)}${r.desc || r.notes ? `<br><small>${esc(r.desc || r.notes)}</small>` : ''}</td><td>${signed(r)}</td><td>${money(balance)}</td></tr>`;
    }).join('');
    return `<div class="noprint"><button type="button" class="link" data-act="cashBack">رجوع إلى الخزينة</button><div class="filters">${periodFields()}</div></div>
      <div class="sheet"><img src="assets/logo.png" alt="ETB.MEZ"><h2>كشف مالي — ${esc(site.name)}</h2>
      <p>${supervisor(site) ? `المسؤولون: ${esc(supervisor(site))} · ` : ''}الفترة: ${ui.from || 'البداية'} إلى ${ui.to || today()}</p>
      <p>الرصيد الافتتاحي: <b>${money(opening)}</b></p>
      <div class="card scroll"><table><tr><th>التاريخ</th><th>البيان</th><th>المبلغ</th><th>الرصيد</th></tr>${lines || '<tr><td colspan="4">لا توجد عمليات</td></tr>'}</table></div>
      <p>المستلم: <b class="in">${money(total(rows, 'in'))}</b> · المصاريف: <b class="out">${money(total(rows, 'out'))}</b></p>
      <p>الرصيد الختامي: <b>${money(balance)}</b></p><div class="sign"><p>حُرّر في: ${today()}</p><div><span>توقيع مسؤول الورشة</span><span>توقيع وختم الإدارة</span></div></div></div><br><button type="button" class="btn noprint" data-act="print">طباعة / حفظ PDF</button>`;
  }
  function fundForm(site) {
    const r = funds?.find(x => x.id === ui.id) ?? { date: today(), source: 'الإدارة' };
    return `<div class="head"><div><h1>${ui.id ? 'تصحيح المبلغ المرسل' : 'إرسال أموال'}</h1><p>${esc(site.name)}${supervisor(site) ? ' · ' + esc(supervisor(site)) : ''}</p></div></div>
      <form class="card" id="fundForm">${field('المبلغ (دج)', 'amount', r.amount, 'type="number" min="1" step="any" inputmode="decimal" required')}
      ${field('التاريخ', 'date', r.date, `type="date" max="${today()}" required`)}${field('مصدر الأموال', 'source', r.source, 'required')}${field('ملاحظات', 'notes', r.notes)}
      ${ui.id ? select('الحالة', 'cancelled', opt('0', 'مسجَّل', r.cancelled ? '1' : '0') + opt('1', 'ملغى', r.cancelled ? '1' : '0')) : ''}
      <button class="btn block">حفظ</button><button type="button" class="link" data-act="cashBack">إلغاء</button></form>`;
  }

  function click(t) {
    const { act, id } = t.dataset;
    if (act === 'fund' || act === 'editFund') { ui.edit = true; ui.id = id || ''; }
    else if (act === 'cashBack') { ui.edit = false; ui.statement = false; }
    else if (act === 'cashStatement') ui.statement = true;
    else if (act === 'cashExpense') return ctx.expense({ siteId: ui.site });
    else if (act === 'editCashExpense') return ctx.expense({ siteId: ui.site, record: spent.find(r => r.id === id) });
    else if (act === 'editCashAdvance') return ctx.advance(given.find(r => r.id === id));
    else if (act === 'history') {
      logStop?.(); logStop = null; logs = [];
      ui.history = ui.history === id ? '' : id;
      if (ui.history) logStop = fb.watchWhere('logs', [['target', id]], l => { logs = l; ctx.draw(); }, fail);
    } else return;
    ctx.draw(true);
  }
  function change(el) {
    const names = { cashSite: 'site', cashFrom: 'from', cashTo: 'to', cashKind: 'kind', cashCat: 'cat' };
    if (names[el.name]) { ui[names[el.name]] = el.value; ctx.draw(true); }
  }
  async function submit(form, d) {
    if (form.id !== 'fundForm') return;
    if (!navigator.onLine) return ctx.toast('لا يوجد اتصال بالإنترنت، لم يُحفظ شيء');
    if (d.cancelled === '1' && !confirm('إلغاء العملية؟ ستختفي من القوائم وتبقى في سجل العمليات فقط.')) return;
    const old = funds.find(r => r.id === ui.id);
    const data = { siteId: ui.site, amount: Number(d.amount), date: d.date, month: d.date.slice(0, 7), day: fb.dayOf(d.date),
      source: d.source.trim(), notes: d.notes.trim(), cancelled: d.cancelled === '1',
      ...(old ? { editedBy: me.id, editedByName: me.name, editedAt: fb.stamp() } : { by: me.id, byName: me.name, at: fb.stamp() }) };
    await fb.save([{ path: ['funds', ui.id || fb.newId('funds')], data,
      before: old ? { amount: old.amount, date: old.date, source: old.source, notes: old.notes, cancelled: !!old.cancelled } : null }],
    data.cancelled ? 'إلغاء أموال مرسلة' : old ? 'تصحيح أموال مرسلة' : 'إرسال أموال لورشة');
    ui.edit = false; ctx.toast('تم الحفظ'); ctx.draw(true);
  }
  const editing = () => !!ui.edit;
  const leave = () => { ui.edit = false; ui.statement = false; };
  const pick = id => { ui.site = id; };

  return { start, stop, view, click, change, submit, editing, leave, pick, overview };
})();
