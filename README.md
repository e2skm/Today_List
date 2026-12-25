# Today List 2.0

A React app for planning your day: tasks, routines, reminders and alarms, calendar
connections, a focus timer and progress insights.

**Live app: https://e2skm.github.io/Today_List/**

## Run it

Needs Node.js 20.19+ or 22.12+.

    npm install
    npm run dev       # development, http://localhost:5173
    npm test          # unit tests
    npm run build     # production build in dist/

Opening `index.html` by double-clicking does **not** work. Use the commands above,
or put the `dist/` folder on a web host.

## Deploying

Every push to `main` runs the tests, builds the app and publishes `dist/` to GitHub Pages
(see `.github/workflows/deploy.yml`). In the repository, Settings > Pages > Source must be
**GitHub Actions**.

Tasks saved by the old version carry over automatically, because the web address is the same.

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
5. Under Authorised JavaScript origins add `http://localhost:5173` and `https://e2skm.github.io`.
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
