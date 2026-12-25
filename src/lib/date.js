// All dates are LOCAL calendar dates (YYYY-MM-DD). Never use toISOString() for this:
// it returns the UTC date, which is "yesterday" just after midnight east of Greenwich.
export const pad = (n) => String(n).padStart(2, '0');

export const toDateStr = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseDate = (dateStr, timeStr = '00:00') => {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [h, min] = timeStr.split(':').map(Number);
  return new Date(y, m - 1, d, h, min);
};

export const addDays = (dateStr, n) => {
  const d = parseDate(dateStr);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
};

export const formatDate = (dateStr, today) => {
  if (!dateStr) return 'No date';
  if (dateStr === today) return 'Today';
  if (dateStr === addDays(today, 1)) return 'Tomorrow';
  if (dateStr === addDays(today, -1)) return 'Yesterday';
  return parseDate(dateStr).toLocaleDateString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short',
  });
};
