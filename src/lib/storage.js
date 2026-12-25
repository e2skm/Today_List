import { normaliseRecurring, normaliseTask, newId } from './tasks.js';
import { toDateStr } from './date.js';

export const DEFAULT_SETTINGS = { lead: 10, sound: true, googleClientId: '' };

const read = (key, fallback) => {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch {
    return fallback;
  }
};

export const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
};

// Same keys as the original app, so existing data carries over on the same web address.
export function loadState() {
  const tasks = read('todoList', null);
  const storedDark = read('darkMode', null);
  return {
    tasks: tasks
      ? tasks.map(normaliseTask)
      : [normaliseTask({ id: newId(), name: 'Plan your day: add your first task', dueDate: toDateStr(), complexity: 1 })],
    recurring: read('recurringTasks', []).map(normaliseRecurring),
    dailyStats: read('dailyStats', {}),
    focusLog: read('focusLog', {}),
    settings: { ...DEFAULT_SETTINGS, ...read('settings', {}) },
    darkMode: storedDark ?? window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false,
    showCountdown: read('showCountdown', true),
  };
}

export const KEYS = {
  tasks: 'todoList', recurring: 'recurringTasks', dailyStats: 'dailyStats', focusLog: 'focusLog',
  settings: 'settings', darkMode: 'darkMode', showCountdown: 'showCountdown',
};

export function parseBackup(text) {
  const data = JSON.parse(text);
  // New backups use state names; a raw dump of the old app uses localStorage keys.
  const tasks = data.tasks ?? data.todoList;
  const recurring = data.recurring ?? data.recurringTasks ?? [];
  if (!Array.isArray(tasks) || !Array.isArray(recurring)) {
    throw new Error('This file is not a Today List backup');
  }
  return {
    tasks: tasks.map(normaliseTask),
    recurring: recurring.map(normaliseRecurring),
    dailyStats: data.dailyStats ?? {},
    focusLog: data.focusLog ?? {},
  };
}
