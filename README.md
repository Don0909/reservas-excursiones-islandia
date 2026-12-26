# Iceland Excursions

![CI](https://github.com/Don0909/reservas-excursiones-islandia/actions/workflows/ci.yml/badge.svg)

A small full-stack booking system for day tours in Iceland, in three parts: a website where travellers browse tours, check availability and book a spot; an operator dashboard that shows how full the next two weeks are and which boat trips the sea may cancel; and a phone app the guide uses to check guests in on the pier, even without signal. It is a portfolio project (repository `reservas-excursiones-islandia`), built to practise a modern TypeScript stack and to handle the failure cases that real booking systems have to deal with. **Case study:** [docs/case-study.md](docs/case-study.md): the problem, the decisions, what went wrong and what I would measure.

**Live demo:** https://don0909.github.io/reservas-excursiones-islandia/ (runs entirely in the browser with a simulated API, so bookings are not saved on a server) · **Guide app:** https://don0909.github.io/reservas-excursiones-islandia/guide/ (open it on a phone) · **Video walkthrough (2:36, captions):** https://youtu.be/1pUqW59jmKI

**Related project:** [Logn](https://github.com/Don0909/vessel-data-dashboard) ([live demo](https://don0909.github.io/vessel-data-dashboard/)), a fleet console that turns a month of simulated vessel data (speed, impacts and fuel) into alerts for the manager on shore and the skipper on board. This app's [operator dashboard](#operator-dashboard) looks at the same bay from the bookings side: which departures the sea may cancel and whom to contact.

> **Demo project.** All activities and data are fictional and not affiliated with any real company. Please do not enter real personal data: names and emails are stored in a local SQLite file.

![An 18-second tour: the tours on the home page, a whale watching trip booked and confirmed, the operator dashboard with its indicators, sea alerts, occupancy heatmap and wave chart, and the guide app checking guests in without signal](docs/demo.gif)

| Tours                                                                                    | Booking                                                                                          | Confirmation                                                                            |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| ![Home page: the tours as cards, with search, category and price filters](docs/home.jpg) | ![A tour page with the booking form: date, spots left, guests, name and email](docs/booking.jpg) | ![The booking confirmed, with its reference code and total](docs/booking-confirmed.jpg) |

## Features

- Browse activities, filter by category, maximum price and text search. Filters live in the URL, so they survive a reload and can be shared.
- Activity detail pages, with a proper 404 for unknown activities.
- Booking form with validation in the browser and again on the server, plus live availability for the chosen date.
- **No overbooking:** checking the remaining capacity and saving the booking happen in a single database transaction.
- **Safe retries:** every booking attempt carries an `Idempotency-Key`, so retrying after a network failure never creates a duplicate booking.
- "My bookings": look up a booking with its reference code and email. A wrong code and a wrong email get the identical answer, so nobody can find out which codes exist.
- **Guide app** (`mobile/`, Expo): today's departures and a check-in list per tour, which keeps working without signal. See [Guide app](#guide-app) below.
- **Operator dashboard** (`/operator`): occupancy for the next 14 days, booked revenue and which boat trips are at risk from the sea, with a list of the bookings to contact. See [Operator dashboard](#operator-dashboard) below.

## Tech stack

| Area     | Tools                                                                          |
| -------- | ------------------------------------------------------------------------------ |
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query            |
| Phone    | Expo, React Native, Expo Router, AsyncStorage for check-ins waiting to sync    |
| Backend  | Node.js, Express, TypeScript, Zod, SQLite (`node:sqlite`)                      |
| Testing  | Vitest, Testing Library, axe, Supertest, Jest and React Native Testing Library |
| Tooling  | ESLint, Prettier, GitHub Actions (format check, lint, tests and build on push) |

## Architecture

```mermaid
flowchart LR
  Browser["React + TypeScript (Vite)"] -- "/api (proxied in development)" --> API["Express + TypeScript"]
  Phone["Guide app (Expo)"] -- "/api/guide, check-in" --> API
  API --> DB[("SQLite")]
```

The website and the guide app only talk to the API, never to the database. The API validates every input, queries SQLite and answers with JSON. All errors share one format: `{ "error": { "code", "message", "details" } }`.

## Getting started

Requirements: Node.js 26 (the version is pinned in `.nvmrc`; with nvm, run `nvm install`) and npm.

```bash
git clone https://github.com/Don0909/reservas-excursiones-islandia.git
cd reservas-excursiones-islandia
```

Start the API (terminal 1):

```bash
cd api
npm ci
npm run seed   # creates data/reservas.sqlite with demo activities
npm run dev    # http://localhost:3000
```

Start the web app (terminal 2):

```bash
cd web
npm ci
npm run dev    # http://localhost:5173
```

Open http://localhost:5173. In development Vite proxies `/api` to the API, so there is no CORS setup to worry about. No `.env` file is needed: the API reads two optional environment variables, `PORT` (default `3000`) and `DB_PATH` (default `data/reservas.sqlite`).

The guide app (terminal 3, optional):

```bash
cd mobile
npm ci
npm start      # scan the QR code with Expo Go, or press w for the web version
```

Without `EXPO_PUBLIC_API_URL` it runs on the in-browser demo backend; with `EXPO_PUBLIC_API_URL=http://<your computer's IP>:3000` it uses the API above.

Useful commands, in `api`, `web` and `mobile`:

```bash
npm run test          # run the tests
npm run lint          # ESLint
npm run format:check  # Prettier, without changing files
npm run build         # type-check and build (mobile: npm run typecheck and npm run build:web)
```

## API

| Method | Path                                       | Description                                                   |
| ------ | ------------------------------------------ | ------------------------------------------------------------- |
| GET    | `/api/health`                              | Health check                                                  |
| GET    | `/api/activities`                          | List activities. Optional `category`, `maxPrice` and `search` |
| GET    | `/api/activities/:slug`                    | Activity detail                                               |
| GET    | `/api/activities/:slug/availability?date=` | Spots left on a date (`YYYY-MM-DD`)                           |
| POST   | `/api/bookings`                            | Create a booking. Optional `Idempotency-Key` header           |
| POST   | `/api/bookings/lookup`                     | Find a booking by `referenceCode` and `customerEmail`         |
| GET    | `/api/operator/overview?from=&days=`       | Totals per tour and day, plus sea conditions (1–31 days)      |
| GET    | `/api/guide/departures?date=`              | Tours with bookings that day, guests on board and the sea     |
| GET    | `/api/guide/departures/:slug?date=`        | The bookings of one departure, by name, to check in           |
| PUT    | `/api/bookings/:code/check-in`             | Mark a booking on board (`checkedIn`, optional `at`), or undo |

## Design decisions

- **`node:sqlite` instead of a native driver.** It ships with Node, so there is nothing to compile. I chose it after finding that a popular native driver needed a specific version to work with Node 26.
- **Transactions with `BEGIN IMMEDIATE`.** The capacity check and the insert cannot interleave, even with two connections to the same database file. A test with two connections proves it.
- **Idempotency keys.** If the same key arrives again with the same data, the API returns the original booking (`200`) instead of creating another one. The same key with different data is rejected (`422`).
- **Migrations.** The schema version is stored in the database (`PRAGMA user_version`) and each change runs once, inside a transaction.
- **Validation on the server with Zod,** whatever the browser does. Unknown fields, impossible dates, past dates and out-of-range values are rejected with a `400`.
- **Prices are integers in ISK** (the króna has no decimals), and dates are plain `YYYY-MM-DD` values computed in UTC on both sides, so a booking cannot shift day because of time zones.
- **Privacy on the lookup page.** Code and email travel in the request body, never in the URL. They are not stored in the browser, and the query cache does not keep them.
- **Network failures.** Requests are always attempted, even if the browser believes it is offline, because otherwise TanStack Query pauses them silently and the user waits forever.
- **Hostile input.** SQL is parametrised, React escapes the output, and there are tests for SQL injection and for names that contain HTML.

## Operator dashboard

![Operator dashboard: indicators and sea alerts](docs/operator-dashboard.png)

A page for the tour operator rather than for travellers. It answers three questions for the next 14 days: how full each tour is, how much has been booked, and which boat trips the sea may cancel.

- **Indicators:** guests in the next 7 days, average occupancy, booked revenue and bookings at risk from the sea.
- **Alerts:** each booked boat departure on a caution or no-go day, with how many guests and bookings need a call.
- **Occupancy heatmap:** tours by day, in five steps of one blue. A "Show as table" button switches to plain "guests / seats" numbers.
- **Sea conditions:** daily wave height with a dashed line for each boat's limit, and a go / caution / no-go row per boat.

![Sea conditions chart with the wave limits of each boat tour](docs/operator-sea-conditions.png)

Decisions behind it:

- **Simulated sea data.** Wave height comes from a deterministic model (season, two sine waves and seeded noise), not from a weather service. The same date always gives the same sea, so tests can check exact values and the demo works offline. A real forecast API could replace the model later behind the same function.
- **Status rule.** Each boat tour has a maximum wave height in the database (whale watching 3.0 m, RIB 2.0 m). Above the limit is no-go; above 80% of it is caution.
- **Aggregates only.** The endpoint returns totals per tour and day, never names or emails, and the demo bookings are generated with fictional details.
- **No chart library.** The chart is a small hand-written SVG. It has a text description for screen readers, and the same numbers are in the table under it.
- **Colours.** The palette comes from combinations in Sanzo Wada's _A Dictionary of Color Combinations_ that share a colour with the site's theme. Each colour was checked for contrast in light and dark mode and with colour-blindness simulations. Statuses never rely on colour alone: they always carry a symbol and a word (● Go, ▲ Caution, ✕ No-go).

## Guide app

| Today                                                                                                | A departure, without signal                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ![Today: every tour with bookings, guests on board and the sea for boat tours](docs/guide-today.jpg) | ![A departure offline: 6 of 39 on board, two check-ins marked "not synced yet" and a banner saying they will sync when the signal is back](docs/guide-offline.jpg) |

`mobile/` is a phone app for the guide on the pier or at the bus, built with Expo and React Native. It reads the same API: today's tours, then a list of bookings per tour to check in, with a big "on board" counter and a search by name or code.

- **Made for signal that comes and goes.** A check-in is saved on the phone and shown at once, then sent; while anything is waiting the app retries every 15 seconds and says how many check-ins will sync. Every guest list of the day is loaded while there is signal, so each still opens without it.
- **Safe to send twice.** `PUT /api/bookings/:code/check-in` sets a state instead of adding one, so a retry after a dropped connection changes nothing. Each check-in carries the time the guide tapped; if two arrive, the server keeps the earlier one, because an offline phone can sync an old check-in after a newer one.
- **Only the last tap counts.** Check in, undo and check in again offline, and one change is sent, in the order the guide made them. A change the server refuses (a cancelled booking) is shown to the guide instead of retried forever.
- **Names, never emails.** The guide needs a name to recognise someone; emails stay out of the guide's endpoints.
- **Try it from a link.** Without `EXPO_PUBLIC_API_URL` the app runs on the same in-browser demo backend as the web demo, with fictional bookings for today. The demo has no real dead zone, so a "simulate no signal" switch makes one.
- Light theme only, for daylight; large buttons for gloves; the sea status with a symbol and a word, as on the dashboard.

## Tests and CI

All three packages have unit, API and component tests, and axe checks the website's pages for accessibility in light and dark mode. GitHub Actions runs the format check, lint, tests and build for the API, the web app and the guide app on every push and pull request, on a clean machine with the Node version from `.nvmrc`.

**Only what changed is checked.** A first job looks at the changed files and starts only the checks they need: a README edit starts none, and an API change does not wait for the guide app, the slowest job at 78 s on average. The guide app also runs when `web/src` changes, because it imports types, dates and the demo backend from there; any change to the workflow or to `.nvmrc` runs everything. Before the change, the three jobs took 118 s together per run. Replaying the filters with [Pitstop](https://github.com/Don0909/pitstop) over the 18 push runs before the change, each with its real job times, runner time drops by 36% and waiting time by 17%, and 4 of the 18 runs would have needed no check at all. Skipped jobs count as passed, so the pull-request checks still work. The filter action is pinned to a commit, not a tag.

## Known limitations and next steps

- No login, payments or confirmation emails.
- The public demo uses a simulated API in the browser; the real Express API is not deployed yet.
- No rate limiting or extra security headers yet. They should come before exposing the API to the internet.
- Activity photos are placeholders (emoji) for now.
- No end-to-end tests with a real browser yet.
- Cancelling a booking is not implemented.
- The date helpers are duplicated between `api` and `web`, and so are the sea model and the demo bookings generator (tests on both sides share the same reference values to catch drift).
- The operator dashboard and the guide's endpoints have no login. In a real system they would sit behind authentication, and the guide would only see their own tours.
- The guide app has been tested in the browser and with Jest, not yet on a real phone through Expo Go. Waiting check-ins are kept on the phone, but the guest lists are kept in memory only, so they need signal again after the app is closed.

## Project structure

```
api/                 Express API
  src/db/            schema, migrations, transactions, seed
  src/repositories/  database queries
  src/validation/    Zod schemas
  src/http/          error responses
web/                 React app
  src/api/           API client and TanStack Query hooks
  src/components/    UI components (operator/ holds the dashboard)
  src/pages/         routes
  src/lib/           pure helpers, validation and their tests
mobile/              guide app (Expo, React Native)
docs/                screenshots
.github/workflows/   CI
```

## AI-assisted development

I built this project with the help of an AI assistant (Claude): it proposed code and I reviewed it, ran it and kept the parts that passed the tests, linting and CI. Several design choices came from problems found while testing, for example the offline behaviour of TanStack Query and the Node 26 compatibility issues.
