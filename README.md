# MDA Portfolio

A four-page portfolio (Home, About, Work, Contact) with a small Node.js backend.
The pages are plain HTML, CSS and JavaScript. The backend serves them, adds security
headers and receives messages from the contact form.

## Folder structure

```
public/                 Everything the browser loads
  index.html            Entry page: a short particle greeting (plays once per visit, has a Skip button)
  main.html             Home page (the greeting leads here)
  about.html
  projects.html         Work page: projects, skills, learning journal, simulations
  contact.html
  404.html              Friendly "page not found" page
  robots.txt
  assets/
    css/                One stylesheet per page
    js/                 One script per page (main also has a module for the 3D bubbles)
    resume.pdf          <- put your resume here (not included)
server/
  server.js             Express app: static files, security headers, /api/contact
  validate.js           Contact form validation (shared rules, easy to test)
test/                   Automated tests (npm test)
data/                   Saved messages, created automatically (git-ignored)
```

## Run it on your computer

You need Node.js 18 or newer.

```bash
npm install
cp .env.example .env     # optional, see "Settings" below
npm start                # http://localhost:3000
npm test                 # 16 tests
```

Opening the HTML files directly (double-click) still works for the design. The contact
form then says the message server is not reachable, because there is no server behind it.

## What the backend does

- **Serves the site** with caching rules (pages always revalidated, assets cached for a day).
- **Security headers** (Helmet): a Content Security Policy that only allows this site,
  Google Fonts and Three.js from unpkg; no framing; no MIME sniffing; strict referrer policy.
- **`POST /api/contact`**: validates every field again on the server, blocks line breaks in
  single-line fields (email header injection), limits requests to 5 per 15 minutes per visitor,
  and ignores bots that fill the hidden spam-trap field.
- **Saves each message** to `data/messages.jsonl` (one JSON object per line). Read them with
  `cat data/messages.jsonl`.
- **Optional email**: fill in the `SMTP_*` and `CONTACT_TO` settings and every message is also
  emailed to you, with the visitor's address as Reply-To.
- **`GET /api/health`** for uptime checks.

## Settings (`.env`)

| Name | Meaning |
| --- | --- |
| `PORT` | Port to listen on (default 3000) |
| `NODE_ENV` | Set to `production` when deployed |
| `TRUST_PROXY` | Set to `1` behind Render, Railway, Nginx, etc. |
| `DATA_DIR` | Where messages are saved (default `./data`) |
| `CONTACT_TO`, `SMTP_*` | Optional email delivery |

## Deploying

Any host that runs Node works (Render, Railway, Fly.io, a VPS). Use `npm install` as the
build command, `npm start` as the start command, and set the variables above. On free hosts
the disk may be wiped on restart, so turn on email delivery or use a persistent disk.

Static-only hosting (GitHub Pages, Netlify drop) shows the same pages, but the contact form
cannot send, so use the Node host if you want messages.

## Before you publish

1. In `public/contact.html` and `public/assets/js/contact.js`, fill in `PROFILE`
   (email, GitHub, LinkedIn).
2. Add `public/assets/resume.pdf`, or remove the Resume buttons.
3. Add your real case studies to the project cards when they are done.
4. Optional: download the fonts and Three.js into `public/assets/` so the site does not
   depend on Google and unpkg, then tighten the CSP in `server/server.js`.
