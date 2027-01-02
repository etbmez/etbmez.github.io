import { icon } from './icons.js';
import { pages } from './pages.js';
import { sites } from './data.js';
import * as fb from './firebase.js';
import { manage } from './manage.js';
import { spend } from './spend.js';
import { office } from './admin.js';
import { treasury } from './treasury.js';

const NAV = [['home', 'اختيار الورشة', 'site'], ['main', 'رئيسية الورشة', 'home'], ['dashboard', 'لوحة التحكم', 'home'], ['sites', 'الورشات', 'site'], ['workers', 'العمال', 'users'], ['jobs', 'عمال حسب العمل', 'wallet'],
  ['attendance', 'الحضور', 'check'], ['expenses', 'المصاريف', 'money'], ['meals', 'وجبات العمال', 'meal'],
  ['cash', 'الخزينة المالية', 'safe'],
  ['payroll', 'الأجور والتسبيقات', 'wallet'], ['reports', 'التقارير', 'chart'], ['log', 'سجل العمليات', 'log'], ['settings', 'الإعدادات', 'gear']];
const TABS = [['main', 'الرئيسية', 'home'], ['attendance', 'الحضور', 'check'], ['expenses', 'المصاريف', 'money'], ['cash', 'الخزينة', 'safe']];
const $ = id => document.getElementById(id);

const SUPERVISOR = ['main', 'home', 'payroll', 'sites', 'workers', 'attendance', 'expenses', 'meals', 'cash', 'jobs'];
let me = null, users = [], stops = [], chosen = null; // null: لم يُختر بعد، '' : كل الورشات (المدير)
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const sees = () => me?.role === 'admin' || me?.role === 'viewer';
const allowed = k => me && (me.role === 'admin' || (me.role === 'viewer' ? !['settings', 'users'].includes(k) : SUPERVISOR.includes(k)));

