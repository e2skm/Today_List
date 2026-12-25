import { useState } from 'react';
import Icon from './Icon.jsx';
import TaskForm from './TaskForm.jsx';
import { formatDate } from '../lib/date.js';
import { sortTasks } from '../lib/tasks.js';
import { templateUrl } from '../lib/google.js';

const TABS = [['pending', 'To do'], ['completed', 'Done today'], ['deleted', 'Deleted today']];

function TaskItem({ task, today, late, actions }) {
  return (
    <li className={`card task level-${task.complexity} ${task.status}`}>
      {task.status === 'pending' ? (
        <button className="tick" onClick={() => actions.complete(task.id)} aria-label={`Mark "${task.name}" done`}>
          <Icon name="check" size={16} />
        </button>
      ) : null}
      <div className="task-body">
        <p className="task-name">{task.name}</p>
        <p className="meta">
          <span className={late ? 'late' : ''}>
            {formatDate(task.dueDate, today)}{task.dueTime && `, ${task.dueTime}`}
          </span>
          <span className="chip">{task.category}</span>
          <span className="chip">{task.complexity} {task.complexity === 1 ? 'pt' : 'pts'}</span>
          {task.recurringTaskId && <span className="chip">Routine</span>}
          {task.alarm && <span className="chip accent">Alarm</span>}
        </p>
      </div>
      <div className="task-actions">
        {task.status === 'pending' && (
          <>
            {task.dueDate && (
              <a className="icon-btn" href={templateUrl(task)} target="_blank" rel="noreferrer"
                title="Add to Google Calendar" aria-label="Add to Google Calendar">
                <Icon name="calendar" />
              </a>
            )}
            <button className="icon-btn" title="Snooze 10 minutes" aria-label="Snooze 10 minutes"
              onClick={() => actions.snooze(task.id, 10)}><Icon name="snooze" /></button>
            <button className="icon-btn" title="Edit" aria-label="Edit"
              onClick={() => actions.edit(task.id)}><Icon name="edit" /></button>
            <button className="icon-btn danger" title="Delete" aria-label="Delete"
              onClick={() => actions.remove(task.id)}><Icon name="trash" /></button>
          </>
        )}
        {task.status !== 'pending' && (
          <button className="btn ghost" onClick={() => actions.restore(task.id)}>
            <Icon name="undo" size={16} /> {task.status === 'completed' ? 'Undo' : 'Restore'}
          </button>
        )}
        {task.status === 'deleted' && (
          <button className="btn danger" onClick={() => actions.purge(task.id)}>Delete forever</button>
        )}
      </div>
    </li>
  );
}

export default function Today({ tasks, today, stats, streakDays, countdown, editingId, actions }) {
  const [tab, setTab] = useState('pending');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');

  const inTab = tasks.filter((t) => t.status === tab &&
    (tab === 'completed' ? t.completedDate === today : tab === 'deleted' ? t.deletedDate === today : true));
  const visible = sortTasks(inTab.filter((t) =>
    (category === 'All' || t.category === category) &&
    t.name.toLowerCase().includes(query.trim().toLowerCase())));

  const groups = tab !== 'pending'
    ? [['', visible]]
    : [
      ['Overdue', visible.filter((t) => t.dueDate && t.dueDate < today)],
      ['Today', visible.filter((t) => t.dueDate === today)],
      ['Upcoming', visible.filter((t) => t.dueDate > today)],
      ['Someday', visible.filter((t) => !t.dueDate)],
    ].filter(([, list]) => list.length);

  const categories = ['All', ...new Set(tasks.map((t) => t.category))];
  const tone = stats.completionRate >= 80 ? 'high' : stats.completionRate >= 50 ? 'medium' : 'low';

  return (
    <>
      <section className="stats" aria-label="Today's progress">
        <div className="card stat wide">
          <p className="stat-label">Completion</p>
          <p className="stat-value">{stats.completionRate}%</p>
          <div className="bar"><div className={`bar-fill ${tone}`} style={{ width: `${stats.completionRate}%` }} /></div>
        </div>
        <div className="card stat"><p className="stat-label">Tasks done</p>
          <p className="stat-value">{stats.completedTasks}<small>/{stats.totalTasks}</small></p></div>
        <div className="card stat"><p className="stat-label">Points</p>
          <p className="stat-value">{stats.currentPoints}<small>/{stats.totalPoints}</small></p></div>
        <div className="card stat"><p className="stat-label">Streak</p>
          <p className="stat-value">{streakDays}<small> {streakDays === 1 ? 'day' : 'days'}</small></p></div>
        {countdown && <div className="card stat"><p className="stat-label">Left today</p>
          <p className="stat-value">{countdown}</p></div>}
      </section>

      <TaskForm today={today} editing={tasks.find((t) => t.id === editingId)}
        onSave={actions.save} onCancel={() => actions.edit(null)} />

      <div className="toolbar">
        <div className="tabs" role="tablist">
          {TABS.map(([key, label]) => (
            <button key={key} role="tab" aria-selected={tab === key}
              className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
        <input type="search" placeholder="Search tasks" aria-label="Search tasks"
          value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>

      {!visible.length && (
        <p className="empty">
          {query || category !== 'All' ? 'No tasks match your search.'
            : tab === 'pending' ? 'All clear. Add your next task above.' : 'Nothing here yet.'}
        </p>
      )}
      {groups.map(([title, list]) => (
        <section key={title || tab}>
          {title && <h2 className={`group ${title === 'Overdue' ? 'late' : ''}`}>{title} · {list.length}</h2>}
          <ul className="task-list">
            {list.map((t) => (
              <TaskItem key={t.id} task={t} today={today} actions={actions} late={title === 'Overdue'} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
