import { useState } from 'react';
import { addDays, pad, parseDate } from '../lib/date.js';

const level = (rate) => (rate >= 80 ? 'high' : rate >= 50 ? 'medium' : 'low');

export default function Insights({ dailyStats, focusLog, today }) {
  const start = parseDate(today);
  const [month, setMonth] = useState(new Date(start.getFullYear(), start.getMonth(), 1));
  const [selected, setSelected] = useState(today);
  const year = month.getFullYear();
  const m = month.getMonth();
  const days = new Date(year, m + 1, 0).getDate();
  const move = (n) => setMonth(new Date(year, m + n, 1));
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const s = dailyStats[selected];

  return (
    <>
      <section className="card">
        <h2>Last 7 days</h2>
        <div className="week">
          {week.map((d) => {
            const rate = dailyStats[d]?.completionRate ?? 0;
            return (
              <div key={d} className="week-col">
                <span className="week-value">{rate}%</span>
                <div className="week-track"><div className={`bar-fill ${level(rate)}`} style={{ height: `${rate}%` }} /></div>
                <span>{parseDate(d).toLocaleDateString(undefined, { weekday: 'short' })}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="month-nav">
          <button className="btn ghost" onClick={() => move(-1)} aria-label="Previous month">‹</button>
          <h2>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
          <button className="btn ghost" onClick={() => move(1)} aria-label="Next month">›</button>
        </div>
        <div className="month">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="dow">{d}</span>)}
          {Array.from({ length: month.getDay() }, (_, i) => <span key={`blank${i}`} />)}
          {Array.from({ length: days }, (_, i) => {
            const date = `${year}-${pad(m + 1)}-${pad(i + 1)}`;
            const stats = dailyStats[date];
            return (
              <button key={date} onClick={() => setSelected(date)}
                className={`day ${stats?.totalTasks ? level(stats.completionRate) : ''} ${date === selected ? 'selected' : ''}`}>
                <b>{i + 1}</b>
                {stats?.totalTasks ? <small>{stats.completionRate}%</small> : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="card">
        <h2>{parseDate(selected).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>
        {s ? (
          <p className="meta">
            <span>{s.completedTasks} of {s.totalTasks} tasks done</span>
            <span>{s.currentPoints} of {s.totalPoints} points</span>
            <span>{focusLog[selected] ?? 0} focus minutes</span>
          </p>
        ) : <p className="meta">No activity recorded.</p>}
      </section>
    </>
  );
}
