import { addDays, parseDate, toDateStr } from './date.js';

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const CATEGORIES = ['General', 'Work', 'Study', 'Health', 'Personal'];

export const newId = (prefix = 'id') =>
  `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

const clampLevel = (n) => Math.min(5, Math.max(1, parseInt(n, 10) || 1));

// Accepts data saved by the old vanilla-JS version as well as the new one.
export function normaliseTask(t) {
  const id = typeof t.id === 'number' ? `id-${t.id}` : t.id || newId();
  const recurringTaskId =
    typeof t.recurringTaskId === 'number' ? `rec-${t.recurringTaskId}` : t.recurringTaskId;
  return {
    ...t,
    id,
    recurringTaskId,
    name: String(t.name ?? ''),
    dueDate: /^\d{4}-\d{2}-\d{2}$/.test(t.dueDate) ? t.dueDate : '',
    dueTime: /^\d{2}:\d{2}/.test(t.dueTime) ? t.dueTime.slice(0, 5) : '',
    complexity: clampLevel(t.complexity),
    category: t.category || 'General',
    status: ['pending', 'completed', 'deleted'].includes(t.status) ? t.status : 'pending',
  };
}

export function normaliseRecurring(r) {
  return {
    ...r,
    id: typeof r.id === 'number' ? `rec-${r.id}` : r.id || newId('rec'),
    name: String(r.name ?? ''),
    frequency: r.frequency === 'specific' ? 'specific' : 'daily',
    days: Array.isArray(r.days) ? r.days.map(Number) : [],
    time: r.time || '',
    complexity: clampLevel(r.complexity),
    category: r.category || 'General',
  };
}

export const occursOn = (r, dateStr) =>
  r.frequency === 'daily' || r.days.includes(parseDate(dateStr).getDay());

// Creates today's copy of each routine at most once per day. `lastGenerated` stops a
// permanently deleted or renamed copy from reappearing on the next reload.
export function generateRecurring(tasks, recurring, today) {
  let changed = false;
  const added = [];
  const nextRecurring = recurring.map((r) => {
    if (r.lastGenerated === today || !occursOn(r, today)) return r;
    changed = true;
    const exists = tasks.some((t) => t.recurringTaskId === r.id && t.dueDate === today);
    if (!exists) {
      added.push(normaliseTask({
        id: newId(), name: r.name, dueDate: today, dueTime: r.time, category: r.category,
        complexity: r.complexity, status: 'pending', recurringTaskId: r.id, alarm: r.alarm,
      }));
    }
    return { ...r, lastGenerated: today };
  });
  if (!changed) return { tasks, recurring, changed };
  return { tasks: [...tasks, ...added], recurring: nextRecurring, changed };
}

const sortKey = (t) => {
  if (!t.dueDate) return Infinity;
  if (!t.dueTime) return parseDate(t.dueDate, '23:59').getTime() + 1;
  return parseDate(t.dueDate, t.dueTime).getTime();
};

export const sortTasks = (tasks) =>
  [...tasks].sort((a, b) => {
    const x = sortKey(a);
    const y = sortKey(b);
    return x === y ? b.complexity - a.complexity : x - y;
  });

// A task counts towards exactly one day: the day it was completed, otherwise its due date.
// Deleted tasks do not count.
export function statsFor(tasks, day) {
  const list = tasks.filter(
    (t) => t.status !== 'deleted' &&
      (t.status === 'completed' ? (t.completedDate || t.dueDate) === day : t.dueDate === day),
  );
  const done = list.filter((t) => t.status === 'completed');
  const points = (l) => l.reduce((s, t) => s + t.complexity, 0);
  return {
    totalTasks: list.length,
    completedTasks: done.length,
    pendingTasks: list.length - done.length,
    totalPoints: points(list),
    currentPoints: points(done),
    completionRate: list.length ? Math.round((done.length / list.length) * 100) : 0,
  };
}

// Consecutive days with at least one completed task. An unfinished today does not break it.
export function streak(dailyStats, today) {
  let day = dailyStats[today]?.completedTasks > 0 ? today : addDays(today, -1);
  let n = 0;
  while (dailyStats[day]?.completedTasks > 0) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

export function snooze(task, minutes, now = new Date()) {
  const d = new Date(now.getTime() + minutes * 60000);
  return {
    ...task,
    dueDate: toDateStr(d),
    dueTime: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
  };
}
