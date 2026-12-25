import { useState } from 'react';
import { notificationState, download } from '../lib/alerts.js';
import { buildIcs, parseIcs } from '../lib/ics.js';
import { connect, loadGis, pullToday, pushTasks } from '../lib/google.js';
import { parseBackup } from '../lib/storage.js';

const envClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

export default function Settings({ state, today, onSettings, onToggle, onImport, onRestore }) {
  const { settings, tasks, recurring } = state;
  const [permission, setPermission] = useState(notificationState());
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const clientId = (settings.googleClientId || envClientId).trim();

  const run = async (fn) => {
    setBusy(true);
    setMessage('Working…');
    try { setMessage(await fn()); } catch (e) { setMessage(e.message); }
    setBusy(false);
  };

  const readFile = (handler) => (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) run(async () => handler(await file.text()));
  };

  const push = () => run(async () => {
    await connect(clientId);
    const n = await pushTasks(tasks, recurring, { lead: settings.lead, today });
    return `Sent ${n} item(s) to Google Calendar.`;
  });

  const pull = () => run(async () => {
    await connect(clientId);
    const n = onImport(await pullToday(today));
    return `Imported ${n} new event(s) from today.`;
  });

  return (
    <>
      {message && <p className="card notice" role="status">{message}</p>}

      <section className="card">
        <h2>Reminders and alarms</h2>
        <p className="hint">These work while Today List is open or running in the background. To be alerted when it is closed, send your tasks to your calendar below.</p>
        <div className="row">
          {permission === 'granted' ? <span className="chip">Notifications on</span>
            : permission === 'unsupported' ? <span className="hint">This browser does not support notifications. On iPhone, add the app to your Home Screen first.</span>
              : permission === 'denied' ? <span className="error">Notifications are blocked. Allow them in your browser&apos;s site settings.</span>
                : <button className="btn primary" onClick={async () => setPermission(await Notification.requestPermission())}>Turn on notifications</button>}
          <label className="field"><span>Remind me</span>
            <select value={settings.lead} onChange={(e) => onSettings({ lead: Number(e.target.value) })}>
              {[0, 5, 10, 15, 30, 60].map((n) => <option key={n} value={n}>{n ? `${n} minutes before` : 'At the due time'}</option>)}
            </select></label>
          <label className="check"><input type="checkbox" checked={settings.sound} onChange={(e) => onSettings({ sound: e.target.checked })} /> Play sounds</label>
          <label className="check"><input type="checkbox" checked={state.showCountdown} onChange={() => onToggle('showCountdown')} /> Show time left today</label>
        </div>
      </section>

      <section className="card">
        <h2>Calendar file</h2>
        <p className="hint">Works with Google, Apple, Outlook and Samsung calendars. Your calendar then raises the alerts, even with this app closed.</p>
        <div className="row">
          <button className="btn primary" onClick={() => download('today-list.ics', buildIcs(tasks, recurring, { lead: settings.lead, today }), 'text/calendar')}>Export to calendar (.ics)</button>
          <label className="btn ghost file">Import .ics
            <input type="file" accept=".ics,text/calendar" onChange={readFile((text) => {
              const { events, skipped } = parseIcs(text);
              const n = onImport(events.map((ev) => ({ ...ev, gcalId: ev.uid })));
              return `Imported ${n} event(s).${skipped ? ` Skipped ${skipped} repeating event(s).` : ''}`;
            })} />
          </label>
        </div>
      </section>

      <section className="card">
        <h2>Google Calendar sync</h2>
        <p className="hint">Needs a free OAuth Client ID from Google Cloud (steps are in the README).</p>
        <div className="row">
          {!envClientId && (
            <label className="field grow"><span>OAuth Client ID</span>
              <input value={settings.googleClientId} placeholder="xxxx.apps.googleusercontent.com"
                onChange={(e) => onSettings({ googleClientId: e.target.value })}
                onBlur={() => clientId && loadGis().catch(() => {})} /></label>
          )}
          <button className="btn primary" disabled={!clientId || busy} onClick={push}>Send tasks to Google</button>
          <button className="btn ghost" disabled={!clientId || busy} onClick={pull}>Import today&apos;s events</button>
        </div>
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="hint">Everything is stored on this device only. Back it up before clearing your browser or changing phones.</p>
        <div className="row">
          <button className="btn primary" onClick={() => download(`today-list-backup-${today}.json`,
            JSON.stringify({ tasks, recurring, dailyStats: state.dailyStats, focusLog: state.focusLog }), 'application/json')}>Download backup</button>
          <label className="btn ghost file">Restore backup
            <input type="file" accept=".json,application/json" onChange={readFile((text) => {
              const data = parseBackup(text);
              if (!window.confirm('Replace all current tasks with this backup?')) return 'Restore cancelled.';
              onRestore(data);
              return 'Backup restored.';
            })} />
          </label>
        </div>
      </section>
    </>
  );
}
