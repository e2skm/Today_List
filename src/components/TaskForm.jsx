import { useEffect, useRef, useState } from 'react';
import { CATEGORIES } from '../lib/tasks.js';

const blank = (date) => ({
  name: '', dueDate: date, dueTime: '', complexity: 1, category: 'General', alarm: false,
});

export default function TaskForm({ today, editing, onSave, onCancel }) {
  const [form, setForm] = useState(blank(today));
  const nameRef = useRef(null);

  useEffect(() => {
    setForm(editing ? { ...blank(''), ...editing } : blank(today));
    if (editing) {
      nameRef.current.focus();
      nameRef.current.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, [editing?.id, today]);

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return nameRef.current.focus();
    onSave({ ...form, name: form.name.trim(), complexity: Number(form.complexity) });
    if (!editing) setForm(blank(today));
  };

  return (
    <form className="card task-form" onSubmit={submit}>
      <label className="field grow">
        <span>Task</span>
        <input id="task-name" ref={nameRef} value={form.name} onChange={set('name')}
          placeholder="What needs doing?  (press N)" maxLength={200} />
      </label>
      <label className="field">
        <span>Date</span>
        <input type="date" value={form.dueDate} onChange={set('dueDate')} />
      </label>
      <label className="field">
        <span>Time</span>
        <input type="time" value={form.dueTime} onChange={set('dueTime')} />
      </label>
      <label className="field">
        <span>Category</span>
        <select value={form.category} onChange={set('category')}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Level</span>
        <select value={form.complexity} onChange={set('complexity')}>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Level {n}</option>)}
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={!!form.alarm} onChange={set('alarm')} /> Ring as alarm
      </label>
      <div className="actions">
        {editing && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
        <button className="btn primary">{editing ? 'Update task' : 'Add task'}</button>
      </div>
    </form>
  );
}
