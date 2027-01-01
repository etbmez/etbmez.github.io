import { initializeApp, deleteApp } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  createUserWithEmailAndPassword } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js';
import { getFirestore, doc, getDoc, collection, query, where, onSnapshot, writeBatch, getDocsFromServer,
  serverTimestamp, Timestamp, orderBy, limit } from 'https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js';

const config = {
  apiKey: 'AIzaSyBeT6lxVrKv4Dilec6eccg3ZYi5Zbo5agA',
  authDomain: 'etb-mez.firebaseapp.com',
  projectId: 'etb-mez',
  storageBucket: 'etb-mez.firebasestorage.app',
  messagingSenderId: '58114280855',
  appId: '1:58114280855:web:e11147b26be0fccd8ec8d2'
};
const app = initializeApp(config);
const auth = getAuth(app);
const db = getFirestore(app);

export const watchAuth = cb => onAuthStateChanged(auth, cb);
export const login = (email, pass) => signInWithEmailAndPassword(auth, email, pass);
export const logout = () => signOut(auth);
export const resetPassword = email => sendPasswordResetEmail(auth, email);
export async function getProfile(uid) {
  const s = await getDoc(doc(db, 'users', uid));
  return s.exists() ? { id: uid, ...s.data() } : null;
}
const rows = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
export const watchSites = (me, cb, fail) => onSnapshot(me.role === 'admin' || me.role === 'viewer' ? collection(db, 'sites')
  : query(collection(db, 'sites'), where('supervisorIds', 'array-contains', me.id)), s => cb(rows(s)), fail);
export const watchUsers = (cb, fail) => onSnapshot(collection(db, 'users'), s => cb(rows(s)), fail);

// كل تعديل إداري يُحفظ مع سطره في سجل العمليات ضمن دفعة واحدة
function logged(ref, data, merge, action, before) {
  const b = writeBatch(db);
  b.set(ref, data, { merge });
  b.set(doc(collection(db, 'logs')), { by: auth.currentUser.uid, at: serverTimestamp(), action,
    target: ref.path, before, after: data });
  return b.commit();
}
// تطبيق ثانوي حتى لا يخرج المدير من حسابه عند إنشاء حساب جديد
export async function createUser({ name, email, password, role }) {
  const second = initializeApp(config, 'creator' + Date.now());
  try {
    const { user } = await createUserWithEmailAndPassword(getAuth(second), email, password);
    await logged(doc(db, 'users', user.uid), { name, email, role, active: true }, false, 'إضافة مستخدم', null);
    await signOut(getAuth(second));
  } finally {
    await deleteApp(second);
  }
}
export const setActive = (u, active) => logged(doc(db, 'users', u.id), { active }, true,
  active ? 'تفعيل مستخدم' : 'إيقاف مستخدم', { active: u.active });
export const watchWhere = (name, filters, cb, fail) => onSnapshot(query(collection(db, name), ...filters.map(([f, v]) => where(f, '==', v))), s => cb(rows(s)), fail);
export const watchDoc = (name, id, cb, fail) => onSnapshot(doc(db, name, id), s => cb(s.exists() ? [{ id, ...s.data() }] : []), fail);
// قراءة كل البيانات من الخادم للنسخة الاحتياطية (للمدير فقط حسب القواعد)
export async function readAll(names) {
  const out = {};
  for (const n of names) out[n] = rows(await getDocsFromServer(collection(db, n)));
  return out;
}
export const newId = name => doc(collection(db, name)).id;
// writes: [{ path: [collection, id], data, before }] ، وكل تعديل إداري يُضاف إلى السجل
export function save(writes, action) {
  const b = writeBatch(db);
  writes.forEach(w => b.set(doc(db, ...w.path), w.data, { merge: true }));
  b.set(doc(collection(db, 'logs')), { by: auth.currentUser.uid, at: serverTimestamp(), action,
    target: writes[0].path.join('/'), before: writes[0].before ?? null, after: writes[0].data });
  return b.commit();
}
export const stamp = () => serverTimestamp();
export const dayOf = date => Timestamp.fromDate(new Date(date + 'T00:00:00Z'));
export async function getOne(name, id) { const s = await getDoc(doc(db, name, id)); return s.exists() ? s.data() : null; }
export const watchIn = (name, field, values, cb, fail) => onSnapshot(query(collection(db, name), where(field, 'in', values)), s => cb(rows(s)), fail);
export const watchLogs = (cb, fail) => onSnapshot(query(collection(db, 'logs'), orderBy('at', 'desc'), limit(200)), s => cb(rows(s)), fail);
