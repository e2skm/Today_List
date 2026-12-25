import { useState } from 'react';
import Icon from './Icon.jsx';
import { CATEGORIES, DAY_NAMES } from '../lib/tasks.js';

const blank = { name: '', frequency: 'daily', days: [], time: '', complexity: 1, category: 'General', alarm: false };

export default function Routines({ recurring, onSave, onDelete }) {
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const toggleDay = (d) => setForm((f) => ({
    ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d].sort(),
  }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Enter a task name.');
    if (form.frequency === 'specific' && !form.days.length) return setError('Pick at least one day.');
    onSave({ ...form, name: form.name.trim(), complexity: Number(form.complexity) });
    setForm(blank);
    setError('');
  };

  return (
    <>
      <form className="card task-form" onSubmit={submit}>
        <label className="field grow"><span>Routine</span>
          <input value={form.name} onChange={set('name')} placeholder="e.g. Train" maxLength={200} /></label>
        <label className="field"><span>Repeats</span>
          <select value={form.frequency} onChange={set('frequency')}>
            <option value="daily">Daily</option>
            <option value="specific">Specific days</option>
          </select></label>
        <label className="field"><span>Time</span>
          <input type="time" value={form.time} onChange={set('time')} /></label>
        <label className="field"><span>Category</span>
          <select value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select></label>
        <label className="field"><span>Level</span>
          <select value={form.complexity} onChange={set('complexity')}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Level {n}</option>)}
          </select></label>
        {form.frequency === 'specific' && (
          <div className="days">
            {DAY_NAMES.map((name, d) => (
              <button type="button" key={name} aria-pressed={form.days.includes(d)} onClick={() => toggleDay(d)}>
                {name}
              </button>
            ))}
          </div>
        )}
        <label className="check"><input type="checkbox" checked={!!form.alarm} onChange={set('alarm')} /> Ring as alarm</label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          {form.id && <button type="button" className="btn ghost" onClick={() => setForm(blank)}>Cancel</button>}
          <button className="btn primary">{form.id ? 'Update routine' : 'Add routine'}</button>
        </div>
      </form>

      {!recurring.length && <p className="empty">No routines yet. Add habits that should appear automatically.</p>}
      <ul className="task-list">
        {recurring.map((r) => (
          <li key={r.id} className={`card task level-${r.complexity}`}>
            <div className="task-body">
              <p className="task-name">{r.name}</p>
              <p className="meta">
                <span>{r.frequency === 'daily' ? 'Daily' : `Every ${r.days.map((d) => DAY_NAMES[d]).join(', ')}`}
                  {r.time && ` at ${r.time}`}</span>
                <span className="chip">{r.category}</span>
                <span className="chip">{r.complexity} {r.complexity === 1 ? 'pt' : 'pts'}</span>
              </p>
            </div>
            <div className="task-actions">
              <button className="icon-btn" aria-label="Edit routine" onClick={() => setForm({ ...blank, ...r })}><Icon name="edit" /></button>
              <button className="icon-btn danger" aria-label="Delete routine" onClick={() => onDelete(r.id)}><Icon name="trash" /></button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
