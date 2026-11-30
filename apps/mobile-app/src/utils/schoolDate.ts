export const schoolTimezone = process.env.EXPO_PUBLIC_SCHOOL_TIMEZONE || 'Asia/Kolkata';

export function schoolDate(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: schoolTimezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  return ['year', 'month', 'day'].map((part) => parts.find(({ type }) => type === part)?.value).join('-');
}

export function dateLabel(date: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short',
  }).format(new Date(date + 'T12:00:00Z'));
}

export const assignmentLabel = (item: { grade: string; section: string; subject: string }) =>
  item.grade + ' ' + item.section + ' · ' + item.subject;
