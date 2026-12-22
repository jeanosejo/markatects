# Markatects

Vehicle-financing pre-approval: public application wizard, client portal, admin review.
Next.js (App Router) · TypeScript · Tailwind · PostgreSQL · Prisma · Auth.js (credentials).

## Run locally

```bash
cp .env.example .env            # then fill AUTH_SECRET and SETUP_COOKIE_SECRET (openssl rand -base64 32)
docker compose up -d db         # PostgreSQL on localhost:5432
npm install
npx prisma migrate dev          # create tables
npx prisma db seed              # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev
```

- `/apply` – public wizard. First submission creates the client account and asks for a password immediately.
- `/login`, `/dashboard` – client portal (application cards).
- `/admin` – admin area (admin role only).

`legacy/` holds the original PHP/jQuery page, kept for reference until it is no longer needed.

## Deploy to a VPS

The production stack (`compose.prod.yml`) runs five containers: **Caddy** (automatic HTTPS), the **app**, **Postgres**,
a one-off **migrate** job, and a **backup** job. Only Caddy is exposed to the internet (ports 80/443).

**1. Server prep** (Ubuntu/Debian): install Docker + the compose plugin, open only SSH/HTTP/HTTPS:

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw allow 443/udp && sudo ufw enable
```

**2. DNS:** point an `A` record for your domain (e.g. `apply.example.com`) at the server's IP *before* starting, or
Caddy cannot get a certificate.

**3. Configure:**

```bash
git clone <your repo> markatects && cd markatects
cp .env.production.example .env.production
nano .env.production        # fill every value; generate secrets as the comments say
```

**4. Start:**

```bash
docker compose -f compose.prod.yml --env-file .env.production up -d --build
docker compose -f compose.prod.yml --env-file .env.production ps     # all should be "healthy"/running
```

Database tables are created automatically by the `migrate` service on every start.

**5. Create the first admin (once):**

```bash
docker compose -f compose.prod.yml --env-file .env.production run --rm migrate npx prisma db seed
```

Log in at `https://<your domain>/login`, then remove `ADMIN_PASSWORD` from `.env.production`.
(Admins can reset their password later through "Forgot password".)

### Day-to-day

| Task | Command (prefix: `docker compose -f compose.prod.yml --env-file .env.production`) |
|---|---|
| Update to new code | `git pull && <prefix> up -d --build` |
| App logs | `<prefix> logs -f app` |
| Stop / start | `<prefix> down` / `<prefix> up -d` (data lives in volumes and survives) |

### Backups

The `backup` service writes `db_<date>.sql.gz` and `uploads_<date>.tar.gz` into `./backups` every 24 h (first one right
after start) and deletes files older than `BACKUP_KEEP_DAYS`. **Copy `./backups` off the server** (rsync / rclone / your
provider's snapshots), a backup on the same disk doesn't survive losing the VPS.

Restore the database:

```bash
gunzip -c backups/db_<date>.sql.gz | <prefix> exec -T db psql -U markatects markatects
```

Restore uploaded documents:

```bash
<prefix> cp backups/uploads_<date>.tar.gz app:/tmp/u.tgz   # then extract into /data/uploads inside the container
```

### Production notes

- Run **one** app container: rate limits and live chat use in-process memory. To scale out, move both to Redis.
- Without `SMTP_HOST`, emails (password reset, approval notices) are only printed in the app log. Configure SMTP before launch.
- The app trusts the `X-Forwarded-For` header Caddy sets for rate limiting, so keep port 3000 unpublished (it is by default).
- The app refuses to start if `AUTH_SECRET`, `SETUP_COOKIE_SECRET`, `DATABASE_URL` or an `https://` `APP_URL` is missing.
