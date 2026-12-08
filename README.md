# MMK Matchmaking

A complete Nigerian dating and matchmaking platform for people who are serious about building a relationship. MMK opens straight into a secure phone-first sign-in flow instead of a marketing page, then guides each member through a verified profile, thoughtful discovery, real conversations, and private interest-based communities.

The application is a two-part JavaScript project:

- `client/` - React 18, Vite, Tailwind CSS, React Router, Axios, Framer Motion, Lucide icons, React Hook Form, Socket.IO client.
- `server/` - Node.js, Express, Mongoose, JWT, Socket.IO, Sharp, Multer, Helmet, and rate limiting.

---

## What is included

### Member experience

- **Phone-only authentication** for Nigerian numbers. `0801...`, `234801...`, and `+234801...` all normalize to `+234...`; international numbers are rejected.
- **Six-digit OTP verification** with hashing, expiry, resend cooldown, rate limits, attempt limits, duplicate prevention, and a development-only mock that refuses to run in production. SMS delivery is abstracted behind Termii and Africa's Talking providers.
- **Multi-step onboarding** covering identity, location, faith, education, work, relationship intentions, interests, lifestyle, photos, and partner preferences, with progress tracking, back navigation, and draft persistence.
- **Discovery** with age, state, city, gender, religion, education, intention, and interest filters. Profiles are ranked with an explainable compatibility score, and liked or passed profiles do not repeat.
- **Like, Pass, and Super Like** actions, mutual matching, match celebrations, and a likes inbox with received and sent tabs.
- **Real-time one-to-one messaging** for matched members only: Socket.IO delivery, typing indicators, online presence, read receipts, unread counts, timestamps, and image messages.
- **Daily conversation streaks** with a flame badge, current and longest counts, reciprocal daily check-ins, milestones at 3, 7, 14, 30, 60, 100 and 365 days, daily nudges, expiry warnings and milestone celebrations.
- **Detailed profiles** with multiple moderated photos, verification badges, editing, visibility controls, and partner preferences.
- **Notifications** for likes, Super Likes, matches, messages, stories, reports, and account updates.
- **Private Stories** for matches, selected friends, communities, or specific people. Photos and short videos disappear after 24 hours, with views, reactions, private replies and owner insights.
- **Safety tools** including reporting, blocking, unmatching, account deletion, community guidelines, photo moderation, and administrator suspension or banning. Phone numbers are never exposed on public profiles.
- **Premium architecture** with Free, Gold, and Premium plans. Gold and Premium are presented as launch-list interest only; no fake payment is ever recorded and safety features are never paywalled.

### Communities

Communities are private, interest-based rooms inside MMK. They are not a public social feed: discovery exposes only the metadata needed to find a circle, while chats, member lists, invitations, join requests and shared photos stay behind active membership.

