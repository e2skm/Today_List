# Today List 2.0

A React app for planning your day: tasks, routines, reminders and alarms, calendar
connections, a focus timer and progress insights.

## Run it

Needs Node.js 20.19+ or 22.12+.

    npm install
    npm run dev       # development, http://localhost:5173
    npm test          # unit tests
    npm run build     # production build in dist/

Opening `index.html` by double-clicking does **not** work. Use the commands above,
or put the `dist/` folder on a web host.

## Put it online

`dist/` is a finished static site. Drag it onto https://app.netlify.com/drop, or deploy
this project on Vercel, Cloudflare Pages or GitHub Pages. HTTPS is needed for
notifications, offline use and "Install app" / "Add to Home Screen".

## Move your tasks from the old app

The new app reads the old data automatically if it runs at the same web address.
Otherwise, open the OLD app, press F12, choose Console and run:

    const k = ['todoList','recurringTasks','dailyStats'];
    const d = Object.fromEntries(k.map(n => [n, JSON.parse(localStorage.getItem(n)) ?? undefined]));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(d)]));
    a.download = 'old-today-list.json';
    a.click();

Then in the new app: Settings > Restore backup.

## Alerts: what works when

| Method | App open or in background | App closed |
| --- | --- | --- |
| In-app reminders and alarms | Yes (a phone may pause background apps) | No |
| Calendar export (.ics) or Google sync | Yes | Yes, raised by your calendar |

A web app cannot create alarms in a phone's Clock app. "Ring as alarm" rings inside
Today List. Sound plays only after you have tapped or typed in the page once.

The .ics export is a one-off copy. Importing it again after changes may duplicate or
keep old events, depending on the calendar.

## Set up Google Calendar sync (optional)

1. In https://console.cloud.google.com create a project.
2. APIs & Services > Library: enable **Google Calendar API**.
3. Set up the OAuth consent screen (External) and add yourself as a test user.
4. Credentials > Create credentials > OAuth client ID > **Web application**.
5. Under Authorised JavaScript origins add `http://localhost:5173` and your live address.
6. Paste the Client ID into Settings, or put it in `.env.local` (see `.env.example`).

Before the public can use it, Google must verify your app (needs a privacy policy and domain).

Sync behaviour:
- "Send tasks" adds pending dated tasks and routines, and updates them when sent again.
- Tasks in "deleted" state are removed from Google on the next send. Tasks deleted
  forever, and deleted routines, must be removed in Google Calendar by hand.
- "Import today's events" copies events once; later changes in Google are not copied.

## Layout

    src/lib/          dates, tasks, reminders, calendar files, Google API, storage
    src/components/   one file per screen
    src/App.jsx       state and timers
    public/           app manifest, service worker, icons