function nav() {
  $('side').innerHTML = `<img class="brand" src="assets/logo-white.png" alt="ETB.MEZ">` + NAV.filter(([k]) => allowed(k)).map(([k, t, i]) =>
    `<a class="item" data-k="${k}" href="#/${k}">${icon(i)}${t}</a>` + (k === 'sites'
      ? `<div class="sub">${sites.map(s => `<a href="#/sites/${s.id}">${esc(s.name)}</a>`).join('') || 'لا توجد ورشات بعد'}</div>` : '')).join('');
  $('tabs').innerHTML = TABS.filter(([k]) => allowed(k)).map(([k, t, i]) => `<a data-k="${k}" href="#/${k}">${icon(i)}${t}</a>`).join('') + `<button type="button" data-more>${icon('menu')}المزيد</button>`;
  mark();
}
function theme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').innerHTML = icon(dark ? 'sun' : 'moon');
}
let saved = '';
try { saved = localStorage.getItem('theme'); } catch {}
theme(saved === 'dark');
$('theme').onclick = () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  theme(dark);
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
};
function siteHome() {
  if (!chosen) return sees() ? office.dashboardView() : homeView();
  const site = sites.find(s => s.id === chosen), t = treasury.overview(chosen), day = manage.dayCount(chosen);
  const n = v => Number(v).toLocaleString('en-US');
  const date = new Intl.DateTimeFormat('ar-DZ', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Algiers' }).format(new Date());
  const open = me.role === 'admin' || (me.role === 'supervisor' && site.status === 'active');
  const head = `<h1>مرحباً ${esc(me.name)}</h1><p>${date}، ${esc(site.name)}</p>`;
  return (t ? `<a class="hero home${t.balance < 0 ? ' minus' : ''}" href="#/cash">${head}<small>رصيد الخزينة</small><b class="big"><bdi dir="ltr">${n(t.balance)}</bdi> دج</b>
      <div class="split"><div><span>المستلم</span><b><bdi dir="ltr">+${n(t.received)}</bdi></b></div><div><span>المصاريف</span><b><bdi dir="ltr">-${n(t.spent)}</bdi></b></div></div></a>` : `<div class="hero home">${head}<small>رصيد الخزينة</small><b class="big">…</b></div>`) +
    `<div class="quick">${open ? `<button type="button" class="main-act" data-act="cashExpense">${icon('plus')}تسجيل مصروف</button>` : ''}<a href="#/attendance">${icon('check')}الحضور</a>
      <a href="#/meals">${icon('meal')}الوجبات</a>${open ? `<button type="button" data-quick="advance">${icon('wallet')}تسبيق</button>` : ''}</div>
    <div class="dash2"><a class="card" href="#/attendance" style="display:block;align-self:start;margin-bottom:14px"><div class="row" style="margin:0"><b>الحضور اليوم</b><b><bdi dir="ltr">${day.present} / ${day.total}</bdi></b></div>
      <div class="bar"><i style="width:${day.total ? Math.round(day.present / day.total * 100) : 0}%"></i></div></a>
    <div><h2>آخر العمليات</h2>${t ? t.recent || '<div class="card empty"><strong>لا توجد عمليات بعد</strong></div>' : ''}</div></div>`;
}
const current = () => {
  if (chosen === null) return 'home';
  const k = location.hash.slice(2).split('/')[0];
  const known = Object.hasOwn(pages, k) && (allowed(k) || (k === 'users' && me.role === 'admin'));
  return known ? k : sees() ? 'dashboard' : 'attendance';
};
const mark = () => document.querySelectorAll('[data-k]').forEach(a => a.classList.toggle('on', a.dataset.k === current()));
$('menu').innerHTML = icon('menu');
$('today').textContent = new Intl.DateTimeFormat('ar-DZ', { dateStyle: 'full', timeZone: 'Africa/Algiers' }).format(new Date());

function drawer(open) {
  $('side').classList.toggle('open', open);
  $('scrim').classList.toggle('open', open);
  $('menu').setAttribute('aria-expanded', open);
}
$('menu').onclick = () => drawer(true);
$('scrim').onclick = () => drawer(false);
addEventListener('keydown', e => e.key === 'Escape' && drawer(false));

function showUsers() {
  const list = $('userList');
  if (!list) return;
  list.innerHTML = users.filter(u => !u.deleted).map(u => `<div class="card row"><div><b>${esc(u.name)}</b><small>${esc(u.email)} · ${
    u.role === 'admin' ? 'مدير' : u.role === 'viewer' ? 'مُطَّلع (قراءة فقط)' : 'مسؤول ورشة'}${u.active ? '' : ' · موقوف'}</small></div>${
    u.id === me.id ? '' : `<button class="btn" data-toggle="${esc(u.id)}">${u.active ? 'إيقاف' : 'تفعيل'}</button>${u.role !== 'admin' ? `<button class="link danger" data-remove="${esc(u.id)}">حذف</button>` : ''}`}</div>`).join('');
}

const SITE_STATUS = { active: 'نشطة', stopped: 'متوقفة', done: 'مكتملة' };
const homeView = () => `<div class="head"><div><h1>اختر الورشة</h1><p>ستعمل على الورشة التي تختارها</p></div></div>` +
  (sites.map(s => `<button type="button" class="card row pick" data-pick="${esc(s.id)}"><span><b>${esc(s.name)}</b><small>${esc(s.location)} · ${SITE_STATUS[s.status]}</small></span><span class="ic">${icon('site')}</span></button>`).join('')
    || `<div class="card empty"><strong>${sees() ? 'لا توجد ورشات بعد' : 'لم تُعيَّن لك أي ورشة بعد'}</strong></div>`) +
  (sees() ? '<button type="button" class="btn block" data-pick="">كل الورشات (لوحة الإدارة)</button>' : '');
function chip() {
  if (chosen && !sites.some(s => s.id === chosen)) chosen = null;
  $('siteChip').textContent = chosen === null ? '' : `${chosen ? sites.find(s => s.id === chosen).name : 'كل الورشات'} ▾`;
  $('siteChip').hidden = chosen === null;
  document.body.classList.toggle('insite', !!chosen);
}
function pick(id) {
  chosen = id;
  [manage, spend, treasury, office].forEach(m => m.pick(id));
  chip();
  const target = id ? '#/main' : '#/dashboard';
  if (location.hash === target) route(); else location.hash = target;
}

// force=false: تحديث من قاعدة البيانات، فلا نمسح نموذجاً أثناء الكتابة
function draw(force) {
  if (!me) return;
  chip();
  const page = current();
  if (!force && (manage.editing() || spend.editing() || office.editing() || treasury.editing() || document.activeElement?.closest('#view form') || page === 'users' || document.activeElement?.matches('#view input'))) return;
  const views = { sites: () => manage.sitesView(location.hash.split('/')[2]), workers: manage.workersView, attendance: manage.attendanceView,
    expenses: spend.expensesView, meals: spend.mealsView, settings: spend.settingsView,
    dashboard: office.dashboardView, payroll: () => office.payrollView(location.hash.split('/')[2]), reports: office.reportsView, log: office.logView, cash: treasury.view, jobs: () => office.jobsView(location.hash.split('/')[2]), home: homeView, main: siteHome };
  $('view').innerHTML = (views[page] ?? pages[page])();
  if (page === 'users') showUsers();
  mark();
}
function route() {
  manage.leave(); spend.leave(); office.leave(); treasury.leave(); document.activeElement?.blur?.();
  draw(true);
  drawer(false);
  scrollTo(0, 0);
}
addEventListener('hashchange', route);

let timer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(timer);
  timer = setTimeout(() => $('toast').classList.remove('show'), 3500);
}
const ERRORS = { 'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة', 'auth/email-already-in-use': 'هذا البريد مستعمل',
  'auth/too-many-requests': 'محاولات كثيرة، انتظر قليلاً', 'auth/network-request-failed': 'تحقق من الإنترنت',
  'auth/weak-password': 'كلمة المرور ضعيفة', 'permission-denied': 'ليست لديك صلاحية' };
const explain = e => ERRORS[e.code] || 'تعذّر تنفيذ العملية: ' + e.code;