- **Discovery hub** with search, category filters, public/private labels, featured circles, unread counts, and separate Discover, My communities and Invitations tabs.
- **Community creation** with name, category, description, rules, interest tags, city/state, public or private visibility, avatar and cover uploads, validation and a live card preview.
- **Membership flows** for instant public joins, private join requests with a note, member invitations, invitation acceptance or decline, and leaving a community. Banned members cannot rejoin.
- **Role hierarchy** of owner, administrator, moderator and member. Owners appoint staff and can transfer ownership; administrators manage members and settings; moderators review join requests and moderate chat content.
- **Private group chat** with real-time Socket.IO delivery, typing indicators, read state, load-older history, text messages, and member-only image messages. Staff can remove messages.
- **Community daily streak** with a shared flame counter, configurable qualifying activities, a minimum unique-member threshold, current and longest counts, daily participation, a member leaderboard, milestones and private streak notifications. See [Community daily streaks](#community-daily-streaks).
- **Member directory** with role filters, search, member profiles, online state and join dates. Administrators can change roles, mute members temporarily, remove or ban them; only the owner can transfer ownership.
- **Management console** with community statistics, pending join requests, sent invitations, member controls, settings, access toggles and branding.
- **Strict privacy boundary**: public discovery can show a private community's name, description, cover, category and member count, but messages, members, requests, invitations and media require active membership. There is no global feed and nothing is posted to a member's dating profile.

### Stories

Stories are private, 24-hour moments shared with a chosen audience — never a public feed. A member can post a photo or a short video (up to 30 seconds), add a caption and simple text or emoji overlays, and choose exactly who may see it.

- **Audience is required**: matches, one or more active communities, specific viewers, or any combination. A story without an audience is rejected, and "everyone" is never an option.
- **Privacy is re-checked on every read**: specific viewers must still be matched with the owner or share an active community. Community audiences require both owner and viewer to be active members. Blocking, unmatching or leaving a community revokes access immediately.
- **24-hour expiry**: the API only returns unexpired stories, and a cleanup job runs on boot and every 10 minutes to delete expired story rows and media. Owners can delete a story earlier from their viewer.
- **Viewer experience**: a horizontal tray with profile photos and subtle gold active-story rings, a full-screen viewer with progress bars and tap/arrow navigation, owner view counts, reactions, private replies and an insights panel.
- **Private media**: story uploads are processed with Sharp (images) or signature-checked (videos) and written to `server/uploads/private/stories/`. They stream only through an authenticated route, and `/uploads/private` remains blocked.
- **Real-time activity**: views, reactions and replies reach the owner over Socket.IO; reactions and replies also create notifications that link back to the story.

### Daily streaks

Every active one-to-one conversation has its own independent streak. Streaks are designed to reward consistent, mutual attention rather than message volume: a conversation gets at most one qualifying contribution from each person per day, and the streak only advances when both people have contributed that day.

- **Qualifying interactions** are text messages, direct photo messages and the daily photo challenge. A plain photo and a challenge photo both count once; extra messages, repeated sends and spam cannot add a second day.
- **Server-side days**: every activity is stamped with a server timestamp and assigned to an Africa/Lagos (`UTC+1`) calendar day. Client clocks and timezones never decide when a streak advances.
- **Reciprocal rule**: one person checking in leaves the day pending. The streak advances only when the other person also checks in on the same Lagos day. A new streak starts at one after a missed day.
- **Interface**: active conversations show a small flame badge with the current count in the conversation list. The chat header opens a compact streak panel with current and longest counts, a seven-day two-person track, the full milestone ladder and today's photo prompt. The chat also shows a slim status strip only when a streak is active or today has started, so ordinary messaging stays uncluttered.
- **Daily photo challenge**: each conversation gets a deterministic daily prompt. Sending a photo from the prompt marks that person's challenge complete and also serves as their daily check-in.
- **Milestones and notifications**: reaching 3, 7, 14, 30, 60, 100 or 365 days creates a notification for both people and a one-off celebration in the chat. A daytime nudge is sent to the person who has not checked in after their partner has, an evening warning goes out at 21:00 Lagos if the day is still incomplete, and both people are told if a streak expires. Warnings and nudges are deduplicated per day.
- **Scheduled maintenance**: a boot-time and ten-minute maintenance loop expires broken streaks and sends the daily nudges and warnings. It is safe to run alongside normal messaging; streak failures are logged without blocking a message send.

### Community daily streaks

Every community has its own independent daily streak. It is a shared reason for the room to show up, not a global score: participation, counts and leaderboards stay inside the community and only active members can see them.

- **Configurable activities**: owners and administrators choose which actions count from daily check-in, chat discussion, a shared photo, a group challenge and appreciation. The default set is check-in, discussion and the photo challenge. At least one activity must remain enabled while the streak is on.
- **Minimum participation**: a day is kept only when a configured number of unique active members take part, either a percentage of active members or a fixed count. Banned and former members never count toward or against the threshold.
- **One row per member per day**: the backend writes at most one `CommunityStreakActivity` row per community, member and Africa/Lagos day. A member can add more than one qualifying kind to that row, but repeated messages, taps or appreciation sends can never add a second participation day.
- **All calculation is server-side**: the server decides the Lagos day, checks the current activity setting, counts unique active members, completes or expires the day, and emits `community:streak:updated` to the community's private Socket.IO room. Client clocks and requests cannot force a completion.
- **Member experience**: the community hero shows the current flame count, the chat sidebar carries a compact progress card, and the **Streak** tab shows the full panel with current and longest counts, a seven-day participation track, today's challenge prompt, enabled activities, milestones, personal rank and a 30-day leaderboard. Members can check in, mark the group challenge complete, open the chat to share a photo, and send one appreciation to another member each day.
- **Milestones and reminders**: 3, 7, 14, 30, 60, 100, 180 and 365 days create member notifications once per run. A daily reminder is sent only after the Lagos day is underway and is deduplicated per community and day. A broken streak notifies members and keeps the longest count.
- **Privacy**: streak summaries, leaderboards and activity rows are returned only to active members. Community discovery cards show a flame only to members, and nothing about a community streak appears in public profiles, a global feed or another community.

### Administrator experience

- Role-protected console with dashboard statistics, a 14-day registration chart, gender/plan/state/report-reason distributions, and moderation queues.
- Searchable member directory with profile previews, account status, verification, and plan controls.
- Report queue with evidence review, decision notes, dismissal, and optional suspension or ban.
- Photo moderation queue with approve and reject actions. Rejection removes the image from disk.
- Report and photo rows link directly to the member record for context.

### Engineering

- Production build succeeds through Vite; server and client run together with one command.
- Input validation, Mongo operator-injection protection, Helmet security headers, CORS allow-listing, API and auth rate limits, protected routes, and role checks on every request.
- JWT bearer sessions with a `tokenVersion` field so bans, deletions, and "sign out everywhere" revoke existing sessions.
- Local image processing with Sharp: uploads are resized, converted to WebP, and stored by purpose. Story videos are MIME- and signature-checked, with a 30 MB cap.
- Community chat images and story media are written to private storage (`server/uploads/private/community-messages` and `server/uploads/private/stories`) instead of the public upload tree. The public `/uploads` handler explicitly rejects `/uploads/private`, and both are delivered only through authenticated, permission-checked API routes.
- Rich Nigerian demo data for local development: 23 member profiles, matches, conversations, daily streak histories, likes, notifications, reports, pending photo reviews, and six communities with memberships, invitations, join requests, private chats and seeded community streak histories.

---

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- No local MongoDB installation is needed for development. When `MONGODB_URI` is blank, the server starts a persistent embedded MongoDB under `server/data/db`.

For production you need a real MongoDB deployment, an SMS provider account, and persistent object or volume storage for uploads.

---

## Quick start

```bash
# 1. Install root, server, and client dependencies
npm install
npm install --prefix server
npm install --prefix client

# 2. Create the server environment file
#    Windows PowerShell:
Copy-Item server/.env.example server/.env
#    macOS / Linux:
cp server/.env.example server/.env

# 3. Start the API and Vite dev server together
npm run dev
```

Open `http://localhost:5173`.

The first embedded MongoDB launch can take up to two minutes while the binary is prepared. Later starts are fast. Demo data is seeded automatically on first boot when the database is empty.

### Demo accounts

| Role | Phone | Notes |
| --- | --- | --- |
| Member | `+2348020000002` | Kemi, Gold member with matches, messages and community activity |
| Administrator | `+2348020000001` | Trust and safety console at `/admin` |

Kemi owns **The Lagos Supper Club**, belongs to **Tech Naija Builders** and **Afrobeats & Art Collective**, and has pending invitations to **The Wellness Room** and **Books & Quiet Things**. The Supper Club also has two seeded join requests so the management screens can be exercised immediately. The administrator account is separate from member accounts and does not appear in community membership.

In development the OTP is returned by the API and shown by the sign-in screen. No SMS is sent. Any other valid Nigerian number can also be used to create a fresh member account.

To rebuild the demo data at any time:

```bash
npm run seed -- --reset
```

`--reset` removes the seeded users, profiles, likes, matches, messages, streaks, streak activities, reports, subscriptions, blocks, notifications, communities, community memberships, join requests, invitations, community messages, community streaks, community streak activities, stories, story views, reactions and replies before recreating them. Seed community avatars and covers are generated with Sharp into the gitignored `server/uploads/communities/` directory. It refuses to run against production unless `ALLOW_PROD_SEED=true` is deliberately set.

---

## Scripts

Run these from the repository root.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Run the API and Vite client together with color-coded logs |
| `npm run server` | Run only the API with nodemon |
| `npm run client` | Run only the Vite client |
| `npm run seed -- --reset` | Rebuild the demo database |
| `npm run build` | Production build of the React client into `client/dist` |
| `npm start` | Start the API in production mode; it also serves `client/dist` when present |

---

## Configuration

All server settings live in `server/.env`. Start from `server/.env.example`.

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | Use `production` for deployment |
| `PORT` | `5000` | API port |
| `CLIENT_URL` | `http://localhost:5173` | Allowed browser origin(s), comma separated |
| `MONGODB_URI` | blank | Real MongoDB URI. Blank in development starts embedded MongoDB |
| `JWT_SECRET` | dev-only fallback | At least 32 random characters in production |
| `JWT_EXPIRES_IN` | `7d` | Access-token lifetime |
| `OTP_PEPPER` | dev-only fallback | At least 16 random characters in production |
| `OTP_EXPIRY_MINUTES` | `10` | OTP lifetime |
| `OTP_RESEND_SECONDS` | `60` | Resend cooldown |
| `OTP_MAX_ATTEMPTS` | `5` | Wrong-code attempts before the OTP is invalidated |
| `OTP_MAX_PER_HOUR` | `5` | OTP requests per phone per hour |
| `SMS_PROVIDER` | `mock` in development | `termii`, `africastalking`, or `mock` |
| `DEV_MOCK_OTP` | `true` in development | Return the OTP in the API response. Rejected in production |
| `TERMII_API_KEY` | blank | Termii API key |
| `TERMII_SENDER_ID` | `MMKMatch` | Termii sender ID |
| `TERMII_BASE_URL` | `https://api.ng.termii.com` | Termii base URL |
| `AT_API_KEY` | blank | Africa's Talking API key |
| `AT_USERNAME` | blank | Africa's Talking username |
| `AT_SENDER_ID` | blank | Africa's Talking sender ID |
| `SEED_ON_START` | `true` in the example | Seed demo data when the database is empty |
| `AUTO_APPROVE_UPLOADS` | `true` in development | Skip manual photo review locally. Production defaults to review |
| `ADMIN_PHONES` | `+2348020000001` | Comma-separated administrator numbers |
| `DEMO_PHONE` | `+2348020000002` | Demo member number used by the seed |
| `UPLOAD_DIR` | `uploads` | Upload directory, relative to `server/` |
| `ALLOW_PROD_SEED` | `false` | Required for a deliberate production reset |

Generate strong secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Client settings live in `client/.env` and are optional. By default the client calls `/api`, and Vite proxies `/api`, `/uploads`, and `/socket.io` to `http://localhost:5000`. For a separately hosted API set `VITE_API_URL` to the full URL and `VITE_SOCKET_URL` to the API origin.

---

## Project structure

```text
MMK/
|-- client/
|   |-- src/
|   |   |-- api/           Axios client and grouped endpoint helpers
|   |   |-- components/    Layout, discovery, chat, communities, stories, profile, admin, and UI pieces
|   |   |-- context/       Auth, Socket, and shared app-data state
|   |   |-- hooks/
|   |   |-- pages/
|   |   |   |-- auth/      Phone entry and OTP verification
|   |   |   |-- onboarding/
|   |   |   |-- app/       Discover, Stories, Matches, Likes, Messages, Communities, Profile, Settings...
|   |   |   |-- admin/     Dashboard, Users, Reports, Photos
|   |   |-- utils/
|   |   `-- App.jsx        Route tree, guards, providers, lazy loading
|   `-- vite.config.js
|-- server/
|   |-- src/
|   |   |-- config/        Environment, database
|   |   |-- controllers/   Auth, profiles, discovery, likes, matches, chat, communities, stories, admin
|   |   |-- middleware/    Auth, roles, validation, rate limits, errors
|   |   |-- models/        User, Profile, Like, Match, Message, Conversation,
|   |   |                  Notification, Report, Subscription, OTP, Block,
|   |   |                  Community, CommunityMember, CommunityJoinRequest,
|   |   |                  CommunityInvitation, CommunityMessage,
|   |   |                  Story, StoryView, StoryReaction, StoryReply
|   |   |-- routes/        REST route groups under /api
|   |   |-- services/      SMS, OTP, images, compatibility, notifications, memberships, communities, stories
|   |   |-- sockets/       Socket.IO authentication, presence, messaging and community chat events
|   |   |-- seed/          Nigerian demo profiles, relationships, communities and generated assets
|   |   |-- utils/         Tokens, serializers, phone normalization, errors
|   |   `-- validators/
|   |-- uploads/           Public photo storage plus private community-message and story media
|   `-- data/              Embedded development MongoDB (gitignored)
|-- .env.example
`-- README.md
```

---

## How the core flows work

### Authentication and onboarding

1. The member enters a Nigerian mobile number. The server normalizes it and rejects anything outside the Nigerian numbering plan.
2. A hashed six-digit OTP is stored with an expiry, resend window, and attempt counter. In development the code is returned so the UI can show it. In production it is delivered through the configured SMS provider or the request fails honestly.
3. Verifying a login OTP returns a full access token. Verifying a registration OTP returns a short-lived registration token.
4. The registration token is exchanged for a member account after the onboarding form and photo upload complete. Sessions are JWT bearer tokens, and every request re-checks the account status and token version.

### Discovery and matching

Discovery excludes the viewer, administrators, blocked users, inactive accounts, incomplete profiles, and anyone already liked or passed. Filters are combined with the member's preferences, and results are ranked using the compatibility service. The score explains shared intentions, location, age preference fit, faith, education, interests, and activity.

A Like or Super Like is stored once per direction. When the other member has already liked back, a Match and Conversation are created (or reactivated) atomically enough to survive concurrent requests. Both members receive a real-time match event and a notification. Passing removes the profile from future discovery.

### Messaging

Only members of an active match can open a conversation. Socket.IO authenticates with the same JWT, tracks presence, joins personal and conversation rooms, and blocks sends from unmatched or blocked pairs. Messages are stored before they are emitted, read receipts update per participant, and images are processed through Sharp before their URL is sent.

### Communities

Community discovery returns only active communities and only the metadata a signed-in member needs to decide whether to join. A public community can be joined immediately. A private community shows its name, description, cover, category, location and member count, but creates a join request instead; its chat, member list, invitations, requests and media stay closed until the request is approved. Members can also be invited directly when the community allows it, and invitations can be accepted or declined from the Communities page.

Every community route and Socket.IO room re-checks active membership on the server. Roles are ordered owner, administrator, moderator and member. The owner cannot be demoted or removed through member management; only the owner appoints administrators and moderators or transfers ownership. Administrators can review join requests, invite members, change roles, mute people temporarily, remove or ban members, and edit settings and branding. Moderators can review join requests and delete chat messages. Banned members cannot rejoin through a new request.

Community chat is deliberately not a global feed. Messages are stored per community, emitted only to that community's Socket.IO room, and read state is tracked per member. Text and image messages support load-older history. Chat photos are stored outside the public upload tree in `server/uploads/private/community-messages/`; the browser loads them through `GET /api/communities/:communityId/messages/:messageId/image?token=...`, which verifies the bearer token and active membership before streaming the file. The static `/uploads/private` path always returns 404.

### Stories

A story is created only with a non-empty audience: matches, one or more communities, specific viewers, or a combination. The server resolves that audience into an access rule rather than trusting a client list. A specific viewer must be an active member matched with the owner or sharing an active community, and both owner and viewer must be active members of any selected community. Blocked pairs are excluded in both directions.

Reads are checked against the current relationship, not the audience captured at creation time. Unmatching, blocking, leaving a community or losing active membership therefore revokes access immediately. A non-owner receives `404` for a story they may not see, so the API does not confirm that a private story exists.

Stories expire 24 hours after creation. Queries filter on `expiresAt > now`, and a cleanup loop runs at boot and every 10 minutes to delete expired `Story`, `StoryView`, `StoryReaction` and `StoryReply` rows together with their media file. Owners can delete a story before expiry. Views, reactions and private replies are stored separately; the owner's insights panel reads them, and the tray marks a story seen only after it is actually viewed.

Story media is written to `server/uploads/private/stories/`. Images pass through Sharp; videos are limited to 30 MB and checked by MIME type and file signature. The browser loads media through `GET /api/stories/:storyId/media?token=...`, which authenticates the token and re-runs the audience check before streaming. Static `/uploads/private` requests return `404`.

### Premium plans

`GET /api/subscriptions/plans` describes Free, Gold, and Premium. Gold and Premium interest is recorded as a pending Subscription with `provider: none`; there is no checkout, no fake charge, and no premium-only access to safety tools. The architecture is ready for a Paystack webhook to activate a subscription once real payments are enabled.

---

## API overview

All routes are prefixed with `/api`. Successful responses use `{ success: true, data, message? }`; errors use an HTTP status and `{ success: false, message, code }`.

| Group | Representative endpoints |
| --- | --- |
| Auth | `POST /auth/request-otp`, `POST /auth/verify-otp`, `POST /auth/register`, `GET /auth/me`, `POST /auth/logout-all` |
| Profile | `GET/PATCH /profile`, `POST /profile/photos`, `DELETE /profile/photos/:photoId`, `PATCH /profile/preferences`, `POST /profile/verification` |
| Members | `GET /members/:id` |
| Discovery | `GET /discovery`, `GET /discovery/filters` |
| Likes | `POST /likes/:userId`, `GET /likes/received`, `GET /likes/sent`, `GET /likes/counts` |
| Matches | `GET /matches`, `DELETE /matches/:id` |
| Conversations | `GET /conversations`, `GET /conversations/:id`, `GET /conversations/:id/streak`, `GET /conversations/:id/messages`, `POST /conversations/:id/messages`, `POST /conversations/:id/images`, `POST /conversations/:id/read` |
| Communities | `GET/POST /communities`, `GET/PATCH /communities/:id`, `POST /communities/:id/join`, `POST /communities/:id/leave`, `GET/PATCH /communities/:id/streak`, `POST /communities/:id/streak/check-in`, `POST /communities/:id/streak/challenge`, `POST /communities/:id/streak/appreciation`, `GET /communities/:id/members`, `PATCH/DELETE /communities/:id/members/:userId`, `GET /communities/:id/requests`, `PATCH /communities/:id/requests/:requestId`, `GET/POST /communities/:id/invitations`, `POST /communities/invitations/:id/respond`, `GET/POST /communities/:id/messages`, `POST /communities/:id/messages/image`, `DELETE /communities/:id/messages/:messageId`, `GET /communities/:id/messages/:messageId/image` |
| Stories | `GET /stories/meta`, `GET /stories/tray`, `GET /stories/audience-options`, `POST /stories`, `GET/DELETE /stories/:id`, `POST /stories/:id/view`, `POST /stories/:id/reactions`, `POST /stories/:id/replies`, `GET /stories/:id/insights`, `GET /stories/:id/media` |
| Notifications | `GET /notifications`, `PATCH /notifications/read`, `PATCH /notifications/:id/read` |
| Safety | `POST /reports`, `GET/POST/DELETE /blocks`, `DELETE /account` |
| Subscriptions | `GET /subscriptions/plans`, `GET /subscriptions/me`, `POST /subscriptions/interest` |
| Admin | `GET /admin/stats`, `GET /admin/users`, `GET /admin/users/:id`, `GET /admin/reports`, `PATCH /admin/reports/:id`, `GET /admin/photos`, `PATCH /admin/photos/:userId/:photoId`, `PATCH /admin/users/:id/status`, `PATCH /admin/users/:id/verification`, `PATCH /admin/users/:id/plan` |

`GET /api/health` reports service status, database state, SMS mode, and that payments are intentionally disabled.

---

## Data model

- **User** - phone, role, status, verification times, onboarding state, membership counters, token version, activity timestamps.
- **Profile** - identity, location, faith, education, work, intentions, interests, lifestyle, photos with moderation state, preferences, visibility, verification.
- **Like** - one directional like, Super Like, or pass, with a viewed flag.
- **Match** - a unique pair key, participants, active/unmatched state, seen markers, conversation reference.
- **Conversation** - match reference, participants, active state, last-message summary, per-user read state.
- **Message** - conversation, sender, text or image, read receipts, moderation flag, timestamps.
- **Streak** - one per conversation: participants, current and longest counts, current-run start and last-completed Lagos day, milestones already celebrated in the run, and daily nudge/warning/expiry deduplication keys.
- **StreakActivity** - one unique contribution per conversation, member and Lagos day, with the interaction kind (`text`, `image`, `photo_challenge`), server timestamp, message reference and challenge prompt.
- **Notification** - recipient, actor, type, title, body, link, read time.
- **Report** - reporter, target user/message/photo, reason, details, status, review notes and action.
- **Subscription** - plan, status, price, interval, provider reference, features, start and expiry.
- **OtpVerification** - hashed code, purpose, expiry, attempts, resend time, request metadata.
- **Block** - blocker and blocked pair.
- **Community** - name, slug, description, category, visibility, avatar/cover, tags, rules, location, owner, member and message counters, last message summary, activity, featured/status flags, and member-invite/chat settings.
- **CommunityMember** - community, user, role (`owner`, `admin`, `moderator`, `member`), active/banned status, join date, inviter, last-read time, and temporary mute state.
- **CommunityJoinRequest** - community, user, optional note, pending/approved/rejected/cancelled state, and reviewer metadata.
- **CommunityInvitation** - community, inviter, invitee, optional message, pending/accepted/declined/revoked/expired state, response time and 30-day expiry.
- **CommunityMessage** - community, sender, text or private image metadata, hidden/moderation state, and timestamps.
- **CommunityStreak** - one per community: enabled flag, qualifying activity kinds, member-count or percentage threshold, daily-notification flag, current and longest counts, current-run start and last-completed Lagos day, milestones celebrated in the run, reminder/expiry deduplication keys.
- **CommunityStreakActivity** - one unique participation row per community, member and Africa/Lagos day, with the qualifying kinds (`check_in`, `discussion`, `photo_challenge`, `group_challenge`, `appreciation`), first/last activity times and timestamps.
- **Story** - owner, private media metadata, caption, overlays, audience (matches, communities, users), view/reaction/reply counters, and creation/expiry times.
- **StoryView** - one unique view per viewer and story, with the first view time.
- **StoryReaction** - one emoji reaction per viewer and story, replaceable before expiry.
- **StoryReply** - a private text reply from a viewer, visible only in the owner's insights.

---

## Security and privacy notes

- Passwords do not exist. Authentication is OTP-only so there is no password database to leak.
- OTP codes are stored hashed with a server-side pepper, expire, are single-use, and are invalidated after too many wrong attempts.
- JWT secrets, OTP pepper length, Mongo connectivity, and a real SMS provider are validated at production boot. `DEV_MOCK_OTP` and the mock provider are rejected in production.
- All member, admin, and socket routes re-check authentication and account status. Admin routes additionally require the `admin` role.
- Phone numbers are never included in public profile serialization. Only the signed-in member sees their own phone.
- Helmet, an explicit CORS allow-list, Mongo operator sanitization, body limits, API-wide rate limits, and stricter auth limits are enabled.
- Uploads are type-checked, size-limited, and re-encoded through Sharp. Production can require manual approval before a photo appears.
- Reports, blocks, suspensions, bans, deletion, and logout-all are implemented server-side, not just hidden in the UI.
- Community access is enforced server-side, not by hiding UI. Discovery may show a private community's public metadata, but its member list, requests, invitations, messages and media return `403` without active membership. Leaving or being removed revokes access immediately.
- Community chat photos and story media are never served from the public upload tree. They are delivered by authenticated, permission-checked API routes, and `/uploads/private` is explicitly blocked with a `404`.
- Story access is enforced on every read and media request, not just in the UI. Specific viewers must remain matched or share a community; community audiences require active membership on both sides; blocked pairs are excluded. Unauthorized requests return `404`.
- Streak summaries and activities are only returned through the same active-match, active-conversation, non-blocked check as the conversation itself. A member cannot read or extend another pair's streak, and the daily activity ledger is never exposed publicly.
- Community streak settings, progress, leaderboards and activity rows require active membership; only owners and administrators can change the configuration. Participation is counted only from active members, one row per member and Lagos day, and all completion or expiry decisions happen on the server.
- The community owner cannot be demoted or removed through member management. Only the owner can appoint administrators/moderators or transfer ownership, and banned members cannot rejoin.
- Uploaded files are served from the API origin with `nosniff` and an explicit cross-origin resource policy.

### Upload storage in production

The development setup stores images on the local disk under `server/uploads` and serves them from `/uploads`. This is suitable for a single development or preview instance. For production:

1. Put uploads on a persistent volume or, preferably, private object storage (S3, Cloudflare R2, Backblaze B2) behind signed URLs or a CDN.
2. Keep originals private and serve only the processed WebP derivatives needed by the UI.
3. Keep community chat images and story media in a private bucket and continue delivering them through an authenticated membership or audience check (or short-lived signed URLs). Never place them on a public CDN path.
4. Retain the moderation queue. Auto-approval is a development convenience and is off by default in production.
5. Back up the storage bucket or volume separately from MongoDB. Rejected photos are deleted by the server.

---

## Production checklist

1. Set `NODE_ENV=production`, a real `MONGODB_URI`, strong `JWT_SECRET` and `OTP_PEPPER` values, and the exact public `CLIENT_URL`.
2. Choose `SMS_PROVIDER=termii` or `africastalking` and provide working credentials and an approved sender ID. Test delivery to a real Nigerian number before launch.
3. Set `AUTO_APPROVE_UPLOADS=false`, `SEED_ON_START=false`, and `ALLOW_PROD_SEED=false`.
4. Run `npm run build` and serve the generated `client/dist` through the API or a static host.
5. Terminate TLS at a reverse proxy or platform load balancer and forward `X-Forwarded-*` headers. The API already trusts one proxy hop in production.
6. Put MongoDB, uploads, and logs on managed or backed-up infrastructure. Keep community chat media in private storage and preserve the membership check when moving from local disk to object storage. Run more than one API instance only after adding a shared Socket.IO adapter (for example Redis) and shared upload storage.
7. Add real Paystack checkout and webhook verification before accepting money. Nothing in this repository charges a card today.
8. Configure uptime checks against `/api/health` and alert on database or SMS failures.

---

## Deliberate limitations

- **Payments are not live.** Gold and Premium collect launch-list interest as pending subscriptions. This is intentional so the product never fakes a successful payment.
- **SMS is mocked in development.** Real delivery requires provider credentials and production mode.
- **There is no public social feed.** Communities expose discovery metadata only; chats, members, invitations, requests and media stay inside the community. Stories are always audience-scoped and never appear in a global feed. This is intentional.
- **Story video is not transcoded.** Uploads must already be in a browser-playable MP4, WebM, MOV or M4V container, and duration is checked on the client with an optional server-side `durationMs` value. A production deployment handling arbitrary devices should add a transcoding worker.
- **Photos and story media use local disk storage.** A multi-instance production deployment should move to object storage.
- **Socket.IO uses the default in-memory adapter.** Horizontal scaling needs a shared adapter.
- **There is no email or social login.** The product is deliberately phone-first for the Nigerian market.

---

## Verification

```bash
npm run build
curl http://localhost:5000/api/health
```

The health response should report `status: ok`, a connected database, a clearly labeled SMS mode, and `payments.enabled: false`.

For a quick Communities check, sign in as Kemi and open `/communities`. The seeded state should show six circles, three joined communities and two invitations. The Supper Club owner view should expose the private chat, member directory and management console with two pending join requests. Opening **Faith & Purpose Circle** as a non-member should show the request-to-join gate without member content. Community chat images should load only for active members, and a direct request to `/uploads/private/...` should return `404`.

For a quick Stories check, sign in as Kemi and open `/stories`. Create an image or record a short video, add a caption and overlay, choose **All my matches**, and share. The viewer should show the progress bar, owner insights, reactions and the delete action. A story shared only with a specific viewer should be absent from everyone else's tray, and its media URL should return `404` for an unauthorized account. A direct request to `/uploads/private/stories/...` should also return `404`.

For a quick Streak check, sign in as Kemi and open `/messages`. Emeka's conversation should show a `6` flame and a "needs a check-in" strip; Tunde's should show a safe `3`-day streak. Send Emeka a message: the streak should become `7`, a milestone celebration should appear, and both accounts should receive a milestone notification. Sending another message on the same day must not increase the count. Open the streak panel to see the longest count, seven-day reciprocal track, milestone ladder and today's photo prompt. A challenge photo from Kemi should mark her challenge complete without adding a second day.

For a quick Community streak check, sign in as Kemi and open **The Lagos Supper Club**, then the **Streak** tab. The seeded state should show a `5`-day flame, longest `9`, 5 of 8 members participating today and a populated leaderboard. Open **Tech Naija Builders** and its **Streak** tab: the flame should be `3` and at risk, with 2 of 7 members participating and 4 needed. Kemi is already counted there, so sending another message or photo must not add a second participation day; only a distinct active member can move the count. As the Supper Club owner, open **Manage → Settings** to change qualifying activities, the percentage or count threshold, and daily reminders. A regular member should not be able to change those settings, and a non-member should not receive the streak panel or leaderboard at all.

Demo data is intentionally realistic but fictional. The people, conversations, and reports exist only to exercise the product locally.
