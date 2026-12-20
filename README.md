# ხედი / Khedi

A curated portfolio platform for photographers and videographers in Georgia.
React + Vite + Tailwind CSS 4 + Framer Motion + Lenis, with Supabase for
accounts, data and media.

```bash
npm install
npm run dev
```

## Two modes

- **Demo (default).** With no Supabase keys, accounts, profiles and uploads are
  stored in the browser (localStorage + IndexedDB). Everything works, but
  nothing leaves that browser. A moderator account is built in:
  `admin@khedi.ge` / `khedi-admin`.
- **Supabase.** Add the keys below and the same screens use the real backend.

## Connect Supabase

1. Create a project at supabase.com.
2. SQL Editor → New query → paste `supabase/schema.sql` → Run.
   This creates the tables, the security rules, and the `media` storage bucket.
3. Copy `.env.example` to `.env.local` and fill in the project URL and anon key
   (Project Settings → API).
4. Authentication → URL Configuration: set the Site URL to where the app runs,
   so confirmation and password-reset emails link back correctly.
5. Sign up in the app with your own email, then make yourself a moderator in
   the SQL Editor:
   ```sql
   update public.profiles set is_admin = true
   where id = (select id from auth.users where email = 'you@example.com');
   ```

On the free plan Supabase caps each uploaded file at 50 MB. The app allows
videos up to 100 MB, so raise the limit in Storage settings or lower
`LIMITS.videoMB` in `src/lib/backend/media.js`.

## How it is put together

| Where | What |
| --- | --- |
| `src/lib/backend/` | One API, two implementations: `local.js` (demo) and `supabase.js` |
| `src/lib/backend/media.js` | Checks the real file type, resizes to 1600px + 640px WebP, measures each photo's colour, grabs a video poster |
| `src/lib/backend/shape.js` | Turns database rows into what the public pages render |
| `supabase/schema.sql` | Tables, row-level security, guards, storage policies |
| `src/pages/AuthPage.jsx` | `#login` / `#signup` / password reset |
| `src/pages/Studio.jsx` | `#studio`: overview, profile, portfolio, packages & gear |
| `src/pages/Admin.jsx` | `#admin`: approve, return with a note, hide single works |

### The rules the database enforces

- A new account gets an empty profile with status `draft`; nobody else sees it.
- Creators can edit only their own profile and works, and upload only into
  their own storage folder.
- The only status change a creator can make is sending for review
  (`draft`/`rejected` → `pending`). Only a moderator can approve.
- Creators cannot make themselves moderators, change their view counters, or
  unhide a work a moderator hid.
- The public sees approved creators and their visible works only.
