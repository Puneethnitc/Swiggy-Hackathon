# Docker quickstart

Run the production Next.js app in Docker while Supabase runs locally through the Supabase CLI.

## One-command setup

```bash
bash scripts/docker-setup.sh
```

Prerequisites:

- Docker with Compose
- Node.js 22+, npm, and `npx`
- A real `NVIDIA_API_KEY` for NutriMate's live AI features

The script:

1. Creates `.env.local` from `.env.example` if missing.
2. Starts local Supabase and fills empty local Supabase/cookie-secret values.
3. Applies pending migrations non-destructively and runs the idempotent campus seed.
4. Creates the gitignored `.env.docker` with the container-only Supabase server URL.
5. Builds the production image and starts it on port 3000.

Open:

- App: <http://localhost:3000>
- NutriMate: <http://localhost:3000/nutrimate>
- Health: <http://localhost:3000/api/health>

For live NutriMate, keep these values in `.env.local`:

```dotenv
SWIGGY_MCP_MODE=live
NVIDIA_NIM_MODE=live
NVIDIA_API_KEY=<real key>
```

`SWIGGY_OAUTH_CLIENT_ID` can remain empty because the app uses Dynamic Client Registration. Complete Swiggy OAuth through the app's Connect Swiggy button.

## Everyday commands

```bash
# Start/rebuild after code changes
bash scripts/docker-setup.sh

# Start without rebuilding
docker compose up -d

# View logs
docker compose logs -f app

# Stop the app container
docker compose down

# Stop local Supabase as well
npx supabase stop
```

## Manual setup (if you do not want the script)

```bash
cp .env.example .env.local
# Fill .env.local first.

npx supabase start
npx supabase migration up --include-all
npx supabase db query --file supabase/seed.sql

export NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321
export NEXT_PUBLIC_SUPABASE_ANON_KEY=<local anon key>
printf 'SUPABASE_SERVER_URL=http://host.docker.internal:54321\n' > .env.docker

docker compose up --build -d
```

The public Supabase URL is embedded in the browser bundle at build time. `SUPABASE_SERVER_URL` is an optional server-only override used by `shared/config/env.ts`; it lets the container reach Supabase on the host without changing the browser's `localhost` URL.

## Hosted Supabase

To use hosted Supabase instead of starting the local stack:

```bash
SKIP_SUPABASE_LOCAL=1 bash scripts/docker-setup.sh
```

Set the hosted URL and keys in `.env.local` first. No host-gateway override is generated for a hosted URL.

## Notes

- The image runs `next build` and `next start`, not the development server.
- `.env.local`, `.env.docker`, and secrets are excluded from the image and git.
- The setup does **not** run `supabase db reset` or erase local data.
- The Feature 3 migration is idempotent, so setup also works when it was previously applied with `psql`.
