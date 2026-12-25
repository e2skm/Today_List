import { pad } from '../lib/date.js';

export default function Focus({ tasks, timer, secondsLeft, minutesToday, onStart, onPause, onReset, onTask }) {
  const pending = tasks.filter((t) => t.status === 'pending');
  return (
    <section className="card focus">
      <div className="tabs">
        {[['focus', 'Focus · 25 min'], ['break', 'Break · 5 min']].map(([mode, label]) => (
          <button key={mode} className={timer.mode === mode ? 'active' : ''} onClick={() => onReset(mode)}>{label}</button>
        ))}
      </div>
      <p className="clock" role="timer">{pad(Math.floor(secondsLeft / 60))}:{pad(secondsLeft % 60)}</p>
      <label className="field">
        <span>Working on</span>
        <select value={timer.taskId} onChange={(e) => onTask(e.target.value)}>
          <option value="">Nothing specific</option>
          {pending.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <div className="actions">
        {timer.endsAt
          ? <button className="btn primary" onClick={onPause}>Pause</button>
          : <button className="btn primary" onClick={onStart}>Start</button>}
        <button className="btn ghost" onClick={() => onReset(timer.mode)}>Reset</button>
      </div>
      <p className="meta">{minutesToday} focused minutes today</p>
    </section>
  );
}
