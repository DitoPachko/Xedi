# ხედი / Khedi

A curated portfolio platform for photographers in Georgia: portfolios, photo
stories, camera details, client shortlists and share cards.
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
   where id = (select id from auth.users where email = 'ditopachko@gmail.com');
   ```

Re-running `schema.sql` is safe: it also upgrades a database made with an
earlier version of this file (it drops the old video columns and moves old
roles to `portrait`).

## Put it online without a domain

Vercel's free plan gives you an address like `khedi.vercel.app`; a domain can
be added later in the same place.

1. Push this folder to GitHub, then on vercel.com → Add New → Project → import
   the repository. Vercel detects Vite; keep the defaults.
2. Environment Variables: add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and
   `VITE_SITE_URL` (the address Vercel gave you, e.g. `https://khedi.vercel.app`).
3. Deploy. Then set the same address as the Site URL in Supabase
   (Authentication → URL Configuration).

`VITE_SITE_URL` turns on short share links: `/p/<name>` for a photographer and
`/s/<story>` for a story. `api/share.js` answers them with the photo, name and
description that Facebook, Messenger and Viber show in their link previews,
then forwards people into the app.

Only the anon key belongs in these settings. Never paste the `service_role`
key or the database password into the app, Vercel or a chat.

## How it is put together

| Where | What |
| --- | --- |
| `src/lib/backend/` | One API, two implementations: `local.js` (demo) and `supabase.js` |
| `src/lib/backend/media.js` | Checks the real file type, resizes to 1600px + 640px WebP, measures each photo's colour, strips all metadata (GPS included) |
| `src/lib/backend/exif.js` | Reads camera, lens, focal length, aperture, shutter and ISO from JPEGs before they are re-encoded |
| `src/lib/backend/shape.js` | Turns database rows into what the public pages render |
| `supabase/schema.sql` | Tables, row-level security, guards, storage policies |
| `src/pages/AuthPage.jsx` | `#login` / `#signup` / password reset |
| `src/pages/Studio.jsx` | `#studio`: overview, profile, portfolio, stories, packages & gear |
| `src/pages/Story.jsx` | `#story-<id>`: a photo story laid out like a magazine spread |
| `src/pages/Shortlist.jsx` | `#shortlist` and shared `#list-a--b`: saved photographers side by side |
| `src/pages/Legal.jsx` + `src/data/legal.js` | `#about`, `#terms`, `#privacy` (drafts: have a lawyer review before launch) |
| `src/lib/shareCard.js`, `src/components/ShareSheet.jsx` | The 1080×1350 share image, drawn in the browser |
| `api/share.js`, `vercel.json` | Link previews for `/p/<slug>` and `/s/<id>` |
| `src/pages/Admin.jsx` | `#admin`: approve, return with a note, hide single works |

### The rules the database enforces

- A new account gets an empty profile with status `draft`; nobody else sees it.
- Creators can edit only their own profile, works and stories, and upload only into
  their own storage folder.
- A story holds 3–20 of its owner's own works; deleting a work takes it out of
  every story.
- The only status change a creator can make is sending for review
  (`draft`/`rejected` → `pending`). Only a moderator can approve.
- Creators cannot make themselves moderators, change their view counters, or
  unhide a work a moderator hid.
- The public sees approved creators and their visible works only.
