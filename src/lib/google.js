// Google Calendar API (v3) with Google Identity Services. The token is kept in memory only.
import { addDays, pad, parseDate, toDateStr } from './date.js';
import { firstOccurrence, rruleFor } from './ics.js';

const SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

let token = null;
let expires = 0;

export function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error('Could not load Google sign-in')); };
    document.head.appendChild(s);
  });
}

export async function connect(clientId) {
  if (token && Date.now() < expires) return;
  await loadGis();
  await new Promise((resolve, reject) => {
    window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (r) => {
        if (r.error) return reject(new Error(r.error_description || r.error));
        token = r.access_token;
        expires = Date.now() + (r.expires_in - 60) * 1000;
        resolve();
      },
      error_callback: (e) => reject(new Error(e.message || 'Sign-in was cancelled')),
    }).requestAccessToken();
  });
}

async function call(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  if (res.status === 401) token = null;
  return res;
}

// Google event ids may only use a-v and 0-9, so hex-encode our own id.
export const eventId = (id) =>
  'tl' + [...new TextEncoder().encode(id)].map((b) => b.toString(16).padStart(2, '0')).join('');

export function toEvent({ id, name, date, time, lead, rrule }, timeZone) {
  const body = {
    id: eventId(id),
    summary: name,
    status: 'confirmed',
    reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: lead }] },
  };
  if (time) {
    const end = new Date(parseDate(date, time).getTime() + 30 * 60000);
    body.start = { dateTime: `${date}T${time}:00`, timeZone };
    body.end = {
      dateTime: `${toDateStr(end)}T${pad(end.getHours())}:${pad(end.getMinutes())}:00`,
      timeZone,
    };
  } else {
    body.start = { date };
    body.end = { date: addDays(date, 1) };
  }
  if (rrule) body.recurrence = [`RRULE:${rrule}`];
  return body;
}

async function upsert(body) {
  let res = await call(API, { method: 'POST', body: JSON.stringify(body) });
  if (res.status === 409) {
    res = await call(`${API}/${body.id}`, { method: 'PUT', body: JSON.stringify(body) });
  }
  if (!res.ok) throw new Error(`Google Calendar error ${res.status}`);
}

export async function pushTasks(tasks, recurring, { lead, today }) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const routineIds = new Set(recurring.map((r) => r.id));
  const items = [
    ...tasks
      .filter((t) => t.status === 'pending' && t.dueDate && !t.gcalId && !routineIds.has(t.recurringTaskId))
      .map((t) => ({ id: t.id, name: t.name, date: t.dueDate, time: t.dueTime, lead })),
    ...recurring.map((r) => ({
      id: r.id, name: r.name, date: firstOccurrence(r, today), time: r.time, lead, rrule: rruleFor(r),
    })),
  ];
  for (const item of items) await upsert(toEvent(item, timeZone));
  // Remove events for tasks that were since deleted in the app.
  for (const t of tasks.filter((x) => x.status === 'deleted' && !x.gcalId)) {
    const res = await call(`${API}/${eventId(t.id)}`, { method: 'DELETE' });
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      throw new Error(`Google Calendar error ${res.status}`);
    }
  }
  return items.length;
}

export async function pullToday(today) {
  const params = new URLSearchParams({
    timeMin: parseDate(today).toISOString(),
    timeMax: parseDate(addDays(today, 1)).toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
  });
  const res = await call(`${API}?${params}`);
  if (!res.ok) throw new Error(`Google Calendar error ${res.status}`);
  const { items = [] } = await res.json();
  return items
    .filter((e) => !e.id.startsWith('tl') && e.status !== 'cancelled')
    .map((e) => {
      const at = e.start.dateTime ? new Date(e.start.dateTime) : null;
      return {
        gcalId: e.id,
        name: e.summary || '(No title)',
        dueDate: at ? toDateStr(at) : today,
        dueTime: at ? `${pad(at.getHours())}:${pad(at.getMinutes())}` : '',
      };
    });
}

// "Add to Google Calendar" link: needs no API key or sign-in setup.
export function templateUrl(task) {
  const d = (s) => s.replace(/-/g, '');
  let dates;
  if (task.dueTime) {
    const fmt = (x) => `${d(toDateStr(x))}T${pad(x.getHours())}${pad(x.getMinutes())}00`;
    const start = parseDate(task.dueDate, task.dueTime);
    dates = `${fmt(start)}/${fmt(new Date(start.getTime() + 30 * 60000))}`;
  } else {
    dates = `${d(task.dueDate)}/${d(addDays(task.dueDate, 1))}`;
  }
  return 'https://calendar.google.com/calendar/render?' +
    new URLSearchParams({ action: 'TEMPLATE', text: task.name, dates });
}
