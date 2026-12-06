# Resource Manager

Single-user internal tool for tracking projects, developers, tasks, discussions, decisions and follow-ups.
Next.js 14 (App Router) + TypeScript + Tailwind + Supabase (Postgres, Auth, RLS). Deploys to Vercel.

## 1. Supabase setup
1. Create a project at https://supabase.com.
2. **SQL Editor** > paste and run `supabase/migrations/0001_schema.sql` (or `supabase db push` with the CLI).
3. **Authentication > Providers > Email**: keep Email enabled. Turn **off** "Allow new users to sign up" (Authentication > Sign In / Providers > User Signups). This is what enforces "no public registration".
4. **Authentication > Users > Add user**: create your one login (email + password, tick "Auto Confirm User").
5. **Project Settings > API**: copy the Project URL and the `anon` public key.

RLS is enabled on all 12 tables with one policy: only the `authenticated` role has access. Because sign-ups are off, that is only you.

## 2. Run locally
```bash
cp .env.example .env.local     # fill in the two Supabase values
npm install
npm run dev                    # http://localhost:3000
```
Without the env vars the app redirects to `/setup`. Sign in with the user from step 1.4.

## 3. Deploy to Vercel
1. Push this folder to a Git repo and import it in Vercel (framework: Next.js, defaults are fine).
2. Add environment variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. Deploy. Then in Supabase **Authentication > URL Configuration**, set Site URL to your Vercel URL.

## Notes on behaviour
- Progress, dashboard figures and reports are computed from database rows; nothing is hardcoded.
- Activity log is written by database triggers (create, delete, status/priority/deadline changes) plus manual task progress notes.
- Task "Open" card on the dashboard counts Not Started tasks; In Progress and Blocked have their own cards.
- Workload = open tasks weighted by priority (+1 if blocked): Light <= 6, Moderate <= 14, Heavy above. No hours are used.
- Every task requires a project and a primary developer. "Tasks without an assigned developer" therefore shows tasks whose primary developer was deactivated (marked "Reassign").
- Developers are deactivated, never deleted. Deleting a project cascades to its tasks and records: archive instead to keep history.
- Discussion-to-task link is a single task per discussion; follow-up "responsible person" is free text with developer suggestions.
- Project documents are stored as reference links, so Supabase Storage is not needed.
