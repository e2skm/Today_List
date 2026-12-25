import { parseDate } from './date.js';

const GRACE_MS = 60 * 60 * 1000; // still alert if the app was opened up to 1h late

export const reminderKey = (t, lead) => `${t.id}|${t.dueDate}T${t.dueTime}|${lead}`;

export function dueReminders(tasks, leadMinutes, sent, now = Date.now()) {
  return tasks.filter((t) => {
    if (t.status !== 'pending' || !t.dueDate || !t.dueTime) return false;
    const due = parseDate(t.dueDate, t.dueTime).getTime();
    return now >= due - leadMinutes * 60000 && now <= due + GRACE_MS &&
      !sent[reminderKey(t, leadMinutes)];
  });
}
