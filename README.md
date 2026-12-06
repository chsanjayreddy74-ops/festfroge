# 🔥 FestForge – College Fest Management Portal

React + Tailwind CSS (v4) front end, Node.js + Express REST API, SQLite database, JWT auth with role-based access
(**Organiser/Admin** and **Student**). Pre-seeded with a sample fest (TechnoVaganza 2026).

> `original-upload/` contains the files from your uploaded zip, untouched. That earlier attempt was incomplete
> (`server.js` actually held front-end code; `package.json` and `script.js` were empty), so this project is a clean rebuild
> of the spec, reusing only the FestForge / TechnoVaganza 2026 branding.

## Run it (Node 18.17+; Node 22.5+ needs no native build)

```bash
npm run install:all          # installs server + client dependencies
cp server/.env.example server/.env   # optional; sensible dev defaults exist

# Terminal 1 – API on :4000 (creates + seeds server/data/festforge.db on first start)
npm run dev:server
# Terminal 2 – React on :5173 (proxies /api to :4000)
npm run dev:client
```
Open http://localhost:5173.

**Single-server / production:** `npm run build` then `NODE_ENV=production JWT_SECRET=<long-random> npm start` –
Express serves the built React app and the API on :4000. (Set `ORGANISER_CODE` only if you want self-service organiser sign-up.)

**Desktop & Mobile App (Electron + PWA):**
- **Windows Desktop App:** `npm run app` (builds the client and opens FestForge in a standalone Electron window with an embedded Express + SQLite backend), or `npm run app:fast` if already built.
- **Mobile & Desktop PWA:** Open the served app (`http://localhost:4000` or your deployed HTTPS URL) in Chrome, Edge, or Safari and click **Install App** (or *Add to Home Screen* on mobile).

SQLite driver: `better-sqlite3` if it installs, otherwise Node's built-in `node:sqlite` automatically.
Reset demo data: `npm run seed:reset`.

## Demo logins (seed data)
| Role | Login | Password |
|---|---|---|
| Organiser | `admin@festforge.edu` (or roll `ORG001`) | `Admin@123` |
| Student | `student@festforge.edu` (or roll `24CS1001`) | `Student@123` |

Organiser sign-up on the Register page needs the access code `FESTFORGE-ORG` (dev default, set via `ORGANISER_CODE`).
The demo student is deliberately registered for two **overlapping** events (RoboWars + Paper Presentation) to show conflict
indicators, and won the CodeStorm hackathon. Seed dates are relative to the day you seed (Day 1 finished, Days 2–3 upcoming).

## Features → where to find them
1. **Auth & roles** – register/login with college e-mail, roll number, bcrypt-hashed password; JWT; separate dashboards and route guards (`/my` student, `/organiser*` organiser).
2. **Event management** (Organiser → Manage Events) – create/edit/delete with category, venue, date/time, duration, solo/team size, free/paid fee, capacity. Status badges are computed automatically: **Open · Filling Fast (≥70% full) · Closed (full or started) · Completed**.
3. **Student registration** (Events) – filter by category/day/search; one-click solo registration; team registration with teammate names + roll numbers; duplicate, capacity and team-size validation; **My Registrations** with unique Registration ID and a printable **digital entry pass** (Code 39 barcode). Paid events use a demo payment confirmation (no gateway).
4. **Schedule** – day tabs → time slots → venues; ⚠️ conflict indicators for a student's overlapping registered events (also warned at registration time).
5. **Results** – Organiser → Publish Results (1st/2nd/3rd, completed events only). Public **Leaderboard & Winners**: podiums, department points (10/6/3), live "latest announcement" banner; the page polls every 10 s and toasts new winners.
6. **Analytics & export** – KPI cards (events, registrations, revenue, top department), category chart, per-event participant list and **CSV export** (one row per participant, spreadsheet-formula safe).

## REST API (JSON; `Authorization: Bearer <token>`)
| Method & path | Access | Notes |
|---|---|---|
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | public / user | 201, 400, 401, 409 |
| `GET /api/events?category=&day=YYYY-MM-DD&q=` , `GET /api/events/:id` | public | |
| `POST/PUT/DELETE /api/events[/:id]` | organiser | 400 validation, 404, 409 conflicts with existing registrations |
| `POST /api/events/:id/register` | student | body `{teamName?, teammates:[{name,rollNo}]}`; 409 duplicate/full/closed |
| `GET /api/registrations/mine`, `DELETE /api/registrations/:id` | student | |
| `GET /api/schedule` | public (conflicts when student) | |
| `GET /api/events/:id/registrations`, `GET /api/events/:id/export.csv` | organiser | |
| `PUT/DELETE /api/events/:id/winners` | organiser | completed events only |
| `GET /api/results`, `GET /api/events/:id/winners` | public | |
| `GET /api/analytics` | organiser | |

Schema (`server/src/db.js`): `users`, `events`, `registrations`, `winners`, plus `team_members` for teammates; foreign keys with cascades.

## Tests
`npm test` – 17 end-to-end API tests (auth, RBAC, validation, capacity/duplicates, conflicts, results, analytics, CSV) + client helper tests.
