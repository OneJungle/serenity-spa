# EMBER 餘燼 — A Private Sanctuary for Men

Award-ready bilingual marketing site and booking system for a premium men-only massage spa.

**Brand:** EMBER / 餘燼  
**Concept:** A private sanctuary for men — discreet, masculine, warm, intimate.  
**Stack:** React + Vite + TypeScript + Tailwind · Framer Motion + GSAP + Lenis · react-i18next · Node/Express + SQLite (`node:sqlite`)

---

## Quick start

### Requirements

- Node.js **22.5+** (uses built-in `node:sqlite`; tested on Node 24)
- npm 10+

### 1. Install

From the repo root:

```bash
npm install
npm run install:all
```

### 2. Configure environment

Copy the example env into the server folder (already present as `server/.env` for local dev):

```bash
# server/.env  (see .env.example in the repo root)
PORT=3001
ADMIN_PASSWORD=<choose a long random password>
SESSION_SECRET=<at least 16 random characters>
CLIENT_ORIGIN=http://localhost:5173
```

There are **no default credentials**. Admin login stays disabled until `ADMIN_PASSWORD` is set, and
in production a password that was ever published in this repository is refused. Generate values with:

```bash
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
```

If `SESSION_SECRET` is missing or too short a random one is used per boot (admins log in again
after a restart). On Railway set both as service variables.

Optional server variables: `CSP_MODE` (`enforce` default, `report-only`, `off`) to relax the
Content-Security-Policy without a deploy, `CSP_CONNECT_SRC_EXTRA` (space separated origins the
site may call), and `DATA_DIR` (folder for the SQLite file and uploads).

### 3. Run (frontend + backend)

```bash
npm run dev
```

| Service  | URL                         |
| -------- | --------------------------- |
| Website  | http://localhost:5173       |
| API      | http://localhost:3001/api   |
| Admin UI | http://localhost:5173/admin |

Default language is **Traditional Chinese**. Toggle **EN / 繁** in the navbar (persisted in `localStorage`).

### Run separately

```bash
npm run dev:server   # Express on :3001
npm run dev:client   # Vite on :5173 (proxies /api → :3001)
```

### Production build

```bash
npm run build
npm start            # serves API + client/dist
```

---

## Features

### Public site

- Full-screen cinematic hero with letter-by-letter reveal
- Philosophy word-by-word scroll reveal
- Services hover list with floating cursor-follow imagery
- Vertical experience timeline with parallax
- Trust & privacy, FAQ accordion, bilingual footer
- Soft custom cursor, film grain, magnetic booking CTA
- Fully responsive mobile booking flow

### Booking API

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| `GET`  | `/api/availability?date=YYYY-MM-DD` | Hourly slots 12:00–21:00 with 60/90 availability |
| `GET`  | `/api/availability/month?year=&month=` | Past + fully-booked dates for calendar |
| `POST` | `/api/bookings` | Create booking, returns reference `SP-YYYYMMDD-NN` |

**Rules enforced server-side**

- Reject past dates and invalid durations (60 / 90 only)
- Reject double-booking / overlapping ranges
- 90-minute bookings occupy two consecutive hourly slots and cannot start after 20:00
- Cancelling a booking frees those slots

### Admin (`/admin`)

- Session password login
- Today’s bookings + upcoming table
- Confirm / cancel actions (cancel frees availability)
- Bilingual EN / 繁 UI

---

## Project structure

```
├── client/                 # Vite + React frontend
│   └── src/
│       ├── components/     # Sections, booking, admin, cursor…
│       ├── i18n/           # EN + Traditional Chinese copy
│       ├── lib/            # API client + brand constants
│       └── pages/
├── server/                 # Express + SQLite
│   ├── src/
│   │   ├── db.ts
│   │   ├── index.ts
│   │   └── routes/
│   └── data/ember.db       # Created on first run
├── package.json            # Root scripts (concurrently)
└── .env.example
```

---

## Treatments

| Treatment | Duration | Price   |
| --------- | -------- | ------- |
| Signature Massage / 經典按摩 | 60 min | HK$498 |
| Deep Release Massage / 深層舒壓按摩 | 90 min | HK$598 |

Hours: **12:00 – 22:00**

---

## Notes

- Brand: **One J Spa** · Address: 銅鑼灣軒尼詩道 金鵝商業中心8樓全層 / Unit A, 8/F Gold Swan Commercial Building, Hennessy Road, Hong Kong
- Therapists are called **師傅 / masters**
- Upload master photos & manage comments in `/admin` → Masters tab
- Uploaded images stored in `server/data/uploads/`
- Ambient music uses Web Audio (no MP3 required) — click ♪ bottom-left
- Update WhatsApp number in `client/src/lib/brand.ts`
- SQLite via Node.js built-in `node:sqlite` — DB at `server/data/onejspa.db`

