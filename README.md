# School Study Logger

School Study Logger is a private student study-tracking web app. It helps one signed-in user log daily study blocks, calculate targets, track adjustments for valid activities and Saturday Hindi school, capture reflections, and review progress through dashboard and insight pages.

All date and day calculations are designed around the Asia/Singapore timezone.

## Tech Stack

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Recharts
- Supabase JS client
- Supabase Auth
- date-fns
- date-fns-tz
- Zod

## Features

- Email/password authentication with Supabase Auth.
- Protected routes for Log, Dashboard, Reflections, and Settings.
- Daily log upsert by `user_id` and `date`.
- Centralized study target calculations in `src/lib/study-calc.ts`.
- Dashboard heatmap, streaks, weekly stats, and adjustment tracking.
- Reflection filters, category analytics, and deterministic insights.
- Theme preference stored in localStorage.
- Study defaults stored in localStorage for version 1.
- CSV export for the signed-in user's logs.

## Setup

Install dependencies:

```bash
npm install
```

Create a local environment file:

```bash
cp .env.example .env.local
```

Fill in `.env.local` with your Supabase project values:

```bash
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

Do not commit `.env.local` or real API keys. The repo ignores `*.local`.

## Supabase Setup

1. Create or open a Supabase project.
2. Enable email/password authentication in Supabase Auth.
3. Run the migration in:

```text
supabase/migrations/202605060001_create_study_logs.sql
```

The migration creates the `public.study_logs` table, indexes, constraints, row level security policies, and `updated_at` trigger.

RLS assumptions:

- Users must be authenticated.
- Each row stores `user_id = auth.uid()`.
- Policies allow each user to select, insert, update, and delete only their own rows.
- The frontend always writes the current Supabase user ID into `study_logs.user_id`.

If you see an RLS error, confirm the migration has been applied and the user is signed in.

## Environment Variables

Required for local development and deployment:

```bash
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

These are public Vite client variables. Use the Supabase anon/publishable key, not a service role key.

## Run Locally

Start the Vite dev server:

```bash
npm run dev
```

Open:

```text
http://127.0.0.1:5173
```

Useful checks:

```bash
npm run lint
npm run build
```

## Deploy To Vercel

1. Import the repository into Vercel.
2. Set the framework preset to Vite if it is not detected automatically.
3. Add environment variables in Vercel Project Settings:

```bash
VITE_SUPABASE_URL
VITE_SUPABASE_ANON_KEY
```

4. Use the default build command:

```bash
npm run build
```

5. Use the default output directory:

```text
dist
```

6. Deploy.

Before production use, confirm the Supabase migration has been applied in the target Supabase project.

## QA Checklist

- New user can sign up.
- Signed-out users are redirected to `/auth`.
- Signed-in users can access `/`, `/dashboard`, `/reflections`, and `/settings`.
- User can create a weekday log.
- User can create a weekend log.
- Saturday Hindi school adjustment lowers the adjusted baseline.
- Valid activity adjustment lowers the adjusted baseline.
- Late weekend wake-up creates a wake-up flag.
- Flagged day prompts for a reflection while still allowing save anyway.
- Dashboard stats update after logs are saved.
- Reflection categories appear on the Reflections page.
- CSV export downloads the current user's logs.

## Known Limitations

- Study defaults are localStorage-only in version 1 and are not synced between devices.
- There is no separate activities table yet; valid activity is stored directly in `study_logs`.
- There is no password reset flow yet.
- CSV export runs in the browser and is intended for moderate personal datasets.
- The app currently ships as a single Vite bundle, so Vite may warn about large chunks during build.
