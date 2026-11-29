export function toLocalYmd(val: any): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    if (/^\d{4}-\d{2}-\d{2}\s/.test(trimmed)) {
      return trimmed.substring(0, 10);
    }
  }
  const d = val instanceof Date ? val : new Date(String(val));
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function isApprovedStatus(status: any): boolean {
  return String(status || '').trim().toUpperCase() === 'APPROVED';
}

export function isPendingStatus(status: any): boolean {
  return String(status || '').trim().toUpperCase() === 'PENDING';
}

export function isDateInLeaveRange(dateStr: string, startVal: any, endVal: any): boolean {
  const startStr = toLocalYmd(startVal);
  const endStr = toLocalYmd(endVal) || startStr;
  if (!dateStr || !startStr) return false;
  return dateStr >= startStr && dateStr <= endStr;
}

export function getLeaveBadgeCode(
  leaveType?: string | null,
  session?: string | null,
  startDate?: any,
  endDate?: any
): string {
  const upper = String(leaveType || '').trim().toUpperCase();
  const sess = String(session || 'Full Day').trim().toUpperCase();
  const startStr = toLocalYmd(startDate);
  const endStr = toLocalYmd(endDate);
  const isHalf =
    (!startStr || !endStr || startStr === endStr) &&
    (sess.includes('FIRST') || sess.includes('SECOND') || sess.includes('HALF'));

  let code = 'L';
  if (upper.includes('CASUAL') || upper === 'CL' || upper === 'CL/2') code = 'CL';
  else if (upper.includes('EARNED') || upper === 'EL' || upper === 'EL/2') code = 'EL';
  else if (upper.includes('SICK') || upper === 'SL' || upper === 'SL/2') code = 'SL';
  else if (upper.includes('MATERNITY') || upper === 'ML') code = 'ML';
  else if (upper.includes('PATERNITY') || upper === 'PTL') code = 'PTL';
  else if (upper.includes('PARENTAL') || upper === 'PL') code = 'PL';
  else if (upper.includes('LOSS') || upper.includes('LOST') || upper === 'LOP' || upper === 'LWP') code = 'LOP';

  if (isHalf && ['CL', 'EL', 'SL'].includes(code)) {
    return `${code}/2`;
  }
  return isHalf ? 'HD' : code;
}

export function formatLeaveStatusLabel(leaveType?: string | null, session?: string | null): string {
  const code = getLeaveBadgeCode(leaveType, session);
  const typeLabel = leaveType || code;
  if (session && String(session).toLowerCase() !== 'full day') {
    return `${typeLabel} (${session})`;
  }
  return typeLabel;
}
