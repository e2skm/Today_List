import { describe, expect, it } from 'vitest';
import { toDateStr, addDays } from '../src/lib/date.js';
import { generateRecurring, normaliseRecurring, normaliseTask, statsFor, streak } from '../src/lib/tasks.js';
import { buildIcs, parseIcs } from '../src/lib/ics.js';
import { dueReminders, reminderKey } from '../src/lib/reminders.js';
import { eventId, toEvent } from '../src/lib/google.js';
import { parseBackup } from '../src/lib/storage.js';

const task = (o) => normaliseTask({ id: 'id-1', name: 'A', dueDate: '2026-12-24', status: 'pending', ...o });

describe('dates', () => {
  it('uses the local date just after midnight', () => {
    expect(toDateStr(new Date(2026, 11, 24, 0, 30))).toBe('2026-12-24');
  });
  it('crosses year boundaries', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'));
});

describe('recurring', () => {
  const r = [normaliseRecurring({ id: 1, name: 'Gym', frequency: 'daily' })];
  it('generates once per day, even after the copy is removed', () => {
    const first = generateRecurring([], r, '2026-12-24');
    expect(first.tasks).toHaveLength(1);
    expect(generateRecurring([], first.recurring, '2026-12-24').tasks).toHaveLength(0);
    expect(generateRecurring([], first.recurring, '2026-12-25').tasks).toHaveLength(1);
  });
});

describe('stats', () => {
  it('ignores deleted tasks and credits the completion day', () => {
    const s = statsFor([
      task({ id: 'a', status: 'completed', completedDate: '2026-12-24', dueDate: '2026-12-20', complexity: 3 }),
      task({ id: 'b', status: 'deleted' }),
      task({ id: 'c' }),
    ], '2026-12-24');
    expect(s).toMatchObject({ totalTasks: 2, completedTasks: 1, currentPoints: 3, completionRate: 50 });
  });
  it('counts a streak without breaking on an unfinished today', () => {
    const d = { completedTasks: 1 };
    expect(streak({ '2026-12-23': d, '2026-12-22': d }, '2026-12-24')).toBe(2);
  });
});

describe('calendar', () => {
  it('round-trips names with punctuation and long text', () => {
    const name = 'Call Sam, then; review \\ notes ' + 'é'.repeat(60);
    const ics = buildIcs([task({ name, dueTime: '09:30' })], [], { today: '2026-12-24' });
    for (const line of ics.split('\r\n')) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(ics).toContain('TRIGGER:-PT10M');
    expect(parseIcs(ics).events[0]).toMatchObject({ name, dueDate: '2026-12-24', dueTime: '09:30' });
  });
  it('exports routines as repeating events', () => {
    const ics = buildIcs([], [normaliseRecurring({ name: 'G', frequency: 'specific', days: [1, 3] })], { today: '2026-12-24' });
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,WE');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261228');
  });
  it('builds valid Google events', () => {
    expect(eventId('id-1-abc')).toMatch(/^[a-v0-9]+$/);
    const e = toEvent({ id: 'x', name: 'N', date: '2026-12-31', time: '23:45', lead: 5 }, 'Africa/Johannesburg');
    expect(e.end.dateTime).toBe('2027-01-01T00:15:00');
  });
});

describe('reminders', () => {
  const t = task({ dueTime: '10:00' });
  const at = (h, m) => new Date(2026, 11, 24, h, m).getTime();
  it('fires inside the window only, once', () => {
    expect(dueReminders([t], 10, {}, at(9, 49))).toHaveLength(0);
    expect(dueReminders([t], 10, {}, at(9, 50))).toHaveLength(1);
    expect(dueReminders([t], 10, { [reminderKey(t, 10)]: 1 }, at(9, 55))).toHaveLength(0);
    expect(dueReminders([t], 10, {}, at(11, 1))).toHaveLength(0);
  });
});

describe('backup', () => {
  it('reads data exported from the old app', () => {
    const out = parseBackup(JSON.stringify({ todoList: [{ id: 5, name: 'Old', complexity: 3, status: 'pending' }], recurringTasks: [] }));
    expect(out.tasks[0]).toMatchObject({ id: 'id-5', name: 'Old', category: 'General' });
  });
  it('rejects other files', () => expect(() => parseBackup('{}')).toThrow());
});
