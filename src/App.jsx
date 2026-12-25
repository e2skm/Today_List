import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './components/Icon.jsx';
import Today from './components/Today.jsx';
import Routines from './components/Routines.jsx';
import Focus from './components/Focus.jsx';
import Insights from './components/Insights.jsx';
import Settings from './components/Settings.jsx';
import { parseDate, toDateStr } from './lib/date.js';
import { generateRecurring, newId, normaliseRecurring, normaliseTask, snooze, statsFor, streak } from './lib/tasks.js';
import { KEYS, loadState, write } from './lib/storage.js';
import { dueReminders, reminderKey } from './lib/reminders.js';
import { chime, notify, unlockAudio } from './lib/alerts.js';

const VIEWS = [
  ['today', 'Today', 'list'], ['routines', 'Routines', 'repeat'], ['focus', 'Focus', 'timer'],
  ['insights', 'Insights', 'chart'], ['settings', 'Settings', 'settings'],
];
const DURATION = { focus: 25 * 60, break: 5 * 60 };

const readSent = () => {
  try { return JSON.parse(localStorage.getItem('sentReminders')) || {}; } catch { return {}; }
};

function usePersist(state, name) {
  useEffect(() => { write(KEYS[name], state[name]); }, [state[name]]);
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [view, setView] = useState('today');
  const [editingId, setEditingId] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState(null);
  const [alarms, setAlarms] = useState([]);
  const [timer, setTimer] = useState({ mode: 'focus', endsAt: null, left: DURATION.focus, taskId: '' });
  const sent = useRef(readSent());

  const today = toDateStr(new Date(now));
  const { tasks, recurring, settings } = state;
  const patch = (fn) => setState((s) => ({ ...s, ...fn(s) }));
  const patchTask = (id, fn) => patch((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? fn(t) : t)) }));

  // Persist each slice under its own key.
  usePersist(state, 'tasks');
  usePersist(state, 'recurring');
  usePersist(state, 'dailyStats');
  usePersist(state, 'focusLog');
  usePersist(state, 'settings');
  usePersist(state, 'darkMode');
  usePersist(state, 'showCountdown');

  useEffect(() => {
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, 1000);
    const sync = (e) => { if (Object.values(KEYS).includes(e.key)) setState(loadState()); };
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('storage', sync);
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('storage', sync);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => {
    const key = (e) => {
      if (e.key !== 'n' || e.ctrlKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      e.preventDefault();
      setView('today');
      setTimeout(() => document.getElementById('task-name')?.focus());
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  useEffect(() => { document.documentElement.dataset.theme = state.darkMode ? 'dark' : 'light'; }, [state.darkMode]);

  // Routines appear when a new day starts or a routine changes.
  useEffect(() => {
    patch((s) => {
      const r = generateRecurring(s.tasks, s.recurring, today);
      return r.changed ? { tasks: r.tasks, recurring: r.recurring } : {};
    });
  }, [today, recurring]);

  const stats = useMemo(() => statsFor(tasks, today), [tasks, today]);
  useEffect(() => {
    patch((s) => ({ dailyStats: { ...s.dailyStats, [today]: stats } }));
  }, [stats, today]);

  // Reminders and alarms.
  useEffect(() => {
    const plain = dueReminders(tasks.filter((t) => !t.alarm), settings.lead, sent.current, now)
      .map((t) => [t, settings.lead]);
    const ringing = dueReminders(tasks.filter((t) => t.alarm), 0, sent.current, now).map((t) => [t, 0]);
    if (!plain.length && !ringing.length) return;
    for (const [t, lead] of [...plain, ...ringing]) {
      sent.current[reminderKey(t, lead)] = now;
      notify(t.name, `Due at ${t.dueTime}`, t.id);
    }
    for (const k of Object.keys(sent.current)) {
      if (now - sent.current[k] > 7 * 86400000) delete sent.current[k];
    }
    write('sentReminders', sent.current);
    if (plain.length) {
      setToast({ text: `Reminder: ${plain.map(([t]) => `${t.name} at ${t.dueTime}`).join(', ')}` });
      if (settings.sound) chime();
    }
    if (ringing.length) setAlarms((a) => [...a, ...ringing.map(([t]) => t.id)]);
  }, [now, tasks, settings]);

  const activeAlarm = tasks.find((t) => t.status === 'pending' && alarms.includes(t.id));
  useEffect(() => {
    if (!activeAlarm || !settings.sound) return undefined;
    chime();
    const id = setInterval(chime, 1500);
    return () => clearInterval(id);
  }, [activeAlarm?.id, settings.sound]);
  const dismissAlarm = (id) => setAlarms((a) => a.filter((x) => x !== id));

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 8000);
    return () => clearTimeout(id);
  }, [toast]);

  // Focus timer is based on an end time, so it stays accurate in background tabs.
  const secondsLeft = timer.endsAt ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : timer.left;
  useEffect(() => {
    if (!timer.endsAt || now < timer.endsAt) return;
    const wasFocus = timer.mode === 'focus';
    const next = wasFocus ? 'break' : 'focus';
    if (wasFocus) patch((s) => ({ focusLog: { ...s.focusLog, [today]: (s.focusLog[today] ?? 0) + 25 } }));
    setTimer((t) => ({ ...t, mode: next, endsAt: null, left: DURATION[next] }));
    const text = wasFocus ? 'Focus session done. Take a break.' : 'Break over. Ready for another round?';
    setToast({ text });
    notify('Today List', text, 'focus');
    if (settings.sound) chime();
  }, [now]);

  const actions = {
    save: (form) => {
      if (form.id) patchTask(form.id, () => normaliseTask(form));
      else patch((s) => ({ tasks: [...s.tasks, normaliseTask({ ...form, id: newId(), status: 'pending' })] }));
      setEditingId(null);
    },
    edit: setEditingId,
    complete: (id) => {
      patchTask(id, (t) => ({ ...t, status: 'completed', completedDate: today }));
      setToast({ text: 'Task completed. Nice work.', undo: () => actions.restore(id) });
      if (editingId === id) setEditingId(null);
      dismissAlarm(id);
    },
    remove: (id) => {
      patchTask(id, (t) => ({ ...t, status: 'deleted', deletedDate: today }));
      setToast({ text: 'Task deleted.', undo: () => actions.restore(id) });
      if (editingId === id) setEditingId(null);
    },
    restore: (id) => patchTask(id, ({ completedDate, deletedDate, ...t }) => ({ ...t, status: 'pending' })),
    purge: (id) => patch((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) })),
    snooze: (id, minutes) => {
      patchTask(id, (t) => {
        // Push back from the due time if it is still ahead, otherwise from now.
        const due = t.dueDate && t.dueTime ? parseDate(t.dueDate, t.dueTime).getTime() : 0;
        return snooze(t, minutes, new Date(Math.max(due, Date.now())));
      });
      dismissAlarm(id);
      setToast({ text: `Snoozed for ${minutes} minutes.` });
    },
  };

  const saveRoutine = (form) => patch((s) => {
    if (!form.id) return { recurring: [...s.recurring, normaliseRecurring({ ...form, id: newId('rec') })] };
    return {
      recurring: s.recurring.map((r) => (r.id === form.id ? normaliseRecurring(form) : r)),
      tasks: s.tasks.map((t) => (t.recurringTaskId === form.id && t.status === 'pending' && t.dueDate === today
        ? { ...t, name: form.name, dueTime: form.time, complexity: form.complexity, category: form.category, alarm: form.alarm }
        : t)),
    };
  });

  const importEvents = (events) => {
    const known = new Set(tasks.map((t) => t.gcalId).filter(Boolean));
    const fresh = events.filter((e) => !known.has(e.gcalId) && !String(e.gcalId).endsWith('@todaylist'));
    patch((s) => ({ tasks: [...s.tasks, ...fresh.map(({ uid, ...e }) => normaliseTask({ ...e, id: newId(), status: 'pending' }))] }));
    return fresh.length;
  };

  const countdown = (() => {
    if (!state.showCountdown) return null;
    const end = new Date(now);
    end.setHours(24, 0, 0, 0);
    const mins = Math.floor((end - now) / 60000);
    return `${Math.floor(mins / 60)}h ${mins % 60}m`;
  })();

  const title = VIEWS.find(([k]) => k === view)[1];

  return (
    <div className="app">
      <nav className="nav" aria-label="Main">
        <div className="brand"><img src="./icons/icon-64.png" alt="" /> <span>Today List</span></div>
        {VIEWS.map(([key, label, icon]) => (
          <button key={key} className={view === key ? 'active' : ''} aria-current={view === key ? 'page' : undefined}
            onClick={() => setView(key)}>
            <Icon name={icon} /> <span>{label}</span>
          </button>
        ))}
      </nav>

      <main>
        <header>
          <div>
            <h1>{title}</h1>
            <p>{new Date(now).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          </div>
          <button className="icon-btn" onClick={() => patch((s) => ({ darkMode: !s.darkMode }))}
            aria-label={state.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
            <Icon name={state.darkMode ? 'sun' : 'moon'} />
          </button>
        </header>

        {view === 'today' && (
          <Today tasks={tasks} today={today} stats={stats} countdown={countdown} editingId={editingId}
            streakDays={streak({ ...state.dailyStats, [today]: stats }, today)} actions={actions} />
        )}
        {view === 'routines' && (
          <Routines recurring={recurring} onSave={saveRoutine}
            onDelete={(id) => window.confirm('Delete this routine? Tasks already on your list stay.') &&
              patch((s) => ({ recurring: s.recurring.filter((r) => r.id !== id) }))} />
        )}
        {view === 'focus' && (
          <Focus tasks={tasks} timer={timer} secondsLeft={secondsLeft} minutesToday={state.focusLog[today] ?? 0}
            onStart={() => setTimer((t) => ({ ...t, endsAt: Date.now() + t.left * 1000 }))}
            onPause={() => setTimer((t) => ({ ...t, endsAt: null, left: secondsLeft }))}
            onReset={(mode) => setTimer((t) => ({ ...t, mode, endsAt: null, left: DURATION[mode] }))}
            onTask={(taskId) => setTimer((t) => ({ ...t, taskId }))} />
        )}
        {view === 'insights' && <Insights dailyStats={state.dailyStats} focusLog={state.focusLog} today={today} />}
        {view === 'settings' && (
          <Settings state={state} today={today}
            onSettings={(p) => patch((s) => ({ settings: { ...s.settings, ...p } }))}
            onToggle={(k) => patch((s) => ({ [k]: !s[k] }))}
            onImport={importEvents}
            onRestore={(data) => patch(() => data)} />
        )}
      </main>

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && <button onClick={() => { toast.undo(); setToast(null); }}>Undo</button>}
          <button onClick={() => setToast(null)} aria-label="Dismiss">✕</button>
        </div>
      )}

      {activeAlarm && (
        <div className="overlay">
          <div className="card alarm" role="alertdialog" aria-modal="true" aria-label="Alarm">
            <Icon name="snooze" size={48} />
            <h2>{activeAlarm.name}</h2>
            <p>Due at {activeAlarm.dueTime}</p>
            <div className="actions">
              <button className="btn ghost" onClick={() => actions.snooze(activeAlarm.id, 10)}>Snooze 10 min</button>
              <button className="btn ghost" onClick={() => dismissAlarm(activeAlarm.id)}>Stop</button>
              <button className="btn primary" autoFocus onClick={() => actions.complete(activeAlarm.id)}>Done</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