document.addEventListener('click', async e => {
  const t = e.target.closest('button');
  if (!t) return;
  manage.click(t);
  spend.click(t);
  office.click(t);
  treasury.click(t);
  if (t.dataset.pick !== undefined) pick(t.dataset.pick);
  if (t.dataset.home !== undefined) location.hash = '#/home';
  if (t.dataset.more !== undefined) drawer(true);
  if (t.dataset.quick === 'advance') office.newAdvance();
  if (t.dataset.remove) {
    const u = users.find(x => x.id === t.dataset.remove);
    if (u && confirm(`حذف حساب «${u.name}»؟ لن يستطيع الدخول بعد الآن.`)) {
      fb.save([{ path: ['users', u.id], data: { deleted: true, active: false }, before: { name: u.name, active: u.active } },
        ...sites.filter(s => s.supervisorIds?.includes(u.id)).map(s => { const rest = s.supervisorIds.filter(x => x !== u.id);
          return { path: ['sites', s.id], data: { supervisorIds: rest, supervisorId: rest[0] ?? '' } }; })], 'حذف حساب')
        .then(() => toast('تم حذف الحساب'), err => toast(explain(err)));
    }
  }
  if (t.dataset.phase) toast(`تُفعَّل هذه الوظيفة في المرحلة ${t.dataset.phase}`);
  if (t.id === 'user' || t.id === 'leave') fb.logout();
  if (t.dataset.toggle) {
    const u = users.find(x => x.id === t.dataset.toggle);
    fb.setActive(u, !u.active).catch(err => toast(explain(err)));
  }
  if (t.id === 'forgot') {
    const email = $('loginForm').elements.email.value.trim();
    if (!email) return $('error').textContent = 'اكتب بريدك أولاً';
    fb.resetPassword(email).then(() => toast('إن كان الحساب موجوداً ستصلك رسالة'), err => toast(explain(err)));
  }
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, data = Object.fromEntries(new FormData(f)), b = f.querySelector('.btn');
  b.disabled = true;
  try {
    if (f.id === 'loginForm') await fb.login(data.email.trim(), data.password);
    if (f.id === 'userForm') {
      await fb.createUser({ ...data, name: data.name.trim(), email: data.email.trim() });
      f.reset();
      toast('تم إنشاء الحساب');
    }
    if (f.id === 'siteForm' || f.id === 'workerForm') await manage.submit(f, data);
    if (['expenseForm', 'mealForm', 'priceForm', 'lateForm', 'typeForm'].includes(f.id)) await spend.submit(f, data);
    await office.submit(f, data);
    await treasury.submit(f, data);
  } catch (err) {
    if (f.id === 'loginForm') $('error').textContent = explain(err);
    else toast(explain(err));
  }
  b.disabled = false;
});

document.addEventListener('change', e => { if (!e.target.closest('#view')) return; manage.change(e.target); spend.change(e.target); office.change(e.target); treasury.change(e.target); });
document.addEventListener('input', e => { if (e.target.name === 'search') manage.change(e.target); if (e.target.name === 'count') spend.change(e.target); });

fb.watchAuth(async user => {
  manage.stop();
  spend.stop();
  office.stop();
  treasury.stop();
  stops.forEach(stop => stop());
  stops = []; me = null; users = []; chosen = null;
  sites.length = 0;
  document.body.classList.add('out');
  if (!user) return $('view').innerHTML = pages.login();
  $('view').innerHTML = '<div class="empty">جارٍ التحميل…</div>';
  let profile;
  try {
    profile = await fb.getProfile(user.uid);
  } catch (err) {
    return $('view').innerHTML = `<div class="card login"><p>${esc(explain(err))}</p><br><button class="btn block" id="leave">خروج</button></div>`;
  }
  if (!profile?.active) return $('view').innerHTML = `<div class="card login"><h1>الحساب غير مفعّل</h1><p>أرسل هذا المعرّف إلى مدير الإدارة:</p>
    <p class="uid">${esc(user.uid)}</p><button class="btn block" id="leave">خروج</button></div>`;
  me = profile;
  history.replaceState(null, '', '#/home');
  document.body.classList.remove('out');
  $('user').innerHTML = `<span class="uname">${esc(me.name || 'حسابي')} · </span>خروج`;
  const fail = err => toast(explain(err));
  manage.start(me, { toast, draw });
  spend.start(me, { toast, draw, sites: () => sites });
  office.start(me, { toast, draw, sites: () => sites, data: manage.data });
  treasury.start(me, { toast, draw, sites: () => sites, users: () => users, expense: spend.open, advance: office.openAdvance });
  stops.push(fb.watchSites(me, list => {
    // ترقية الورشات القديمة (مسؤول واحد) إلى قائمة مسؤولين
    if (me.role === 'admin') list.filter(s => !s.supervisorIds).forEach(s => fb.save([{ path: ['sites', s.id],
      data: { supervisorIds: s.supervisorId ? [s.supervisorId] : [] } }], 'تحديث مسؤولي الورشة').catch(err => toast(explain(err))));
    sites.splice(0, sites.length, ...list); manage.setSites(list); nav(); draw(); }, fail));
  if (sees()) stops.push(fb.watchUsers(list => { users = list; manage.setUsers(list); showUsers(); }, fail));
  nav();
  route();
});
