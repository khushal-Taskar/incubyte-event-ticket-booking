import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import { db, migrate, seedAdmin, transaction } from './db.js';
import { requireAuth, requireAdmin, tokenFor } from './auth.js';
import { eventInput, ticketCount } from './validation.js';

migrate(); seedAdmin();
const app = express(); app.use(cors()); app.use(express.json());
const publicEvent = 'SELECT id, code, name, venue, category, starts_at AS startsAt, ticket_price AS ticketPrice, seats_available AS seatsAvailable FROM events';

app.get('/api/health', (_, res) => res.json({ status: 'ok' }));
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    if (!email || !password || !name || password.length < 8) return res.status(400).json({ error: 'Name, email and a password of at least 8 characters are required' });
    const passwordHash = await bcrypt.hash(password, 12);
    const result = db.prepare('INSERT INTO users(email,password_hash,name) VALUES (?,?,?)').run(email.trim().toLowerCase(), passwordHash, name.trim());
    const user = db.prepare('SELECT id,email,name,role FROM users WHERE id=?').get(result.lastInsertRowid);
    res.status(201).json({ user, token: tokenFor(user) });
  } catch (error) { res.status(error.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 409 : 400).json({ error: error.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 'Email is already registered' : error.message }); }
});
app.post('/api/auth/login', async (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE email=?').get(String(req.body.email || '').trim().toLowerCase());
  if (!user || !(await bcrypt.compare(req.body.password || '', user.password_hash))) return res.status(401).json({ error: 'Email or password is incorrect' });
  res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role }, token: tokenFor(user) });
});

app.get('/api/events', (req, res) => {
  const params = []; const where = ['starts_at > CURRENT_TIMESTAMP'];
  if (req.query.name) { where.push('LOWER(name) LIKE ?'); params.push(`%${req.query.name.toLowerCase()}%`); }
  if (req.query.venue) { where.push('LOWER(venue) LIKE ?'); params.push(`%${req.query.venue.toLowerCase()}%`); }
  if (req.query.category) { where.push('category = ?'); params.push(req.query.category.toLowerCase()); }
  if (req.query.from) { where.push('starts_at >= ?'); params.push(req.query.from); }
  if (req.query.to) { where.push('starts_at <= ?'); params.push(req.query.to); }
  if (req.query.minPrice) { where.push('ticket_price >= ?'); params.push(Number(req.query.minPrice)); }
  if (req.query.maxPrice) { where.push('ticket_price <= ?'); params.push(Number(req.query.maxPrice)); }
  res.json({ events: db.prepare(`${publicEvent} WHERE ${where.join(' AND ')} ORDER BY starts_at`).all(...params) });
});
app.post('/api/events', requireAuth, requireAdmin, (req, res) => { try { const e=eventInput(req.body); const r=db.prepare('INSERT INTO events(code,name,venue,category,starts_at,ticket_price,seats_available) VALUES (?,?,?,?,?,?,?)').run(e.code,e.name,e.venue,e.category,e.startsAt,e.ticketPrice,e.seatsAvailable); res.status(201).json({ event: db.prepare(`${publicEvent} WHERE id=?`).get(r.lastInsertRowid) }); } catch(error) { res.status(error.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 409 : 400).json({ error: error.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 'Event code already exists' : error.message }); } });
app.put('/api/events/:id', requireAuth, requireAdmin, (req,res) => { try { const e=eventInput(req.body); db.prepare('UPDATE events SET code=?,name=?,venue=?,category=?,starts_at=?,ticket_price=?,seats_available=? WHERE id=?').run(e.code,e.name,e.venue,e.category,e.startsAt,e.ticketPrice,e.seatsAvailable,req.params.id); res.json({ event: db.prepare(`${publicEvent} WHERE id=?`).get(req.params.id) }); } catch(error) { res.status(error.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 409 : 400).json({ error: error.code === 'SQLITE_CONSTRAINT_UNIQUE' ? 'Event code already exists' : error.message }); } });
app.delete('/api/events/:id', requireAuth, requireAdmin, (req,res) => { const r=db.prepare('DELETE FROM events WHERE id=?').run(req.params.id); r.changes ? res.status(204).end() : res.status(404).json({error:'Event not found'}); });
app.post('/api/events/:id/add-seats', requireAuth, requireAdmin, (req,res) => { const seats=Number(req.body.seats); if(!Number.isInteger(seats)||seats<1) return res.status(400).json({error:'Seats must be a positive whole number'}); const r=db.prepare('UPDATE events SET seats_available=seats_available+? WHERE id=?').run(seats,req.params.id); r.changes ? res.json({event:db.prepare(`${publicEvent} WHERE id=?`).get(req.params.id)}) : res.status(404).json({error:'Event not found'}); });

const bookingView = `SELECT b.id, b.tickets, b.total_price AS totalPrice, b.status, b.booked_at AS bookedAt, e.id AS eventId, e.code, e.name, e.venue, e.category, e.starts_at AS startsAt FROM bookings b JOIN events e ON e.id=b.event_id`;
app.post('/api/events/:id/book', requireAuth, (req,res) => {
  try { const tickets=ticketCount(req.body.tickets); const book=transaction(()=>{ const e=db.prepare('SELECT * FROM events WHERE id=?').get(req.params.id); if(!e) throw Object.assign(new Error('Event not found'),{status:404}); if(new Date(e.starts_at)<=new Date()) throw Object.assign(new Error('Past events cannot be booked'),{status:400}); if(e.seats_available<tickets) throw Object.assign(new Error('Not enough seats available'),{status:409}); db.prepare('UPDATE events SET seats_available=seats_available-? WHERE id=? AND seats_available>=?').run(tickets,e.id,tickets); const r=db.prepare('INSERT INTO bookings(user_id,event_id,tickets,total_price) VALUES (?,?,?,?)').run(req.user.id,e.id,tickets,e.ticket_price*tickets); return db.prepare(`${bookingView} WHERE b.id=?`).get(r.lastInsertRowid); }); res.status(201).json({booking:book}); } catch(error) { res.status(error.status || 400).json({error:error.message}); }
});
app.get('/api/bookings/me', requireAuth, (req,res)=>res.json({bookings:db.prepare(`${bookingView} WHERE b.user_id=? ORDER BY b.booked_at DESC`).all(req.user.id)}));
app.post('/api/bookings/:id/cancel', requireAuth, (req,res)=>{ try { const cancel=transaction(()=>{ const b=db.prepare('SELECT b.*,e.starts_at FROM bookings b JOIN events e ON e.id=b.event_id WHERE b.id=? AND b.user_id=?').get(req.params.id,req.user.id); if(!b) throw Object.assign(new Error('Booking not found'),{status:404}); if(b.status==='cancelled') throw Object.assign(new Error('Booking is already cancelled'),{status:409}); if(new Date(b.starts_at)<=new Date()) throw Object.assign(new Error('Bookings can only be cancelled before the event starts'),{status:409}); db.prepare("UPDATE bookings SET status='cancelled' WHERE id=?").run(b.id); db.prepare('UPDATE events SET seats_available=seats_available+? WHERE id=?').run(b.tickets,b.event_id); return db.prepare(`${bookingView} WHERE b.id=?`).get(b.id); }); res.json({booking:cancel}); } catch(error) { res.status(error.status || 400).json({error:error.message}); } });

const port=Number(process.env.PORT||4000); app.listen(port,()=>console.log(`Eventide API listening on ${port}`));
export { app };
