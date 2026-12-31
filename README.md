# North Line Property Services — Website + Admin

A rebuilt, high-performance marketing site for North Line Property Services
(fencing, gates, junk removal & home repairs — Grand Rapids / West Michigan),
plus a self-hosted admin backend for running the business: leads pipeline,
quote builder, jobs calendar, customers and a materials price book.

No frameworks, no npm dependencies — plain HTML/CSS/JS and one Node file
(`server.js`) using the built-in `node:sqlite` database. You own everything;
no monthly subscription.

## Run it

Requires **Node.js 22.5+** (uses `node:sqlite`; the "experimental feature"
warning on startup is normal and harmless).

```bash
npm start          # or: node server.js
# → http://localhost:8630        the website
# → http://localhost:8630/admin  the admin app
```

First visit to `/admin` shows a one-time **"Set your password"** screen —
that password is what Dylan uses to sign in after that.

## The admin app (`/admin`)

| View | What it does |
|------|--------------|
| Dashboard | New-lead count, active jobs, pipeline value, upcoming jobs |
| Leads | Pipeline board (new → contacted → quoted → scheduled → done/lost). Tap a lead to call/text/email, add notes, or **Convert to job** |
| Quotes | Quote builder with a **fence calculator**: linear ft × material rate + gates + tear-out → line items. Send by text or email in one tap |
| Jobs | Month calendar + active-jobs list with statuses and values |
| Customers | Contact history with lead/job counts per customer |
| Price book | His per-foot rates (cedar/PT/vinyl/chain-link/aluminum), gate + tear-out pricing, password change |

The website's **quote form posts to `POST /api/leads`** — leads land in the
Leads inbox automatically while the server runs. If the server isn't
reachable (e.g. site deployed somewhere without Node), the form falls back
to opening the visitor's texting app pre-filled to (616) 730-8315.

## Deploying for real

- The server serves the site **and** the API — deploy the whole folder to
  any VPS / small host (Railway, Fly.io, a $5 droplet) and run `node server.js`.
- The database is a single file at `data/northline.db` — back it up by
  copying it. Keep `data/` writable and persistent.
- The admin cookie is currently `SameSite=Lax` without `Secure`, so it's
  fine on `localhost`, but in production serve behind HTTPS (e.g. Caddy or
  nginx terminating TLS) and add `Secure` to the `Set-Cookie` strings in
  `server.js`.
- `PORT` env var overrides the default `8630`.

## Structure

```
index.html          All markup — hero, services, work reel, process,
                    reviews, about, service area, FAQ, quote form
css/styles.css      Design system (pine/bone/amber, Archivo + Fraunces)
js/main.js          Vanilla JS: reveals, counters, hover previews,
                    drag reel, FAQ, quote form → API or SMS fallback
server.js           Node http server: static files, JSON API, scrypt
                    auth + session cookie, rate-limited lead intake
db.js               node:sqlite schema + price-book seed
admin/index.html    Admin SPA shell (login/setup screens + sidebar app)
admin/admin.css     Admin styles (same brand tokens)
admin/admin.js      Admin app — hash-routed views, zero deps
data/               SQLite database lives here (created on first run)
assets/fonts/       Self-hosted woff2 (Archivo variable, Fraunces italic)
assets/img/         Optimized WebP (480/800/1600w) used by the site
assets/originals/   Full-res originals pulled from the old site — keep these
favicon.svg/.ico    Picket-mark icon
```

## Editing content

- **Services**: `.svc-list` rows in `index.html` (name + one-liner + hover photo via `data-img`)
- **Reviews**: `.rev-card` blocks — real quotes from Google/Facebook
- **Towns**: `.town-list`
- **FAQ**: `<details class="qa">` blocks
- **Photos**: drop new files in `assets/img` (export WebP ~1600w max)
- **Prices**: in the app under Price book — the quote calculator reads them live

## Performance notes

- ~500KB first load on desktop (hero image + 2 font files + CSS/JS)
- All below-fold images are lazy-loaded with `srcset`
- Self-hosted variable fonts, `font-display: swap`, hero preloaded
- Zero third-party scripts — nothing render-blocking
