'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');
const crypto = require('node:crypto');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const nodemailer = require('nodemailer');
require('dotenv').config();

const { validateContact } = require('./validate');

const PUBLIC_DIR = path.join(__dirname, '..', 'source_code');

function createApp(options = {}) {
  const isProd = process.env.NODE_ENV === 'production';
  const dataDir = path.resolve(options.dataDir || process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
  const mailer = options.mailer !== undefined ? options.mailer : buildMailer();
  const limitMax = options.rateLimitMax || 5;

  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY && process.env.TRUST_PROXY !== '0') app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

  // Security headers. Scripts and styles must come from this site, except
  // Three.js (unpkg) and Google Fonts, which the pages already use.
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://unpkg.com'],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        styleSrcAttr: ["'unsafe-inline'"],
        fontSrc: ['https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        ...(isProd ? { upgradeInsecureRequests: [] } : {})
      }
    },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  }));

  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ ok: true, uptime: Math.round(process.uptime()) });
  });

  const contactLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: limitMax,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: 'Too many messages from this connection. Please try again in a few minutes.' }
  });

  app.post('/api/contact', contactLimiter, async (req, res) => {
    // Spam trap: bots fill every field. Pretend it worked, store nothing.
    if (req.body && typeof req.body.website === 'string' && req.body.website.trim() !== '') {
      return res.json({ ok: true });
    }

    const result = validateContact(req.body);
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: Object.values(result.errors)[0], errors: result.errors });
    }

    const record = { id: crypto.randomUUID(), receivedAt: new Date().toISOString(), ...result.value };

    try {
      await fs.mkdir(dataDir, { recursive: true });
      await fs.appendFile(path.join(dataDir, 'messages.jsonl'), JSON.stringify(record) + '\n', { mode: 0o600 });
    } catch (err) {
      console.error('Could not save message:', err.message);
      return res.status(500).json({ ok: false, error: 'The message could not be saved. Please try again later.' });
    }

    // Email is a bonus. The message is already saved, so a mail failure is only logged.
    if (mailer) {
      mailer.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: process.env.CONTACT_TO,
        replyTo: record.email,
        subject: `[Portfolio] ${record.subject}`,
        text: `From: ${record.name} <${record.email}>\n\n${record.message}\n`
      }).catch((err) => console.error('Could not send email:', err.message));
    }

    res.json({ ok: true });
  });

  app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'Not found.' }));

  app.use(express.static(PUBLIC_DIR, {
    extensions: ['html'],
    setHeaders(res, file) {
      // Pages are always revalidated; CSS, JS and images can be cached for a day.
      res.setHeader('Cache-Control', file.endsWith('.html') ? 'no-cache' : 'public, max-age=86400');
    }
  }));

  app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html')));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') return res.status(413).json({ ok: false, error: 'That message is too large.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ ok: false, error: 'The request was not valid JSON.' });
    console.error(err);
    res.status(500).json({ ok: false, error: 'Something went wrong on the server.' });
  });

  return app;
}

function buildMailer() {
  if (!process.env.SMTP_HOST || !process.env.CONTACT_TO) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => console.log(`Portfolio running at http://localhost:${port}`));
}

module.exports = { createApp };
