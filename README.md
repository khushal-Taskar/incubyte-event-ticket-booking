# Eventide - Event Ticket Booking System

Eventide is a full-stack event booking application built for the Incubyte TDD Kata. It keeps the booking rules in a small Express API backed by a persistent SQLite database, with a responsive React client for discovery, reservations, cancellations, and admin event management.

## Run locally

Requirements: Node.js 24+ (the API uses Node's built-in `node:sqlite` module).

```bash
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. The API runs on `http://localhost:4000`.

Demo admin: `admin@eventide.test` / `password`. Change this before any deployment.

## What is implemented

- Registration and login with bcrypt password hashing and two-hour JWTs.
- Upcoming-event browsing with name search and an event card with availability.
- Persistent users, events, and bookings in SQLite with indexes and foreign keys.
- Admin-only event creation, editing, deletion, and seat additions through protected API routes.
- Transactional booking and cancellation operations so seats and booking state stay consistent.
- Booking-time price snapshots, ownership checks, duplicate event-code checks, past-event protection, sold-out protection, and clear validation errors.
- Responsive React interface with a curated visual system, empty states, loading state, and mobile layout.

## Tests and build

```bash
npm test
npm run build
```

The backend validation tests demonstrate the first red-green slice. The test report is kept in `TEST_REPORT.md`.

## API outline

`POST /api/auth/register`, `POST /api/auth/login`, `GET /api/events`, `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/book`, `POST /api/events/:id/add-seats`, `GET /api/bookings/me`, and `POST /api/bookings/:id/cancel`.

Protected routes require `Authorization: Bearer <token>`. Event mutation and seat additions require an admin token.

## My AI Usage

I used OpenAI Codex as an AI pair-programming assistant. I used it to turn the assessment into a checklist, discuss the domain rules, draft a first implementation slice, review edge cases, diagnose a Windows native-module installation issue, and help generate focused tests and documentation. I manually inspected the resulting code, changed the persistence adapter to use Node's built-in SQLite support after verifying the environment, ran the tests and production build, and performed an API smoke test. AI output was treated as a draft; the final design decisions, verification, and cleanup remained my responsibility.

The complete, unedited AI conversation export belongs in `prompts/` as required by the assessment. This repository currently includes a placeholder explaining how to add that export; I will add the exact export before submission rather than inventing or editing a conversation transcript.

## Engineering notes

The API is deliberately independent of the client: the simulator-style business rules are enforced server-side, not just by disabled buttons. The database transaction around a booking/cancellation is the consistency boundary for seats and booking records. The code is intentionally small enough to discuss in a craft interview and is structured so controllers can later be split into route/service modules without changing the public contract.

## Attribution

This is an original implementation for the Incubyte assessment. It does not reuse the unrelated projects in the parent workspace.
