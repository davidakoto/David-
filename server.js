const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// --- SendGrid notification middleware setup ---
const sgMail = require('@sendgrid/mail');
const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || '';
const SENDGRID_FROM = process.env.SENDGRID_FROM || 'no-reply@example.com';
const SENDGRID_TO = process.env.SENDGRID_TO || '';
const NOTIFY_INTERVAL_MS = (parseInt(process.env.NOTIFY_INTERVAL_MIN || '10', 10) || 10) * 60 * 1000;

if (SENDGRID_API_KEY) {
  sgMail.setApiKey(SENDGRID_API_KEY);
}

const lastNotified = new Map(); // key: ip|path -> timestamp

// Middleware: notify on page visits (GET + text/html) and rate-limit per IP+path
app.use((req, res, next) => {
  try {
    if (req.method !== 'GET') return next();
    const accept = req.headers.accept || '';
    if (!accept.includes('text/html')) return next();

    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
    const path = req.originalUrl || req.url;
    const key = `${ip}|${path}`;
    const now = Date.now();
    const last = lastNotified.get(key) || 0;
    if (now - last < NOTIFY_INTERVAL_MS) return next();
    lastNotified.set(key, now);

    // build message
    const userAgent = req.headers['user-agent'] || '';
    const referer = req.headers.referer || req.headers.referrer || '';
    const time = new Date().toISOString();
    const subject = `Website visit: ${path}`;
    const text = `New visit:\nIP: ${ip}\nPath: ${path}\nTime: ${time}\nUser-Agent: ${userAgent}\nReferer: ${referer}`;

    if (SENDGRID_API_KEY && SENDGRID_TO) {
      // send email asynchronously
      sgMail.send({
        to: SENDGRID_TO,
        from: SENDGRID_FROM,
        subject,
        text
      }).catch(err => console.warn('SendGrid send error:', err));
    } else {
      // Log to console if email not configured
      console.log('[notify] ', subject, '\n', text);
    }
  } catch (err) {
    console.warn('Notify middleware error', err);
  } finally {
    next();
  }
});

// Serve static files from project root so the frontend can be loaded at http://localhost:3000/
app.use(express.static(path.join(__dirname)));

const BOOKINGS_FILE = path.join(__dirname, 'bookings.json');

function readBookings() {
  try {
    const raw = fs.readFileSync(BOOKINGS_FILE, 'utf8');
    return JSON.parse(raw || '[]');
  } catch (err) {
    return [];
  }
}

function writeBookings(data) {
  fs.writeFileSync(BOOKINGS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

app.post('/api/bookings', (req, res) => {
  const { name, pickup, destination, datetime, pickup_lat, pickup_lng } = req.body || {};
  if (!name || !pickup || !destination || !datetime) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const bookings = readBookings();
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const booking = {
    id,
    name,
    pickup,
    destination,
    datetime,
    pickup_lat,
    pickup_lng,
    createdAt: new Date().toISOString()
  };

  bookings.push(booking);
  try {
    writeBookings(bookings);
    res.json({ success: true, id });
  } catch (err) {
    console.error('Failed to write bookings:', err);
    res.status(500).json({ error: 'Failed to save booking' });
  }
});

// GET all bookings
app.get('/api/bookings', (req, res) => {
  try {
    const bookings = readBookings();
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read bookings' });
  }
});

// DELETE a booking by id
app.delete('/api/bookings/:id', (req, res) => {
  const id = req.params.id;
  try {
    const bookings = readBookings();
    const idx = bookings.findIndex(b => b.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Not found' });
    bookings.splice(idx, 1);
    writeBookings(bookings);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete booking' });
  }
});

// Test route: simulate visits to test notification behavior
app.get('/test-notify', (req, res) => {
  const ips = ['203.0.113.1', '203.0.113.2', '203.0.113.3'];
  const paths = ['/', '/services', '/booking'];
  const agents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 14_7_1 like Mac OS X)'
  ];

  // Store original request properties
  const origIp = req.socket.remoteAddress;
  const origAccept = req.headers.accept;
  const origAgent = req.headers['user-agent'];

  const results = [];
  let notifyCount = 0;

  // Override notification sender to collect results instead
  const originalSend = sgMail.send;
  sgMail.send = async (msg) => {
    notifyCount++;
    results.push(`Would send email: ${msg.subject}`);
  };

  // Simulate visits
  ips.forEach(ip => {
    paths.forEach(path => {
      agents.forEach(agent => {
        // Simulate a visit
        req.socket.remoteAddress = ip;
        req.headers.accept = 'text/html';
        req.headers['user-agent'] = agent;
        req.originalUrl = path;

        // Trigger middleware manually
        app._router.handle(req, res, () => {});
      });
    });
  });

  // Restore original request and SendGrid
  req.socket.remoteAddress = origIp;
  req.headers.accept = origAccept;
  req.headers['user-agent'] = origAgent;
  sgMail.send = originalSend;

  // Show results
  res.send(`
    <h2>Notification Test Results</h2>
    <p>Simulated ${ips.length * paths.length * agents.length} visits (${ips.length} IPs × ${paths.length} paths × ${agents.length} browsers)</p>
    <p>Notifications triggered: ${notifyCount}</p>
    <p>Rate limiting active: one notification per IP+path per ${NOTIFY_INTERVAL_MS/60000} minutes</p>
    <pre>${results.join('\n')}</pre>
    <p><a href="/test-notify">Run again</a> (should be rate-limited if within ${NOTIFY_INTERVAL_MS/60000} min)</p>
  `);
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}/`);
});
