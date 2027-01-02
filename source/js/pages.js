import { icon } from './icons.js';
import { sites } from './data.js';

const head = (t, s, action, phase) => `<div class="head"><div><h1>${t}</h1><p>${s}</p></div>${
  action ? `<button class="btn" data-phase="${phase}">${icon('plus')}${action}</button>` : ''}</div>`;
const siteSelect = () => `<label class="field">الورشة<select><option>كل الورشات</option>${sites.map(s => `<option>${s.name}</option>`).join('')}</select></label>`;
const date = (label = 'التاريخ', type = 'date') => `<label class="field">${label}<input type="${type}" value="${
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Algiers' }).format(new Date()).slice(0, type === 'month' ? 7 : 10)}"></label>`;
const filters = (...f) => `<div class="filters">${f.join('')}</div>`;
const empty = (i, t, s) => `<div class="card empty"><span class="ic">${icon(i)}</span><strong>${t}</strong>${s}</div>`;
const stat = (i, label, value) => `<div class="card stat"><span class="ic">${icon(i)}</span><div><small>${label}</small><b>${value}</b></div></div>`;
const chips = list => `<div class="chips">${list.map(([l, v]) => `<div class="chip"><b>${v}</b>${l}</div>`).join('')}</div>`;
const tiles = (list, phase) => `<div class="tiles">${list.map(([i, t]) => `<button class="card tile" data-phase="${phase}"><span class="ic">${icon(i)}</span>${t}</button>`).join('')}</div>`;

export const pages = {
  dashboard: () => head('لوحة التحكم', 'نظرة سريعة على ورشات اليوم') + filters(siteSelect(), date()) +
    `<div class="stats">${stat('site', 'الورشات النشطة', 0)}${stat('users', 'الحاضرون اليوم', 0)}${stat('users', 'الغائبون اليوم', 0)}${
      stat('money', 'مصاريف اليوم', '0 دج')}${stat('meal', 'وجبات اليوم', 0)}${stat('wallet', 'تكلفة الوجبات', '0 دج')}</div>
    <div class="cols"><section><h2>المصاريف خلال آخر 7 أيام</h2>${empty('chart', 'لا توجد مصاريف بعد', 'يظهر المنحنى بعد أول تسجيل')}</section>
    <section><h2>أحدث التسجيلات</h2>${empty('log', 'لا توجد تسجيلات بعد', 'تظهر هنا فور حفظها')}</section></div>`,
  sites: () => head('الورشات', 'إدارة ورشات البناء والأشغال', 'ورشة جديدة', 3) + empty('site', 'لا توجد ورشات', 'أضف أول ورشة لتبدأ'),
  jobs: () => '',
  workers: () => head('العمال', 'ملف واحد لكل عامل', 'عامل جديد', 3) + filters(siteSelect(),
    '<label class="field">بحث<input type="search" placeholder="الاسم واللقب"></label>') + empty('users', 'لا يوجد عمال', 'أضف العمال وعيّن لكل منهم ورشة'),
  attendance: () => head('الحضور اليومي', 'تسجيل سريع بنقرة لكل عامل') + filters(siteSelect(), date()) +
    chips([['حاضر', 0], ['غائب', 0], ['متأخر', 0], ['نصف يوم', 0]]) + empty('check', 'لا يوجد عمال لتسجيلهم', 'تظهر قائمة عمال الورشة هنا'),
  expenses: () => head('المصاريف', 'المصاريف اليومية مع صور الفواتير', 'مصروف جديد', 4) + filters(siteSelect(), date(),
    '<label class="field">النوع<select><option>كل الأنواع</option><option>مواد البناء</option><option>أجور العمال</option><option>النقل والوقود</option><option>كراء المعدات</option><option>الصيانة والإصلاح</option><option>مصاريف أخرى</option></select></label>') +
    chips([['مجموع اليوم', '0 دج'], ['مجموع الشهر', '0 دج']]) + empty('money', 'لا توجد مصاريف', 'سجّل أول مصروف'),
  meals: () => head('وجبات العمال', 'سعر الوجبة الحالي: 250 دج', 'تسجيل وجبات', 4) + filters(siteSelect(), date()) +
    chips([['عدد الوجبات', 0], ['التكلفة الإجمالية', '0 دج']]) + empty('meal', 'لا توجد وجبات مسجلة', 'سجّل عدد وجبات اليوم'),
  payroll: () => head('الأجور والتسبيقات', 'المستحقات الشهرية وترحيل التسبيقات', 'تسبيق جديد', 5) + filters(siteSelect(), date('الشهر', 'month')) +
    chips([['الأجور المستحقة', '0 دج'], ['التسبيقات', '0 دج'], ['صافي المستحقات', '0 دج']]) + empty('wallet', 'لا توجد كشوف بعد', 'تُحسب تلقائياً من سجل الحضور'),
  reports: () => head('التقارير', 'تقرير مستقل لكل ورشة') + filters(siteSelect(), date('من'), date('إلى')) +
    tiles([['check', 'الحضور اليومي'], ['check', 'الحضور الشهري'], ['users', 'الغياب والتأخر'], ['money', 'المصاريف'], ['meal', 'وجبات العمال'], ['wallet', 'أجور العمال'], ['wallet', 'التسبيقات'], ['users', 'كشف حساب عامل']], 6),
  home: () => '',
  cash: () => '',
  main: () => '',
  log: () => head('سجل العمليات', 'من فعل ماذا ومتى') + filters(date()) + empty('log', 'السجل فارغ', 'تُسجَّل كل العمليات هنا ولا تُمحى'),
  settings: () => head('الإعدادات', 'خاصة بمدير الإدارة') +
    `<p><a class="btn" href="#/users">${icon('users')}المستخدمون والصلاحيات</a></p><br>` + tiles([['meal', 'سعر الوجبة'], ['money', 'أنواع المصاريف'], ['check', 'قاعدة احتساب التأخر']], 2),
  users: () => head('المستخدمون', 'حسابات الإدارة ومسؤولي الورشات') +
    `<div class="cols"><form class="card" id="userForm"><h2>حساب جديد</h2>
    <label class="field">الاسم واللقب<input name="name" required></label>
    <label class="field">البريد الإلكتروني<input name="email" type="email" required dir="ltr"></label>
    <label class="field">كلمة المرور (8 أحرف على الأقل)<input name="password" type="password" minlength="8" required dir="ltr" autocomplete="new-password"></label>
    <label class="field">الدور<select name="role"><option value="supervisor">مسؤول ورشة</option><option value="viewer">مُطَّلع (قراءة فقط)</option><option value="admin">مدير الإدارة</option></select></label>
    <button class="btn block">إنشاء الحساب</button></form><div id="userList"></div></div>`,
  login: () => `<img class="login-logo" src="assets/logo-white.png" alt="ETB.MEZ"><form class="card login" id="loginForm"><h1>أهلاً بك</h1><p>سجّل الدخول لمتابعة ورشاتك</p><br>
    <label class="field">البريد الإلكتروني<input name="email" type="email" required autocomplete="email" dir="ltr"></label>
    <label class="field">كلمة المرور<input name="password" type="password" required autocomplete="current-password" dir="ltr"></label>
    <p class="error" id="error" role="alert"></p>
    <button class="btn block">دخول</button><button type="button" class="link" id="forgot">نسيت كلمة المرور؟</button></form>`
};
