import jwt from 'jsonwebtoken';

const secret = process.env.JWT_SECRET || 'development-only-secret-change-me';
export const tokenFor = (user) => jwt.sign({ id: user.id, email: user.email, role: user.role, name: user.name }, secret, { expiresIn: '2h' });
export function requireAuth(req, res, next) {
  const value = req.headers.authorization || '';
  if (!value.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
  try { req.user = jwt.verify(value.slice(7), secret); next(); }
  catch { return res.status(401).json({ error: 'Invalid or expired token' }); }
}
export const requireAdmin = (req, res, next) => req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'Admin access required' });
