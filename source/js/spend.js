// المرحلة الرابعة: المصاريف ووجبات العمال
import * as fb from './firebase.js';
import { icon } from './icons.js';

export const spend = (() => {
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' }).format(new Date());
  const TYPES = ['مواد البناء', 'أجور العمال', 'النقل والوقود', 'كراء المعدات', 'الصيانة والإصلاح', 'مصاريف أخرى'];
  const money = n => `${Number(n).toLocaleString('en-US')} دج`;
  const sum = (list, key) => list.reduce((a, r) => a + r[key], 0);
  let me, sites = () => [], toast = () => {}, draw = () => {};
  let pending = null, ui = {}, rows = [], rowsKey = '', rowStops = [], stops = [], price = 250, late = [], extra = [], todayE = [], todayM = [];

  const admin = () => me?.role === 'admin';
  const sees = () => me?.role === 'admin' || me?.role === 'viewer';
  const viewer = () => me?.role === 'viewer';
  const fail = e => toast(e.code === 'permission-denied' ? 'ليست لديك صلاحية (تأكد من نشر القواعد الجديدة)' : 'خطأ: ' + e.code);
  const types = () => [...TYPES, ...extra];
  const siteName = id => sites().find(s => s.id === id)?.name ?? '—';
  const opt = (v, label, sel) => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(label)}</option>`;
  const select = (label, name, options) => `<label class="field">${label}<select name="${name}">${options}</select></label>`;
  const field = (label, name, value = '', attrs = '') => `<label class="field">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
  const head = (t, s, add) => `<div class="head"><div><h1>${t}</h1><p>${s}</p></div>${add ? `<button class="btn" data-act="${add[0]}">${icon('plus')}${add[1]}</button>` : ''}</div>`;
  const empty = t => `<div class="card empty"><strong>${t}</strong></div>`;
  const chips = list => `<div class="chips">${list.map(([l, v]) => `<div class="chip"><b>${v}</b>${l}</div>`).join('')}</div>`;

  function start(profile, hooks) {
    stop();
    me = profile; ({ toast, draw, sites } = hooks);
    stops.push(fb.watchWhere('settings', [], l => {
      price = l.find(x => x.id === 'meal')?.price ?? 250; extra = l.find(x => x.id === 'types')?.list ?? []; late = l.find(x => x.id === 'late')?.history ?? []; draw();
    }, fail));
    if (!sees()) return;
    stops.push(fb.watchWhere('expenses', [['date', today()]], l => { todayE = l; draw(); }, fail));
    stops.push(fb.watchWhere('meals', [['date', today()]], l => { todayM = l; draw(); }, fail));
  }
  function stop() {
    [...stops, ...rowStops].forEach(s => s());
    stops = []; rowStops = []; rows = []; rowsKey = ''; ui = {}; pending = null; price = 250; late = []; extra = []; todayE = []; todayM = []; me = null;
  }

  // الأسبوع من السبت إلى الجمعة
  function range() {
    if (ui.period === 'month') return [ui.date.slice(0, 7) + '-01', ui.date.slice(0, 7) + '-31'];
    if (ui.period !== 'week') return [ui.date, ui.date];
    const d = new Date(ui.date + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 1) % 7);
    const from = d.toISOString().slice(0, 10);
    d.setUTCDate(d.getUTCDate() + 6);
    return [from, d.toISOString().slice(0, 10)];
  }
  function subscribe(name) {
    const months = [...new Set([...range().map(d => d.slice(0, 7)), ui.date.slice(0, 7)])];
    const key = name + ui.site + months;
    if (key === rowsKey) return;
    rowStops.forEach(s => s()); rowsKey = key; rows = [];
    const parts = {};
    rowStops = months.map(m => fb.watchWhere(name, [['month', m], ...(ui.site ? [['siteId', ui.site]] : [])], l => {
      parts[m] = l; rows = Object.values(parts).flat(); draw();
    }, fail));
  }
  function prepare() {
    ui.date ||= today(); ui.period ||= 'day';
    if (!sites().some(s => s.id === ui.site)) ui.site = sees() ? '' : sites()[0]?.id ?? '';
    return sees() || !!ui.site;
  }
  const filters = more => `<div class="filters">${select('الورشة', 'site', (sees() ? opt('', 'كل الورشات', ui.site) : '') + sites().map(s => opt(s.id, s.name, ui.site)).join(''))}
    ${select('الفترة', 'period', opt('day', 'يوم', ui.period) + opt('week', 'أسبوع', ui.period) + opt('month', 'شهر', ui.period))}
    ${field('التاريخ', 'date', ui.date, `type="date" max="${today()}"`)}${more}</div>`;
  const inRange = () => { const [a, b] = range(); return rows.filter(r => r.date >= a && r.date <= b); };
  const mayEdit = r => !viewer() && (admin() || (r.date === today() && r.by === me.id));
  const who = r => `${r.date} · ${esc(siteName(r.siteId))} · ${esc(r.byName)}`;

  /* ---------- المصاريف ---------- */
  function expensesView() {
    if (pending) { ui.edit = 'expense'; ui.id = pending.record?.id ?? ''; ui.record = pending.record; ui.site = pending.siteId; ui.back = true; pending = null; prepare(); }
    if (ui.edit === 'expense') return expenseForm();
    if (!prepare()) return head('المصاريف', '') + empty('لم تُعيَّن لك أي ورشة بعد');
    subscribe('expenses');
    const list = inRange().filter(r => !r.cancelled && (!ui.type || r.type === ui.type)).sort((a, b) => b.date.localeCompare(a.date));
    const live = rows.filter(r => !r.cancelled);
    return head('المصاريف', 'المصاريف اليومية مع صور الفواتير', !viewer() && ['newExpense', 'مصروف جديد']) +
      `<div class="hero"><small>مصاريف هذا الشهر</small><b class="big">${money(sum(live.filter(r => r.month === ui.date.slice(0, 7)), 'amount'))}</b><div class="split"><span>المعروض</span><b>${money(sum(list, 'amount'))}</b></div></div>` +
      filters('') + `<div class="pills">${['', ...types()].map(t => `<button type="button" class="${(ui.type ?? '') === t ? 'on' : ''}" data-act="type" data-v="${esc(t)}">${t ? esc(t) : 'الكل'}</button>`).join('')}</div>` +
      (list.map(r => `<div class="card att${r.cancelled ? ' off' : ''}"><div class="row"><div class="who"><span class="mini">${icon('money')}</span><b>${esc(r.type)}</b></div><b>${money(r.amount)}</b></div>
        <p>${esc(r.desc)}</p><small>${who(r)}${r.cancelled ? ' · ملغى' : ''}</small>
        ${r.hasReceipt ? `<button type="button" class="link" data-act="receipt" data-id="${r.id}">عرض الفاتورة</button>` : ''}
        ${admin() ? `<button type="button" class="link" data-act="editExpense" data-id="${r.id}">تعديل</button>` : ''}</div>`).join('') || empty('لا توجد مصاريف'));
  }
  function expenseForm() {
    const r = rows.find(x => x.id === ui.id) ?? ui.record ?? { siteId: ui.site || sites()[0]?.id, date: today() };
    const list = ui.id ? sites().filter(s => s.id === r.siteId) : sites().filter(s => s.status === 'active' || admin());
    return head(ui.id ? 'تعديل المصروف' : 'مصروف جديد', '') + `<form class="card" id="expenseForm">
      ${select('الورشة', 'siteId', list.map(s => opt(s.id, s.name, r.siteId)).join(''))}
      ${admin() ? field('التاريخ', 'date', r.date, `type="date" max="${today()}" required`) : ''}
      ${select('نوع المصروف', 'type', types().map(t => opt(t, t, r.type)).join(''))}
      ${field('المبلغ (دج)', 'amount', r.amount, 'type="number" min="1" step="any" inputmode="decimal" required')}
      ${field('الوصف', 'desc', r.desc, 'required')}
      <label class="field">صورة الفاتورة (اختياري)<input type="file" name="photo" accept="image/*"></label>
      ${ui.id ? select('الحالة', 'cancelled', opt('0', 'مسجَّل', r.cancelled ? '1' : '0') + opt('1', 'ملغى', r.cancelled ? '1' : '0')) : ''}
      <button class="btn block">حفظ</button><button type="button" class="link" data-act="cancelSpend">إلغاء</button></form>`;
  }
  async function compress(file) {
    const img = await createImageBitmap(file);
    let size = 1400, quality = .7, out;
    do {
      const k = Math.min(1, size / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      out = c.toDataURL('image/jpeg', quality);
      size *= .8; quality = Math.max(.4, quality - .1);
    } while (out.length > 700000);
    return out;
  }
  async function showReceipt(id) {
    const r = await fb.getOne('receipts', id);
    if (!r?.data?.startsWith('data:image/jpeg;base64,')) return toast('لا توجد صورة');
    const box = document.createElement('button');
    box.type = 'button'; box.className = 'viewer'; box.setAttribute('aria-label', 'إغلاق الصورة');
    const img = new Image(); img.src = r.data; img.alt = 'صورة الفاتورة';
    box.append(img); box.onclick = () => box.remove();
    document.body.append(box);
  }

  /* ---------- الوجبات ---------- */
  function mealsView() {
    if (!prepare()) return head('وجبات العمال', '') + empty('لم تُعيَّن لك أي ورشة بعد');
    subscribe('meals');
    const list = inRange().sort((a, b) => b.date.localeCompare(a.date));
    const open = sites().filter(s => s.status === 'active' || sees());
    const day = sees() ? ui.date : today();
    const site = ui.site || open[0]?.id;
    const old = rows.find(r => r.id === `${day}_${site}`);
    const form = viewer() || !open.length ? '' : old && !mayEdit(old) ? empty('وجبات هذا اليوم سُجّلت ولا يمكنك تعديلها') :
      `<form class="card" id="mealForm"><h2>وجبات يوم ${day}</h2>${select('الورشة', 'siteId', open.map(s => opt(s.id, s.name, site)).join(''))}
      <p>عدد الوجبات</p><div class="stepper"><button type="button" class="plus" data-act="step" data-v="1" aria-label="زيادة">+</button>
      <input name="count" value="${esc(ui.count?.[`${day}_${site}`] ?? old?.count)}" type="number" min="0" step="1" inputmode="numeric" data-key="${day}_${esc(site)}" data-price="${old?.price ?? price}" aria-label="عدد الوجبات" required>
      <button type="button" data-act="step" data-v="-1" aria-label="إنقاص">−</button></div>
      <p>سعر الوجبة: ${money(old?.price ?? price)} · المجموع: <b id="mealTotal">${money((ui.count?.[`${day}_${site}`] ?? old?.count ?? 0) * (old?.price ?? price))}</b></p><br>
      <button class="btn block">${old ? 'تحديث' : 'حفظ'}</button></form><br>`;
    return head('وجبات العمال', `سعر الوجبة الحالي: ${money(price)}`) + filters('') + form +
      chips([['عدد الوجبات', sum(list, 'count')], ['التكلفة الإجمالية', money(sum(list, 'total'))]]) +
      (list.map(r => `<div class="card att"><div class="row"><b>${r.count} وجبة × ${money(r.price)}</b><b>${money(r.total)}</b></div><small>${who(r)}</small></div>`).join('') || empty('لا توجد وجبات مسجلة'));
  }

  /* ---------- الإعدادات (المدير) ---------- */
  const settingsView = () => head('الإعدادات', 'خاصة بمدير الإدارة') +
    `<p><a class="btn" href="#/users">${icon('users')}المستخدمون والصلاحيات</a></p><br><div class="cols">
    <form class="card" id="priceForm">${field('سعر الوجبة (دج)', 'price', price, 'type="number" min="1" step="1" required')}<p>التسجيلات السابقة تحتفظ بسعرها.</p><br><button class="btn block">حفظ السعر</button></form>
    <form class="card" id="lateForm">${select('أجرة اليوم المتأخر', 'factor', [['1', 'كاملة (دون خصم)'], ['0.75', 'ثلاثة أرباع'], ['0.5', 'نصف']].map(([v, l]) => opt(v, l, String(late.at(-1)?.factor ?? 1))).join(''))}<p>تُطبَّق من اليوم فصاعداً.</p><br><button class="btn block">حفظ القاعدة</button></form>
    <form class="card" id="typeForm">${field('نوع مصروف جديد', 'type', '', 'required maxlength="40"')}<p>${types().map(esc).join(' · ')}</p><br><button class="btn block">إضافة النوع</button></form>
    <div class="card"><h2>النسخة الاحتياطية</h2><p>ملف فيه كل البيانات وصور الفواتير. احفظه في مكان خاص ولا ترسله لأحد.</p><br>
    <button type="button" class="btn block" data-act="backup">تنزيل نسخة احتياطية</button></div></div>`;

  const BACKUP = ['users', 'sites', 'workers', 'wages', 'transfers', 'attendance', 'expenses', 'receipts', 'meals', 'advances', 'funds', 'settings', 'logs'];
  async function backup(button) {
    if (!navigator.onLine) return toast('لا يوجد اتصال بالإنترنت');
    button.disabled = true; toast('جارٍ تجهيز النسخة…');
    try {
      const data = await fb.readAll(BACKUP);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'ETB.MEZ', date: new Date().toISOString(), data })], { type: 'application/json' }));
      link.download = `etb-mez-backup-${today()}.json`;
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      toast('تم تجهيز النسخة، احفظ الملف');
    } catch (e) { fail(e); }
    button.disabled = false;
  }

  /* ---------- الأحداث ---------- */
  function click(t) {
    const { act, id } = t.dataset;
    if (act === 'step') {
      const input = t.closest('form').elements.count;
      input.value = Math.max(0, Number(input.value) + Number(t.dataset.v));
      change(input);
    }
    else if (act === 'type') { ui.type = t.dataset.v; draw(true); }
    else if (act === 'backup') backup(t);
    else if (act === 'receipt') showReceipt(id).catch(fail);
    else if (act === 'newExpense' || act === 'editExpense') { ui.edit = 'expense'; ui.id = id ?? ''; ui.record = null; ui.back = false; draw(true); }
    else if (act === 'cancelSpend') { ui.edit = null; finish(); }
  }
  const finish = () => { if (ui.back) { ui.back = false; location.hash = '#/cash'; } else draw(true); };
  function change(el) {
    const form = el.closest('form');
    if (el.name === 'count') {
      (ui.count ||= {})[el.dataset.key] = el.value;
      return void (document.getElementById('mealTotal').textContent = money(el.value * el.dataset.price));
    }
    if (form?.id === 'mealForm' && el.name === 'siteId') { ui.site = el.value; draw(true); }
    else if (!form && ['site', 'period', 'date', 'type'].includes(el.name) && (el.name !== 'date' || el.value)) { ui[el.name] = el.value; draw(true); }
  }
  const dated = date => ({ date, month: date.slice(0, 7), day: fb.dayOf(date), by: me.id, byName: me.name, at: fb.stamp() });
  async function submit(form, d) {
    if (!navigator.onLine) return toast('لا يوجد اتصال بالإنترنت، لم يُحفظ شيء');
    if (form.id === 'expenseForm') {
      if (d.cancelled === '1' && !confirm('إلغاء العملية؟ ستختفي من القوائم وتبقى في سجل العمليات فقط.')) return;
      const old = rows.find(r => r.id === ui.id) ?? ui.record;
      const id = ui.id || fb.newId('expenses');
      const date = d.date ?? old?.date ?? today();
      // التصحيح لا يغيّر اسم من سجّل العملية، بل يضيف من عدّلها ومتى
      const { by, byName, at, ...when } = dated(date);
      const data = { ...when, ...(old ? { editedBy: me.id, editedByName: me.name, editedAt: at } : { by, byName, at }), siteId: d.siteId, type: d.type, amount: Number(d.amount),
        desc: d.desc.trim(), cancelled: d.cancelled === '1', hasReceipt: old?.hasReceipt ?? false };
      const writes = [{ path: ['expenses', id], data, before: old ? { type: old.type, date: old.date, amount: old.amount, desc: old.desc, cancelled: !!old.cancelled } : null }];
      if (d.photo?.size) {
        data.hasReceipt = true;
        writes.push({ path: ['receipts', id], data: { siteId: data.siteId, date: data.date, day: data.day, by: me.id, data: await compress(d.photo) } });
      }
      await fb.save(writes, data.cancelled ? 'إلغاء مصروف' : old ? 'تعديل مصروف' : 'تسجيل مصروف', admin());
      ui.edit = null; toast('تم الحفظ'); return finish();
    }
    if (form.id === 'mealForm') {
      const date = admin() ? ui.date : today();
      const id = `${date}_${d.siteId}`;
      const old = rows.find(r => r.id === id) ?? await fb.getOne('meals', id).catch(() => null);
      const unit = old?.price ?? price, count = Number(d.count);
      await fb.save([{ path: ['meals', id], data: { ...dated(date), siteId: d.siteId, count, price: unit, total: count * unit },
        before: old ? { count: old.count, total: old.total } : null }], old ? 'تعديل وجبات' : 'تسجيل وجبات', admin());
      delete ui.count?.[id];
    }
    if (form.id === 'priceForm') await fb.save([{ path: ['settings', 'meal'], data: { price: Number(d.price) }, before: { price } }], 'تغيير سعر الوجبة', true);
    if (form.id === 'lateForm') await fb.save([{ path: ['settings', 'late'], data: { history: [...late, { from: late.length ? today() : '2000-01-01', factor: Number(d.factor) }] } }], 'تغيير قاعدة التأخر');
    if (form.id === 'typeForm') {
      const name = d.type.trim();
      if (!types().includes(name)) await fb.save([{ path: ['settings', 'types'], data: { list: [...extra, name] } }], 'إضافة نوع مصروف', true);
    }
    toast('تم الحفظ'); draw(true);
  }
  const summary = () => ({ expenses: money(sum(todayE.filter(r => !r.cancelled), 'amount')), meals: sum(todayM, 'count'), cost: money(sum(todayM, 'total')) });
  const editing = () => !!ui.edit;
  const leave = () => { ui.edit = null; };
  const pick = id => { ui.site = id; };
  const open = request => { pending = request; location.hash = '#/expenses'; };

  return { start, stop, expensesView, mealsView, settingsView, click, change, submit, summary, editing, leave, open, pick };
})();
