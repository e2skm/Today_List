// Calendar file export/import (RFC 5545). Works with Google, Apple, Outlook and
// Samsung calendars, which then raise the alerts even when this app is closed.
import { addDays, pad, toDateStr } from './date.js';
import { DAY_NAMES, occursOn } from './tasks.js';

const BYDAY = DAY_NAMES.map((d) => d.slice(0, 2).toUpperCase());

const escapeText = (s) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Lines must be at most 75 bytes; continuation lines start with a space.
function fold(line) {
  const enc = new TextEncoder();
  let out = '';
  let len = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (len + n > 74) { out += '\r\n '; len = 1; }
    out += ch;
    len += n;
  }
  return out;
}

const compactDate = (d) => d.replace(/-/g, '');
const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function event({ uid, name, date, time, rrule, lead }) {
  const lines = ['BEGIN:VEVENT', `UID:${uid}@todaylist`, `DTSTAMP:${stamp(new Date())}`,
    `SUMMARY:${escapeText(name)}`];
  if (time) {
    lines.push(`DTSTART:${compactDate(date)}T${time.replace(':', '')}00`, 'DURATION:PT30M');
  } else {
    lines.push(`DTSTART;VALUE=DATE:${compactDate(date)}`);
  }
  if (rrule) lines.push(`RRULE:${rrule}`);
  if (time) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(name)}`,
      `TRIGGER:-PT${lead}M`, 'END:VALARM');
  }
  lines.push('END:VEVENT');
  return lines;
}

export const rruleFor = (r) =>
  r.frequency === 'daily' ? 'FREQ=DAILY' : `FREQ=WEEKLY;BYDAY=${r.days.map((d) => BYDAY[d]).join(',')}`;

export function firstOccurrence(r, today) {
  for (let i = 0; i < 7; i += 1) {
    const day = addDays(today, i);
    if (occursOn(r, day)) return day;
  }
  return today;
}

export function buildIcs(tasks, recurring, { lead = 10, today = toDateStr() } = {}) {
  const routineIds = new Set(recurring.map((r) => r.id));
  const events = [
    ...tasks
      .filter((t) => t.status === 'pending' && t.dueDate && !routineIds.has(t.recurringTaskId))
      .flatMap((t) => event({ uid: t.id, name: t.name, date: t.dueDate, time: t.dueTime, lead })),
    ...recurring.flatMap((r) => event({
      uid: r.id, name: r.name, date: firstOccurrence(r, today), time: r.time,
      rrule: rruleFor(r), lead,
    })),
  ];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Today List//EN', 'CALSCALE:GREGORIAN',
    ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}

// Imports one-off events. Repeating events are skipped and counted.
export function parseIcs(text) {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const events = [];
  let skipped = 0;
  let cur = null;
  let nested = 0;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { cur = {}; nested = 0; continue; }
    if (!cur) continue;
    if (line.startsWith('BEGIN:')) { nested += 1; continue; }
    if (line === 'END:VEVENT') {
      if (cur.repeats) skipped += 1;
      else if (cur.name && cur.dueDate) events.push(cur);
      cur = null;
      continue;
    }
    if (line.startsWith('END:')) { nested -= 1; continue; }
    if (nested) continue;
    const i = line.indexOf(':');
    const key = line.slice(0, i).split(';')[0];
    const value = line.slice(i + 1);
    if (key === 'SUMMARY') {
      cur.name = value.replace(/\\([\\;,nN])/g, (_, c) => (c === 'n' || c === 'N' ? ' ' : c));
    } else if (key === 'UID') cur.uid = value;
    else if (key === 'RRULE') cur.repeats = true;
    else if (key === 'DTSTART') {
      const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})\d{2}(Z)?)?/);
      if (!m) continue;
      const [, y, mo, d, h, min, utc] = m;
      if (utc) {
        const local = new Date(Date.UTC(+y, mo - 1, +d, +h, +min));
        cur.dueDate = toDateStr(local);
        cur.dueTime = `${pad(local.getHours())}:${pad(local.getMinutes())}`;
      } else {
        cur.dueDate = `${y}-${mo}-${d}`;
        cur.dueTime = h ? `${h}:${min}` : '';
      }
    }
  }
  return { events, skipped };
}
