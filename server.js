require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const connectDB = require('./src/config/db');
const sanitize = require('./src/utils/sanitize');
const { notFound, errorHandler } = require('./src/middleware/errorHandler');
const { CATEGORIES, LOCATIONS, STATUSES } = require('./src/config/constants');
const Item = require('./src/models/Item');
const asyncHandler = require('./src/utils/asyncHandler');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and set it.');
  process.exit(1);
}

const app = express();
app.set('trust proxy', 1); // needed behind Render/Railway proxies (for rate limiting)

// ---------- Security & parsing middleware ----------
app.use(helmet({
  contentSecurityPolicy: { useDefaults: true, directives: { 'upgrade-insecure-requests': null } }
}));
app.use(cors());
app.use(express.json({ limit: '3mb' })); // 3 MB: room for a compressed base64 photo
app.use(sanitize);

const limiterMsg = { success: false, message: 'Too many requests. Please try again later.' };
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 1000, standardHeaders: true, legacyHeaders: false, message: limiterMsg }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false, message: limiterMsg }));

// ---------- API routes ----------
app.get('/api/health', (req, res) => res.json({ success: true, status: 'ok', time: new Date().toISOString() }));

app.get('/api/meta', asyncHandler(async (req, res) => {
  const [open, resolved] = await Promise.all([
    Item.countDocuments({ status: 'open' }), Item.countDocuments({ status: 'resolved' })
  ]);
  res.json({ success: true, categories: CATEGORIES, locations: LOCATIONS, statuses: STATUSES, counts: { open, resolved } });
}));

app.use('/api/auth', require('./src/routes/auth'));
app.use('/api/items', require('./src/routes/items'));
app.use('/api/claims', require('./src/routes/claims'));
app.use('/api/admin', require('./src/routes/admin'));
app.use('/api', notFound); // unknown /api/* routes -> JSON 404

// ---------- Frontend (static files) ----------
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', 'index.html')));

app.use(errorHandler);

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => app.listen(PORT, () => console.log(`Campus Lost & Found running at http://localhost:${PORT}`)))
  .catch((err) => { console.error('Startup failed:', err.message); process.exit(1); });
