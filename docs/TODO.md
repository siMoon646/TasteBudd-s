# TODO

Organized by stage: [MVP](#mvp) → [Post-MVP](#post-mvp) → [MDP](#mdp--polish).

---

## MVP

### Draft UI Designs
- [ ] Landing/Login/Signup Pages (`frontend/src/pages/landing.jsx` has a header with Login/Signup links and placeholder posts; `login.jsx` and `signup.jsx` are routed but only show a heading)
- [ ] Navbar (draft buttons + search bar in `frontend/src/pages/homepage.jsx`, routed at `/homepage`: Homepage, Messages, Notifications, Saved, Settings)
- [ ] Pinterest Style x Tinder Feed
- [ ] Profile Page (`frontend/src/pages/profile.jsx` created, still empty, no route yet)

### Documentation
- [x] Update inspiration section on README.md
- [x] Setup instructions in README.md (update as Prisma/Supabase get wired up)

### Modular Posts
- [ ] Frontend
  - [ ] Text module UI
  - [ ] Checklist module UI
  - [ ] Numbered list module UI
  - [ ] Video module UI
  - [ ] Timer module UI
  - [ ] Body image module UI
- [x] Backend — `data` for each type is validated in `backend/services/moduleService.js` (extra keys are dropped) and saved through post create/update. Tested against Supabase
  - [x] Text module (schema + API)
  - [x] Checklist module (schema + API)
  - [x] Numbered list module (schema + API)
  - [x] Video module (schema + API) — `video_id` must look like a YouTube id (11 characters)
  - [x] Timer module (schema + API)
  - [x] Body image module (`body_image` — schema + API) — `url` must be https

### Feed
- [x] Default feed — `GET /api/feed?cursor=&limit=` (`backend/services/feedService.js`). Tested against Supabase: ranking, paging, 30-day window, `viewerReactions`
  - [x] Engagement-weighted scoring (likes / comments / saves / follows-from-post) — likes ×1, comments ×2, saves ×3, dislikes ×−1, divided by (age in hours + 2)^1.5; only posts from the last 30 days are ranked. Weights are starting guesses. Follows-from-post aren't counted: the schema doesn't record which post led to a follow
  - [x] Feed endpoint + pagination — offset cursor (`cursor` = how many posts the client already has), so a post can occasionally repeat or be skipped as scores change between pages

### Accounts & Auth
- [x] Decide auth provider — Supabase Auth
- [x] Set up `frontend/src/supabase.js` for auth (exports one shared `supabase` client via `createClient`, using `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` from `frontend/.env`)
- [ ] Sign up / login (frontend `supabase.auth` → then `POST /api/users` to create the profile row, `User.id` = Supabase auth user id)
- [ ] Session handling
  - [x] Backend: verify the access token on each request (`requireAuth` / `optionalAuth` in `backend/middleware/auth.js`, via `supabase.auth.getClaims` and the server client in `backend/lib/supabase.js`)
  - [ ] Frontend: send `Authorization: Bearer <access_token>` on API calls from the real pages (supabase-js already manages/refreshes the session; only the dev panel at `/auth` does this so far)
- [ ] Delete the dev-only auth panel (`frontend/src/pages/AuthTest.jsx`, route `/auth`) once the real login/signup pages work
- [x] Custom SMTP via Gmail for Supabase Auth emails (Supabase's built-in email service is heavily rate-limited, roughly 2 emails/hour, and only sends to project team members' addresses, so real signups can't get confirmation emails). Needs a Gmail App Password (requires 2FA on the account), entered in Supabase → Authentication → SMTP Settings
- [x] Turn on "Confirm email" in the Supabase dashboard (Authentication → Sign In / Providers → Email). Without it, users can sign up with email addresses they don't own. Depends on the custom SMTP task above, since confirmation emails won't reach real signups otherwise

### Infrastructure
- [x] Draft initial Prisma schema (User, Post, PostModule, Comment, Reaction)
- [x] Provision Supabase Postgres instance + wire `DATABASE_URL` / `DIRECT_URL`
- [x] Install Prisma Client + run initial migration (Prisma 7)
- [x] Create the shared Prisma Client instance for the backend (Prisma 7 needs a driver adapter, e.g. `@prisma/adapter-pg`, pointed at `DATABASE_URL`)
- [ ] Hosting/deployment (TBD)
- [x] Repo setup (Git/GitHub org)
- [x] VITE + React frontend skeleton
- [x] Client-side routing with React Router (`/`, `/login`, `/signup`, `/homepage`, plus the temporary `/auth` dev panel, in `frontend/src/App.jsx`)
- [x] Vite dev proxy: `/api` → `http://localhost:3000` (`frontend/vite.config.js`), so the frontend calls the backend without CORS setup
- [x] Tailwind CSS v4 setup (`@tailwindcss/vite` plugin; only the `/auth` dev panel uses utility classes so far)
- [x] Run backend + frontend together from the repo root (`npm run dev`, via `concurrently`)
- [x] Node.js + Express backend skeleton

### Core API — Users, Posts, Comments, Reactions
_(tracks backend functionality against the models already defined in `backend/prisma/schema.prisma`; routes are wired up in `backend/routes` and mounted under `/api` by `server.js`, and the middleware (auth, errors) works. All of the routes below are implemented. Post, comment, and reaction service logic was tested against Supabase on 2026-12-08; requests that need a real access token haven't been tested over HTTP yet)_
- [x] User
  - [x] Create — `POST /api/users` (backend done; the frontend signup flow is tracked under Accounts & Auth above)
  - [x] Read profile — `GET /api/users/:userId` (public; includes follower/following counts). Tested: 200 and 404
  - [x] Update profile (`username`, `description`) — `PATCH /api/users/:userId` (403 unless it's your own profile). Not tested end to end yet: needs a real Supabase access token
- [x] Post
  - [x] Create (caption/images + attached `PostModule[]`) — `POST /api/posts` (400 if caption and images are both empty or the wrong type, or if a module is invalid). Service logic tested against Supabase; not tested over HTTP with a real access token yet
  - [x] Read (single post + list/feed queries)
    - [x] List — `GET /api/posts?userId=&cursor=&limit=` (newest first, cursor pagination, includes author `id`/`username`; `limit` 1-50, default 20). Tested: 200 over HTTP
    - [x] Single post — `GET /api/posts/:postId` (404 if missing; includes the signed-in viewer's reactions as `viewerReactions`). Tested: 200 and 404 over HTTP
  - [x] Update (caption/images/modules) — `PATCH /api/posts/:postId` (author only; sending `modules` replaces them all). Service logic tested against Supabase; not tested over HTTP with a real access token yet
  - [x] Delete (relies on schema-level `onDelete: Cascade` for modules/comments/reactions) — `DELETE /api/posts/:postId` (author only). Service logic tested against Supabase; not tested over HTTP with a real access token yet. Doesn't delete the post's Cloudinary images yet: the `cloudinary` SDK is installed and configured in `server.js`, but the cleanup isn't written (TODO in `postService.deletePost`)
- [x] Comment
  - [x] Create (+ increment `Post.commentCount` in the same transaction) — `POST /api/posts/:postId/comments`. Service logic tested against Supabase; not tested over HTTP with a real access token yet
  - [x] Read (by post) — `GET /api/posts/:postId/comments?cursor=&limit=` (oldest first, cursor pagination). Tested against Supabase, and 404 over HTTP
  - [x] Delete (+ decrement `Post.commentCount` in the same transaction) — `DELETE /api/comments/:commentId` (author only). Service logic tested against Supabase; not tested over HTTP with a real access token yet
- [x] Reaction
  - [x] Create — like/dislike/save on a post or comment (+ increment matching counter transactionally) — `PUT /api/posts/:postId/reactions/:type` and `PUT /api/comments/:commentId/reactions/:type` (idempotent; `save` isn't allowed on comments). Service logic tested against Supabase; not tested over HTTP with a real access token yet, including concurrent duplicate likes. A user can still like and dislike the same target (open question in `reactionService.js`)
  - [x] Follow / unfollow a user — `PUT` / `DELETE /api/users/:userId/follow` (idempotent; 400 on self-follow, 404 if the target doesn't exist; no counter). Not tested end to end yet: needs a real access token
  - [x] Delete like/dislike/save (+ decrement matching counter transactionally) — add/remove are idempotent `PUT`/`DELETE`, not a toggle. Service logic tested against Supabase; not tested over HTTP with a real access token yet
- [x] Cross-cutting
  - [x] Convert the stubs from CommonJS (`require`/`module.exports`) to ES modules (the backend is now `"type": "module"`), then mount `routes/index.js` under `/api` in `server.js`
  - [x] Add `express.json()` to `server.js`, before the `/api` routes (POST/PATCH handlers can't read a request body without it)
  - [x] Implement `notFound` and `errorHandler`
  - [x] Mount `notFound` and `errorHandler` in `server.js`, after the `/api` routes (`notFound` first, `errorHandler` last)
  - [x] Implement `requireAuth` and `optionalAuth` (see Accounts & Auth above)
  - [x] Shared `httpError(status, message)` helper in `backend/lib/httpError.js`, imported by every service
  - [x] Shared counter-sync helper functions (take a Prisma `tx` client so they compose into larger transactions) — `backend/services/counterService.js`

---

## Post-MVP

### Account deletion
Hard delete, no soft deletion. Until built, the schema's `Restrict` rules block any user delete. See [ARCHITECTURE.md → Data integrity rules](ARCHITECTURE.md#data-integrity-rules).
- [ ] User-deletion orchestration function, in one `prisma.$transaction`: delete the user's posts (cascade clears their modules/comments/reactions) → decrement `commentCount` for the user's comments on others' posts, then delete them → decrement counts for the user's reactions on others' posts/comments, then delete them (incl. follows) → delete the user (follows *of* them cascade)
- [ ] After commit: delete the Supabase Auth user (`auth.admin.deleteUser`, needs the service role key) and the user's Cloudinary images (idempotent/retry-safe)
- [ ] Confirmation step in the UI (deletion is permanent)

### Location-tagged posts
- [ ] Location module UI
- [ ] Location module (schema + API) — needs a new `ModuleType` value. Shape: `{ address?, longitude, latitude, label }`

### Proximity feed
- [ ] Recency filter
- [ ] Haversine distance filter
- [ ] Popularity sort
- [ ] Browser geolocation permission flow

### Rating module
- [ ] Rating module UI
- [ ] Rating module (schema + API) — needs a new `ModuleType` value

### Moderation
- [ ] Report/flag post action
- [ ] Moderation queue (admin dashboard)
- [ ] Moderation action logging

---

## MDP — Polish
_(MDP = minimum delightful product: the polish pass after the MVP works — make fancier)_
- [ ] UI animation pass (composer + feed)
- [ ] UI color theming
- [ ] Load time optimization
