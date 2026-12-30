// حساب المستحقات: دالة صرفة تُشتق من السجلات، فلا يمكن خصم تسبيق مرتين
export function valueOn(history, date, key, fallback) {
  const list = [...(history ?? [])].sort((a, b) => a.from.localeCompare(b.from));
  if (!list.length) return fallback;
  return list.filter(h => h.from <= date).pop()?.[key] ?? list[0][key];
}
export function statement(records, advances, wageHistory, lateHistory, month) {
  const live = advances.filter(a => !a.cancelled);
  const months = [...new Set([...records.map(r => r.month), ...live.map(a => a.month), month])].filter(m => m <= month).sort();
  let carry = 0, out;
  for (const m of months) {
    const days = records.filter(r => r.month === m);
    const earned = Math.round(days.reduce((total, r) => {
      const factor = { present: 1, half: .5, absent: 0 }[r.status] ?? valueOn(lateHistory, r.date, 'factor', 1);
      return total + factor * valueOn(wageHistory, r.date, 'amount', 0);
    }, 0));
    const fresh = live.filter(a => a.month === m).reduce((t, a) => t + a.amount, 0);
    const deducted = Math.min(earned, carry + fresh);
    const count = s => days.filter(r => r.status === s).length;
    out = { month: m, present: count('present'), half: count('half'), absent: count('absent'), late: count('late'),
      earned, fresh, carried: carry, deducted, net: earned - deducted, remaining: carry + fresh - deducted };
    carry = out.remaining;
  }
  return out;
}
