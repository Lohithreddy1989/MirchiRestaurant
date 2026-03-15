# Mirchi Azure Container Apps Checklist

This repo is now prepared to run as a container image for Azure Container Apps.

## App-Specific Checklist For Mirchi

- The app now listens on `HOST` and `PORT` instead of `127.0.0.1`.
- Secrets are now environment-driven:
  - `SESSION_SECRET`
  - `ADMIN_USERNAME`
  - `ADMIN_PASSWORD`
  - `ADMIN_DISPLAY_NAME`
- The SQLite location is now configurable:
  - `DATA_DIR`
  - `SQLITE_DB_PATH`
- Session storage is now file-backed instead of in-memory:
  - `SESSION_DB_PATH`
- Public language default is configurable through `DEFAULT_LANGUAGE`.
- Proxy and secure cookie behavior is configurable:
  - `TRUST_PROXY`
  - `SESSION_COOKIE_SECURE`
- A `Dockerfile` and `.dockerignore` are included.
- The container image now runs as a non-root user and includes a health check.
- Production startup validation now requires:
  - `SESSION_SECRET`
  - `ADMIN_USERNAME`
  - `ADMIN_PASSWORD`
- A `/health` endpoint already exists for health checks.

## Important Deployment Note

Mirchi currently uses SQLite. On Azure Container Apps, container filesystem storage is ephemeral unless you mount persistent storage.

For the first deployment, choose one of these:

1. Preferred long-term:
   Move the app to a managed database such as Azure Database for PostgreSQL or Azure SQL.

2. Acceptable short-term:
   Keep SQLite and mount Azure Files to `/app/data`.

If you keep SQLite for now:

- Mount a persistent volume to `/app/data`
- Set replica count to `1`
- Do not scale out to multiple replicas until the database is moved off SQLite
- Keep both the app database and session database on mounted storage

## Recommended Environment Variables

- `HOST=0.0.0.0`
- `PORT=3000`
- `DEFAULT_LANGUAGE=es`
- `DATA_DIR=/app/data`
- `SESSION_DB_PATH=/app/data/sessions.db`
- `SESSION_SECRET=<long-random-secret>`
- `SESSION_COOKIE_SECURE=true`
- `TRUST_PROXY=true`
- `ADMIN_USERNAME=<your-admin-username>`
- `ADMIN_PASSWORD=<strong-password>`
- `ADMIN_DISPLAY_NAME=Mirchi Admin`

## Container Build

Build locally:

```bash
docker build -t mirchi-restaurant:local .
```

Run locally:

```bash
docker run --rm -p 3000:3000 \
  -v mirchi-data:/app/data \
  -e SESSION_SECRET=dev-secret \
  -e ADMIN_PASSWORD=MirchiStrongPassword123 \
  mirchi-restaurant:local
```

## Azure Container Apps Preparation

When your Azure subscription and resource group are ready, we should do these next:

1. Create or choose:
   - Resource group
   - Azure Container Registry
   - Azure Container Apps environment

2. Build and push the image to ACR

3. Create the Container App with:
   - External ingress enabled
   - Target port `3000`
   - Environment variables and secrets configured
   - Persistent storage mounted to `/app/data` if SQLite is still used
   - Session storage path left under `/app/data` unless you later move to a shared store

4. Set operational defaults:
   - Min replicas: `1`
   - Max replicas: `1` while SQLite is in use

## Recommended Future Improvements

- Replace SQLite with a managed database
- Replace SQLite-backed session storage with a shared session store if scaling out
- Add CI/CD for build and deploy
- Add HTTPS custom domain and managed certificate
