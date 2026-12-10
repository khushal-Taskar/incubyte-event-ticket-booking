import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const databasePath = process.env.DATABASE_PATH || './backend/data/events.db';
const absolutePath = path.resolve(databasePath);
fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
export const db = new DatabaseSync(absolutePath);
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

export function migrate() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL, venue TEXT NOT NULL, category TEXT NOT NULL,
      starts_at TEXT NOT NULL, ticket_price REAL NOT NULL CHECK(ticket_price >= 0),
      seats_available INTEGER NOT NULL CHECK(seats_available >= 0),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL,
      event_id INTEGER NOT NULL, tickets INTEGER NOT NULL CHECK(tickets >= 1),
      total_price REAL NOT NULL, status TEXT NOT NULL DEFAULT 'confirmed'
        CHECK(status IN ('confirmed','cancelled')),
      booked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(event_id) REFERENCES events(id)
    );
    CREATE INDEX IF NOT EXISTS idx_events_starts_at ON events(starts_at);
    CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id);
  `);
}

export function seedAdmin() {
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@eventide.test');
  if (!exists) db.prepare('INSERT INTO users(email,password_hash,name,role) VALUES (?,?,?,?)')
    .run('admin@eventide.test', '$2a$10$Bnn6aPkrq.YkFpE4LK18Nu3Hq3a.4xoa9RG5MRWFULewITXKtY4.2', 'Eventide Admin', 'admin');
  else db.prepare("UPDATE users SET password_hash=?, role='admin' WHERE email=?")
    .run('$2a$10$Bnn6aPkrq.YkFpE4LK18Nu3Hq3a.4xoa9RG5MRWFULewITXKtY4.2', 'admin@eventide.test');
  const eventCount = db.prepare('SELECT COUNT(*) AS count FROM events').get().count;
  if (eventCount === 0) {
    const add = db.prepare('INSERT INTO events(code,name,venue,category,starts_at,ticket_price,seats_available) VALUES (?,?,?,?,?,?,?)');
    add.run('JAZZ-27', 'Midnight Jazz Sessions', 'The Blue Room, Pune', 'concert', '2027-02-12T19:30:00+05:30', 850, 120);
    add.run('CRAFT-27', 'Craft & Code Summit', 'The Mills, Ahmedabad', 'conference', '2027-03-06T09:00:00+05:30', 1400, 80);
    add.run('STAGE-27', 'The Last Monsoon', 'Rangmanch Theatre, Mumbai', 'theatre', '2027-01-24T18:00:00+05:30', 650, 45);
  }
}

export function transaction(work) {
  db.exec('BEGIN');
  try { const value = work(); db.exec('COMMIT'); return value; }
  catch (error) { db.exec('ROLLBACK'); throw error; }
}
