# EKORA International Matchmaking (EIM)

A complete international dating and matchmaking platform for people who are serious about building a relationship. EKORA International Matchmaking (EIM) opens straight into a secure email-first sign-in flow instead of a marketing page, then guides each member through a verified profile, thoughtful discovery, real conversations, and private interest-based communities.

The application is a two-part JavaScript project:

- `client/` - React 18, Vite, Tailwind CSS, React Router, Axios, Framer Motion, Lucide icons, React Hook Form, Socket.IO client.
- `server/` - Node.js, Express, Mongoose, JWT, Socket.IO, Sharp, Multer, Helmet, and rate limiting.

---

## What is included

### Member experience

- **Email-first authentication with on-screen verification.** Members sign in with an email address and a five-digit one-time code. Email delivery is temporarily disabled, so the code is shown on screen after the email is entered. Email addresses are trimmed, normalized to lowercase, and never shown publicly. No passwords are stored.
- **Five-digit OTP verification** with hashing, expiry, resend cooldown, rate limits, attempt limits, and duplicate prevention. The code is currently returned to the app and shown on screen; the email delivery code path (Brevo HTTPS API or SMTP) remains available for later by setting `OTP_INLINE_ONLY=false`.
- **Multi-step onboarding** covering identity, location, faith, education, work, relationship intentions (select as many as apply), interests, lifestyle, photos, and partner preferences, with progress tracking, back navigation, and draft persistence.
- **Discovery** with age, state, city, gender, religion, education, intention, and interest filters. An intention filter matches profiles that selected that goal among several. Profiles are ranked with an explainable compatibility score, and liked or passed profiles do not repeat.
- **Like and Pass** actions, mutual matching, match celebrations, and a likes inbox with received and sent tabs.
- **Real-time one-to-one messaging** for matched members only: Socket.IO delivery, typing indicators, online presence, read receipts, unread counts, timestamps, and image messages. Free accounts can send up to 5 direct messages per day; Gold and Premium messaging is unlimited.
- **Daily conversation streaks** with a flame badge, current and longest counts, reciprocal daily check-ins, milestones at 3, 7, 14, 30, 60, 100 and 365 days, daily nudges, expiry warnings and milestone celebrations.
- **Detailed profiles** with multiple moderated photos, verification badges, every selected relationship goal, editing, visibility controls, and partner preferences.
- **Notifications** for likes, matches, messages, stories, gifts, reports, and account updates.
- **Private Stories** for matches, selected friends, communities, or specific people. Photos and short videos disappear after 24 hours, with views, reactions, private replies and owner insights.
- **Safety tools** including reporting, blocking, unmatching, account deletion, community guidelines, photo moderation, and administrator suspension or banning. Email addresses are never exposed on public profiles.
- **Premium architecture** with Free, Gold, and Premium plans. Free accounts can send up to 5 direct messages per day, while Gold and Premium include unlimited messaging. Gold and Premium are presented as launch-list interest only; no fake payment is ever recorded and safety features are never paywalled.

### Communities

Communities are private, interest-based rooms inside EIM. They are not a public social feed: discovery exposes only the metadata needed to find a circle, while chats, member lists, invitations, join requests and shared photos stay behind active membership.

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

### Coins, gifts and community support

Coins are EIM's in-app gesture currency. Members can buy coin packs, keep a wallet balance, browse a gift shop, and send gifts to people and communities. The currency name, symbol and short name are configurable; gift names, icons, categories and prices come from the database, so administrators can change the catalogue without a deployment.

- **Coin wallet** with a live balance in the top bar, total purchased and spent totals, a full transaction ledger, and purchase history. Every credit and debit is a `CoinTransaction`; the wallet itself is never edited directly by a member.
- **Coin packs** priced on the server in Naira. The client sends only a pack key. Coins, amount and currency are copied from the server-side package definition, so a manipulated request cannot change what is bought.
- **Paystack checkout with server-side verification**. Checkout is initialized on the server and returns an authorization URL. When the member returns to `/wallet?reference=...`, the server verifies the reference with Paystack before crediting. The Paystack webhook also verifies the HMAC signature and re-verifies the transaction with Paystack; both paths converge on one idempotent credit. Purchases are disabled with `503 PAYMENTS_NOT_CONFIGURED` when keys are absent, and no successful payment is ever simulated in production.
- **Gift shop** with two categories: Basic (roses, hearts, bouquets, coffee, teddy bears) and Premium (diamonds, crowns, golden trophies, luxury gift boxes and animated celebration gifts). Eleven gifts are seeded as sensible defaults; the database is the source of truth once an administrator edits prices.
- **Recipients**: individual members, active matches, friends in shared communities, community administrators and communities themselves. A friend is an active co-member of a community; a community administrator must actually hold an owner/admin role in a community the sender belongs to. Blocked pairs and self-gifting are rejected.
- **Animated presentation**: gifts carry a server-defined animation (`sparkle`, `hearts`, `confetti`, `fireworks` or none). A full-screen celebration plays when a gift is sent or received, driven by socket events rather than a duplicate toast.
- **Gift history and notifications**: sent and received tabs, optional messages, coin amounts, and gift notifications that link back to the relevant history or community wall.
- **Community gift wall**: each community tab shows gifts received by the community, the coin total, the supporters and paginated history. Community gifts are announced to staff and existing members through notifications and the community socket room.
- **Server-owned safety**: prices are read from the catalogue at send time, the wallet debit is an atomic `findOneAndUpdate`, and every send carries a unique idempotency key. A repeated request returns the original gift instead of charging twice.
- **Development-only sandbox**: outside production, `PAYSTACK_SANDBOX=true` allows an explicitly labelled simulated checkout so the wallet flow can be exercised without keys. It is never available in production, and seeded wallets use honest bonus credits rather than fake Paystack purchases.

### Administrator experience

- Role-protected console with dashboard statistics, a 14-day registration chart, gender/plan/state/report-reason distributions, and moderation queues.
- Searchable member directory with profile previews, account status, verification, and plan controls.
- Report queue with evidence review, decision notes, dismissal, and optional suspension or ban.
- Photo moderation queue with approve and reject actions. Rejection removes the image from disk.
- Gift catalogue management with live gift counts, coin spend, search, category/status filters, price and sort-order editing, animation selection, and show/hide controls. The server validates every price and key.
- Report and photo rows link directly to the member record for context.

### Engineering

- Production build succeeds through Vite; server and client run together with one command.
- Input validation, Mongo operator-injection protection, Helmet security headers, CORS allow-listing, API and auth rate limits, protected routes, and role checks on every request.
- JWT bearer sessions with a `tokenVersion` field so bans, deletions, and "sign out everywhere" revoke existing sessions.
- Coin purchases and gift sends have dedicated rate limits, server-side pricing, atomic wallet updates, unique idempotency keys and HMAC-verified Paystack webhooks. Client requests never choose the coin amount or gift price.
- Local image processing with Sharp: uploads are resized, converted to WebP, and stored by purpose. Story videos are MIME- and signature-checked, with a 30 MB cap.
- Community chat images and story media are written to private storage (`server/uploads/private/community-messages` and `server/uploads/private/stories`) instead of the public upload tree. The public `/uploads` handler explicitly rejects `/uploads/private`, and both are delivered only through authenticated, permission-checked API routes.
- Rich Nigerian demo data for local development: 23 member profiles, matches, conversations, daily streak histories, likes, notifications, reports, pending photo reviews, six communities with memberships, invitations, join requests, private chats and seeded community streak histories, 23 wallets, 11 catalogue gifts, 15 seeded gifts, and community gift-wall totals.

---

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- No local MongoDB installation is needed for development. When `MONGODB_URI` is blank, the server starts a persistent embedded MongoDB under `server/data/db`.

For production you need a real MongoDB deployment and persistent object or volume storage for uploads. Email delivery is optional for now: the default `OTP_INLINE_ONLY=true` shows the 5-digit code on screen and sends nothing.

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

| Role | Email | Notes |
| --- | --- | --- |
| Member | `demo@ekora.app` | Kemi, Gold member with matches, messages and community activity |
| Administrator | `admin@ekora.app` | Trust and safety console at `/admin` |

Kemi owns **The Lagos Supper Club**, belongs to **Tech Naija Builders** and **Afrobeats & Art Collective**, and has pending invitations to **The Wellness Room** and **Books & Quiet Things**. The Supper Club also has two seeded join requests so the management screens can be exercised immediately. Kemi's demo wallet starts at 6,000 bonus coins and holds 4,740 after her three seeded gifts; the Supper Club wall already shows three community gifts worth 800 coins. The administrator account is separate from member accounts and does not appear in community membership.

In development and while `OTP_INLINE_ONLY=true`, the OTP is returned by the API and shown by the sign-in screen. No email is sent. Any other valid email address can also be used to create a fresh member account. Seeded demo accounts use `@seed.ekora.app` addresses.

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
| `OTP_MAX_PER_HOUR` | `5` | OTP requests per email per hour |
| `OTP_INLINE_ONLY` | `true` | Show the 5-digit code on screen and send no email. Set `false` when real email delivery is ready |
| `EMAIL_PROVIDER` | `mock` in development | `mock`, `brevo` or `smtp`. Used only when `OTP_INLINE_ONLY=false`; production then requires `brevo` or `smtp` |
| `DEV_MOCK_OTP` | `true` in development | Return the OTP in the API response and show it in the app. Rejected in production only when `OTP_INLINE_ONLY=false` |
| `BREVO_API_KEY` | blank | Brevo API key (required when `EMAIL_PROVIDER=brevo`). Sends over HTTPS port 443 |
| `BREVO_API_URL` | `https://api.brevo.com/v3/smtp/email` | Brevo transactional email endpoint |
| `BREVO_TIMEOUT_MS` | `12000` | Brevo API request timeout |
| `SMTP_HOST` | blank | SMTP server host, e.g. `smtp.gmail.com` (required for `smtp`) |
| `SMTP_PORT` | `587` | SMTP port. Use `465` with `SMTP_SECURE=true` for Gmail |
| `SMTP_SECURE` | `true` when port is `465` | Use implicit TLS for SMTP |
| `SMTP_USER` | blank | SMTP username or mailbox address (required for `smtp`) |
| `SMTP_PASS` | blank | SMTP password or app password (required for `smtp`) |
| `EMAIL_FROM` | `SMTP_USER` | Sender name and address, e.g. `EKORA International Matchmaking <you@gmail.com>`. Must be a Brevo-verified sender when using Brevo |
| `SEED_ON_START` | `true` in the example | Seed demo data when the database is empty |
| `AUTO_APPROVE_UPLOADS` | `true` in development | Skip manual photo review locally. Production defaults to review |
| `ADMIN_EMAILS` | `admin@ekora.app` | Comma-separated administrator email addresses |
| `DEMO_EMAIL` | `demo@ekora.app` | Demo member email used by the seed |
| `UPLOAD_DIR` | `uploads` | Upload directory, relative to `server/` |
| `ALLOW_PROD_SEED` | `false` | Required for a deliberate production reset |
| `COIN_CURRENCY_NAME` | `EIM Coins` | Display name of the in-app currency |
| `COIN_CURRENCY_SYMBOL` | `◈` | Symbol shown beside coin balances |
| `COIN_SHORT_NAME` | `coins` | Short plural used in labels |
| `PAYSTACK_ENABLED` | `true` when a secret key exists | Master switch for coin purchases |
| `PAYSTACK_DISABLED` | `false` | Emergency kill switch that overrides the keys |
| `PAYSTACK_PUBLIC_KEY` | blank | Paystack public key for client-visible payment metadata |
| `PAYSTACK_SECRET_KEY` | blank | Server-only API and webhook key. Purchases stay disabled while blank |
| `PAYSTACK_SANDBOX` | `false` | Development-only simulated checkout. Ignored in production |
| `PAYSTACK_BASE_URL` | `https://api.paystack.co` | Paystack API origin |
| `PAYSTACK_CALLBACK_URL` | `${CLIENT_URL}/wallet` | Where Paystack returns the member after checkout |
| `PAYSTACK_EMAIL_DOMAIN` | `payments.ekora.com` | Domain used for Paystack's required payment email |

Generate strong secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Client settings live in `client/.env` and are optional. By default the client calls `/api`, and Vite proxies `/api`, `/uploads`, and `/socket.io` to `http://localhost:5000`. For a separately hosted API set `VITE_API_URL` to the full URL and `VITE_SOCKET_URL` to the API origin.

---

## Project structure

```text
eim/
|-- client/
|   |-- src/
|   |   |-- api/           Axios client and grouped endpoint helpers
|   |   |-- components/    Layout, discovery, chat, communities, stories, gifts, profile, admin, and UI pieces
|   |   |-- context/       Auth, Socket, and shared app-data state
|   |   |-- hooks/
|   |   |-- pages/
|   |   |   |-- auth/      Email entry and OTP verification
|   |   |   |-- onboarding/
|   |   |   |-- app/       Discover, Stories, Matches, Likes, Messages, Communities, Gift Shop, Wallet, Profile...
|   |   |   |-- admin/     Dashboard, Users, Reports, Photos, Gift catalogue
|   |   |-- utils/
|   |   `-- App.jsx        Route tree, guards, providers, lazy loading
|   `-- vite.config.js
|-- server/
|   |-- src/
|   |   |-- config/        Environment, database
|   |   |-- controllers/   Auth, profiles, discovery, likes, matches, chat, communities, stories, admin
|   |   |-- middleware/    Auth, roles, validation, rate limits, errors
|   |   |-- models/        User, Profile, Like, Match, Message, Conversation,
|   |   |                  Notification, Report, Subscription, EmailVerification, Block,
|   |   |                  Community, CommunityMember, CommunityJoinRequest,
|   |   |                  CommunityInvitation, CommunityMessage,
|   |   |                  Story, StoryView, StoryReaction, StoryReply,
|   |   |                  Wallet, CoinPurchase, CoinTransaction, GiftCatalog, Gift
|   |   |-- routes/        REST route groups under /api
|   |   |-- services/      Email, OTP, images, compatibility, notifications, memberships, communities, stories, wallet, gifts, Paystack
|   |   |-- sockets/       Socket.IO authentication, presence, messaging and community chat events
|   |   |-- seed/          Nigerian demo profiles, relationships, communities and generated assets
|   |   |-- utils/         Tokens, serializers, email normalization, errors
|   |   `-- validators/
|   |-- uploads/           Public photo storage plus private community-message and story media
|   `-- data/              Embedded development MongoDB (gitignored)
|-- .env.example
`-- README.md
```

---

## How the core flows work

### Authentication and onboarding

1. The member enters an email address. The server trims and lowercases it and validates the format.
2. A hashed five-digit OTP is stored with an expiry, resend window, and attempt counter. While `OTP_INLINE_ONLY=true`, the code is returned to the app and shown on the verification screen. Set `OTP_INLINE_ONLY=false` to deliver it through the configured Brevo HTTPS API or SMTP transport instead.
3. Verifying a login OTP returns a full access token. Verifying a registration OTP returns a short-lived registration token.
4. The registration token is exchanged for a member account after the onboarding form and photo upload complete. Sessions are JWT bearer tokens, and every request re-checks the account status and token version.

### Discovery and matching

Discovery excludes the viewer, administrators, blocked users, inactive accounts, incomplete profiles, and anyone already liked or passed. Filters are combined with the member's preferences, and results are ranked using the compatibility service. The score explains overlapping relationship goals, location, age preference fit, faith, education, interests, and activity. Members can select more than one relationship intention, and an intention filter matches any of their selections.

A Like or Pass is stored once per direction. When the other member has already liked back, a Match and Conversation are created (or reactivated) atomically enough to survive concurrent requests. Both members receive a real-time match event and a notification. Passing removes the profile from future discovery.

### Messaging

Only members of an active match can open a conversation. Socket.IO authenticates with the same JWT, tracks presence, joins personal and conversation rooms, and blocks sends from unmatched or blocked pairs. Messages are stored before they are emitted, read receipts update per participant, and images are processed through Sharp before their URL is sent.

Free accounts can send up to 5 direct messages per Lagos calendar day across all conversations, counting both text and image messages. The sixth attempt is rejected with `403 MESSAGE_LIMIT`, and the current allowance is returned with conversation and send responses so the client can disable the composer and show an upgrade prompt. Gold and Premium members have unlimited direct messages. The limit applies only to one-to-one chats, not community chat or the AI assistant.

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

`GET /api/subscriptions/plans` describes Free, Gold, and Premium. Free includes a daily allowance of 5 direct messages; Gold and Premium include unlimited messaging and monthly profile boosts. Gold and Premium interest is recorded as a pending Subscription with `provider: none`; there is no checkout, no fake charge, and no premium-only access to safety tools. The architecture is ready for a Paystack webhook to activate a subscription once real payments are enabled.

### Coin wallet and Paystack payments

1. A wallet is created lazily the first time it is needed and holds an integer coin balance, total purchased and total spent. `GET /api/wallet` returns the wallet, the configurable currency metadata, the five coin packs and the payment status.
2. A purchase starts with `POST /api/wallet/purchases` and a package key only. The server looks up the pack in `COIN_PACKAGES`, creates a pending `CoinPurchase` with the server's coins, Naira amount and currency, then initializes a Paystack transaction. If Paystack is not configured and sandbox mode is off, the request fails with `503 PAYMENTS_NOT_CONFIGURED`; no local success is invented.
3. Paystack returns the member to `/wallet?reference=...` (or `trxref=...`). `GET /api/wallet/purchases/:reference/verify` checks that the purchase belongs to the member, returns immediately if it is already complete, otherwise verifies the reference directly with Paystack. A credit happens only when the provider confirms `status: success`, the exact reference, the exact amount in kobo and the NGN currency. A pending purchase is claimed by a conditional status change before any credit.
4. The webhook at `POST /api/payments/paystack/webhook` captures the raw request body, verifies the `x-paystack-signature` HMAC SHA-512 in constant time, then re-verifies the transaction with Paystack instead of trusting the webhook body alone. `charge.success` and `charge.failed` update the matching purchase; unknown references are ignored. Errors are returned so Paystack can retry, which is safe because crediting is idempotent.
5. Both verification paths settle through `changeWalletBalance`. A single atomic `findOneAndUpdate` checks the member, the minimum balance for a debit and the idempotency key in `appliedKeys`, then increments the balance and records the key. A unique `CoinTransaction.idempotencyKey` is the second guard. Because the development database is an embedded MongoDB instance without reliable multi-document transactions, this one-document guard plus the ledger's unique index is what makes double-clicks, concurrent requests and webhook retries safe.
6. Sandbox mode exists only outside production and only with `PAYSTACK_SANDBOX=true`. It creates a clearly marked sandbox purchase that must be completed through `POST /api/wallet/purchases/:reference/sandbox-complete`. The endpoint returns `403` in production. Seeded wallets are funded by honest `bonus` transactions, never by fabricated completed purchases.

### Gifts, recipients and community walls

1. The member catalogue is `GET /api/gifts/catalog`, which returns active gifts ordered by category and display order. Gift records copy the name, icon, category, animation and price at send time, so later catalogue edits never rewrite someone's history.
2. `POST /api/gifts` accepts a catalogue key, a recipient type, the recipient user or community, an optional message of up to 240 characters, and a client-generated idempotency key of 8-120 characters. The server scopes that key to the sender (`gift:<senderId>:<key>`), creates a pending gift, and debits the sender's wallet for the catalogue price with `gift-payment:<giftId>`.
3. Recipient rules are enforced server-side:
   - `match`: the two members must have an active match.
   - `friend`: they must share at least one active community. Friends are represented by community co-membership rather than a separate friends collection.
   - `user`: the recipient must be an active match or an active community co-member.
   - `community_admin`: the recipient must hold an owner or administrator role in a community the sender actively belongs to.
   - `community`: the sender must be an active member of that community.
   Self-gifting, blocked pairs, inactive accounts and incomplete profiles are rejected.
4. If the balance is insufficient, the pending gift is removed and the API returns `402 INSUFFICIENT_COINS`; the wallet is never allowed to go negative. A repeated key returns the original gift instead of charging again, and a retry of a pending gift resumes with the same ledger key.
5. On success the gift is marked `sent`. Individual recipients receive a `gift` notification and a `gift:received` socket event; community gifts increment the community's `giftCount` and `giftCoins`, notify the active staff except the sender, and emit `community:gift` to the community room. The recipient receives the gift itself, not extra coins.
6. `GET /api/communities/:communityId/gifts` requires active membership and returns the paginated community wall with total gifts, coins, supporter count, the top five supporters and a cursor for older entries. The UI shows the wall in the community **Gifts** tab and plays the gift animation as a celebration overlay.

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
| Communities | `GET/POST /communities`, `GET/PATCH /communities/:id`, `POST /communities/:id/join`, `POST /communities/:id/leave`, `GET /communities/:id/gifts`, `GET/PATCH /communities/:id/streak`, `POST /communities/:id/streak/check-in`, `POST /communities/:id/streak/challenge`, `POST /communities/:id/streak/appreciation`, `GET /communities/:id/members`, `PATCH/DELETE /communities/:id/members/:userId`, `GET /communities/:id/requests`, `PATCH /communities/:id/requests/:requestId`, `GET/POST /communities/:id/invitations`, `POST /communities/invitations/:id/respond`, `GET/POST /communities/:id/messages`, `POST /communities/:id/messages/image`, `DELETE /communities/:id/messages/:messageId`, `GET /communities/:id/messages/:messageId/image` |
| Wallet | `GET /wallet`, `GET /wallet/transactions`, `GET /wallet/purchases`, `POST /wallet/purchases`, `GET /wallet/purchases/:reference/verify`, `POST /wallet/purchases/:reference/sandbox-complete` |
| Gifts | `GET /gifts/catalog`, `GET /gifts/recipients`, `GET /gifts/summary`, `GET /gifts/sent`, `GET /gifts/received`, `POST /gifts` |
| Payments | `POST /payments/paystack/webhook` (HMAC-verified, no member session) |
| Stories | `GET /stories/meta`, `GET /stories/tray`, `GET /stories/audience-options`, `POST /stories`, `GET/DELETE /stories/:id`, `POST /stories/:id/view`, `POST /stories/:id/reactions`, `POST /stories/:id/replies`, `GET /stories/:id/insights`, `GET /stories/:id/media` |
| Notifications | `GET /notifications`, `PATCH /notifications/read`, `PATCH /notifications/:id/read` |
| Safety | `POST /reports`, `GET/POST/DELETE /blocks`, `DELETE /account` |
| Subscriptions | `GET /subscriptions/plans`, `GET /subscriptions/me`, `POST /subscriptions/interest` |
| Admin | `GET /admin/stats`, `GET /admin/users`, `GET /admin/users/:id`, `GET /admin/reports`, `PATCH /admin/reports/:id`, `GET /admin/photos`, `PATCH /admin/photos/:userId/:photoId`, `PATCH /admin/users/:id/status`, `PATCH /admin/users/:id/verification`, `PATCH /admin/users/:id/plan`, `GET/POST /admin/gifts`, `PATCH /admin/gifts/:giftId` |

`GET /api/health` reports service status, database state, email delivery mode, and the payment configuration (`disabled`, `sandbox` or `live-or-test-keys`) without exposing keys.

---

## Data model

- **User** - email, role, status, verification times, onboarding state, membership plan and monthly boosts, token version, activity timestamps.
- **Profile** - identity, location, faith, education, work, one or more relationship intentions, interests, lifestyle, photos with moderation state, preferences, visibility, verification.
- **Like** - one directional like or pass, with a viewed flag.
- **Match** - a unique pair key, participants, active/unmatched state, seen markers, conversation reference.
- **Conversation** - match reference, participants, active state, last-message summary, per-user read state.
- **Message** - conversation, sender, text or image, read receipts, moderation flag, timestamps.
- **Streak** - one per conversation: participants, current and longest counts, current-run start and last-completed Lagos day, milestones already celebrated in the run, and daily nudge/warning/expiry deduplication keys.
- **StreakActivity** - one unique contribution per conversation, member and Lagos day, with the interaction kind (`text`, `image`, `photo_challenge`), server timestamp, message reference and challenge prompt.
- **Notification** - recipient, actor, type (including `gift`), title, body, link, read time.
- **Report** - reporter, target user/message/photo, reason, details, status, review notes and action.
- **Subscription** - plan, status, price, interval, provider reference, features, start and expiry.
- **Wallet** - one per member, integer balance, total purchased, total spent, last activity, and the `appliedKeys` idempotency guard used by the atomic balance update.
- **CoinPurchase** - member, unique reference, pack key/name, server coins, Naira amount, currency, provider, sandbox flag, pending/processing/completed/failed/abandoned status, provider reference, channel, authorization URL, failure reason and verification timestamps.
- **CoinTransaction** - member, unique idempotency key, type (`purchase`, `gift_sent`, `bonus`, refunds), signed amount, balance after, description, optional purchase/gift/counterparty references and metadata.
- **GiftCatalog** - unique key, name, description, category (`basic`/`premium`), price in coins, emoji icon, animation, active flag, display order, and creator/updater references.
- **Gift** - sender, recipient type and resolved user/community/match, catalogue reference, price/name/icon/category/animation snapshot, message, sent/pending status, unique idempotency key and sent time.
- **EmailVerification** - email, hashed code, purpose, expiry, attempts, resend time, request metadata.
- **Block** - blocker and blocked pair.
- **Community** - name, slug, description, category, visibility, avatar/cover, tags, rules, location, owner, member/message/gift counters, total gift coins, last message summary, activity, featured/status flags, and member-invite/chat settings.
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
- JWT secrets, OTP pepper length, and Mongo connectivity are validated at production boot. `OTP_INLINE_ONLY=true` returns the 5-digit code to the app and sends no email; do not invite the public until email delivery is restored and this mode is disabled.
- All member, admin, and socket routes re-check authentication and account status. Admin routes additionally require the `admin` role.
- Email addresses are never included in public profile serialization. Only the signed-in member sees their own email.
- Helmet, an explicit CORS allow-list, Mongo operator sanitization, body limits, API-wide rate limits, and stricter auth limits are enabled.
- Uploads are type-checked, size-limited, and re-encoded through Sharp. Production can require manual approval before a photo appears.
- Reports, blocks, suspensions, bans, deletion, and logout-all are implemented server-side, not just hidden in the UI.
- Community access is enforced server-side, not by hiding UI. Discovery may show a private community's public metadata, but its member list, requests, invitations, messages and media return `403` without active membership. Leaving or being removed revokes access immediately.
- Community chat photos and story media are never served from the public upload tree. They are delivered by authenticated, permission-checked API routes, and `/uploads/private` is explicitly blocked with a `404`.
- Story access is enforced on every read and media request, not just in the UI. Specific viewers must remain matched or share a community; community audiences require active membership on both sides; blocked pairs are excluded. Unauthorized requests return `404`.
- Streak summaries and activities are only returned through the same active-match, active-conversation, non-blocked check as the conversation itself. A member cannot read or extend another pair's streak, and the daily activity ledger is never exposed publicly.
- Community streak settings, progress, leaderboards and activity rows require active membership; only owners and administrators can change the configuration. Participation is counted only from active members, one row per member and Lagos day, and all completion or expiry decisions happen on the server.
- The community owner cannot be demoted or removed through member management. Only the owner can appoint administrators/moderators or transfer ownership, and banned members cannot rejoin.
- Gift prices are read from the active database catalogue at send time. The client sends a gift key and recipient, never a price; the server also validates match, friendship, community-role and membership eligibility and rejects blocked or self transfers.
- Wallet changes use one atomic `findOneAndUpdate` that checks the debit balance and idempotency key together. A unique `CoinTransaction.idempotencyKey` backs it up, so duplicate gift requests, repeated verifications and webhook retries cannot move coins twice. A debit that would take the balance below zero is refused before any ledger row is kept.
- Coin purchases are disabled unless a Paystack secret key is configured and `PAYSTACK_ENABLED` is not false. Missing configuration returns `503`; the client cannot choose the amount, coin count or currency. The webhook route is unauthenticated by design but requires a valid HMAC SHA-512 signature over the raw body, and then re-verifies the transaction with Paystack.
- Purchase settlement independently checks the reference, amount in kobo, NGN currency and `success` status, and claims the purchase with a conditional status transition before crediting. A retry returns the completed purchase instead of adding coins again.
- Sandbox completion is impossible in production (`403`), requires `PAYSTACK_SANDBOX=true` outside production, and only applies to purchases explicitly created in sandbox mode. Seeded wallets use honest `bonus` ledger entries rather than fake purchases.
- Purchase initialization and gift sends have dedicated rate limits. Account deletion removes wallets, purchases, transactions and gifts, and decrements the affected community gift counters.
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
2. Email delivery is intentionally disabled for now: keep `OTP_INLINE_ONLY=true` (the default). The 5-digit code appears on screen and no email is sent. When you are ready to restore real email, set `OTP_INLINE_ONLY=false` and configure either Brevo (`EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, a verified `EMAIL_FROM`) or SMTP (`EMAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`). Render's free tier blocks outbound SMTP, so use Brevo's HTTPS API there.
3. Set `AUTO_APPROVE_UPLOADS=false`, `SEED_ON_START=false`, and `ALLOW_PROD_SEED=false`.
4. Run `npm run build` and serve the generated `client/dist` through the API or a static host.
5. Terminate TLS at a reverse proxy or platform load balancer and forward `X-Forwarded-*` headers. The API already trusts one proxy hop in production.
6. Put MongoDB, uploads, and logs on managed or backed-up infrastructure. Keep community chat media in private storage and preserve the membership check when moving from local disk to object storage. Run more than one API instance only after adding a shared Socket.IO adapter (for example Redis) and shared upload storage.
7. To sell coins, add Paystack test keys first, keep `PAYSTACK_ENABLED=true`, set an HTTPS `PAYSTACK_CALLBACK_URL`, and register `https://your-api.example.com/api/payments/paystack/webhook` in the Paystack dashboard. `PAYSTACK_SANDBOX` must remain `false` in production. Exercise checkout, callback verification and the webhook in Paystack test mode before switching to live keys.
8. Review `COIN_CURRENCY_NAME`, `COIN_CURRENCY_SYMBOL`, `COIN_SHORT_NAME`, the coin pack prices in `server/src/utils/constants.js`, and the gift catalogue prices in `/admin/gifts` before launch. Seeded prices are defaults, not a pricing decision.
9. Configure uptime checks against `/api/health` and alert on database, email or payment configuration failures.

---

## Deliberate limitations

- **Payments are opt-in.** Coin purchases stay disabled with `503 PAYMENTS_NOT_CONFIGURED` until Paystack keys are supplied. Gold and Premium subscriptions still collect launch-list interest only, so the product never fakes a successful payment.
- **Gifts are in-app gestures only.** Coins and gifts have no cash value, cannot be withdrawn or transferred between wallets, and have no physical fulfilment. Recipients receive the gift, notification and celebration, not extra coins.
- **Friends are community co-members.** There is no separate friend-request graph; the `friend` recipient type means an active member who shares at least one active community with the sender.
- **Email delivery is temporarily disabled.** The 5-digit code is shown on screen and no email is sent while `OTP_INLINE_ONLY=true`. This is not suitable for a public launch: anyone who knows an email address could sign in as that member. Restore Brevo or SMTP delivery before inviting real users.
- **There is no public social feed.** Communities expose discovery metadata only; chats, members, invitations, requests and media stay inside the community. Stories are always audience-scoped and never appear in a global feed. This is intentional.
- **Story video is not transcoded.** Uploads must already be in a browser-playable MP4, WebM, MOV or M4V container, and duration is checked on the client with an optional server-side `durationMs` value. A production deployment handling arbitrary devices should add a transcoding worker.
- **Photos and story media use local disk storage.** A multi-instance production deployment should move to object storage.
- **Socket.IO uses the default in-memory adapter.** Horizontal scaling needs a shared adapter.
- **There are no passwords or social logins.** The product is deliberately email-first: members sign in with an email-delivered one-time code.

---

## Verification

```bash
npm run build
curl http://localhost:5000/api/health
```

The health response should report `status: ok`, a connected database, a clearly labeled email delivery mode, and an honest payments mode: `disabled` when no Paystack key is present, `sandbox` only when explicitly enabled outside production, or `live-or-test-keys` when a key is configured. Keys are never returned.

For a quick relationship-intentions check, sign in as Kemi and open `/profile`: **Looking for** should show both **Long-term relationship** and **Marriage** as gold chips and in the details. Open `/profile/edit`, add **Meaningful friendship**, save, and confirm the profile and public profile modal show all three. Onboarding must block submission until at least one option is selected, and `PATCH /api/profile/me` with an empty `relationshipIntents` array must return `422 VALIDATION_ERROR`.

For a quick Communities check, sign in as Kemi and open `/communities`. The seeded state should show six circles, three joined communities and two invitations. The Supper Club owner view should expose the private chat, member directory and management console with two pending join requests. Opening **Faith & Purpose Circle** as a non-member should show the request-to-join gate without member content. Community chat images should load only for active members, and a direct request to `/uploads/private/...` should return `404`.

For a quick Stories check, sign in as Kemi and open `/stories`. Create an image or record a short video, add a caption and overlay, choose **All my matches**, and share. The viewer should show the progress bar, owner insights, reactions and the delete action. A story shared only with a specific viewer should be absent from everyone else's tray, and its media URL should return `404` for an unauthorized account. A direct request to `/uploads/private/stories/...` should also return `404`.

For a quick Streak check, sign in as Kemi and open `/messages`. Emeka's conversation should show a `6` flame and a "needs a check-in" strip; Tunde's should show a safe `3`-day streak. Send Emeka a message: the streak should become `7`, a milestone celebration should appear, and both accounts should receive a milestone notification. Sending another message on the same day must not increase the count. Open the streak panel to see the longest count, seven-day reciprocal track, milestone ladder and today's photo prompt. A challenge photo from Kemi should mark her challenge complete without adding a second day.

For a quick Community streak check, sign in as Kemi and open **The Lagos Supper Club**, then the **Streak** tab. The seeded state should show a `5`-day flame, longest `9`, 5 of 8 members participating today and a populated leaderboard. Open **Tech Naija Builders** and its **Streak** tab: the flame should be `3` and at risk, with 2 of 7 members participating and 4 needed. Kemi is already counted there, so sending another message or photo must not add a second participation day; only a distinct active member can move the count. As the Supper Club owner, open **Manage → Settings** to change qualifying activities, the percentage or count threshold, and daily reminders. A regular member should not be able to change those settings, and a non-member should not receive the streak panel or leaderboard at all.

For a quick coin and gift check, sign in as Kemi and open `/wallet`. The wallet should show **4,740 coins** (6,000 bonus minus three seeded gifts), total spent 1,260, three gifts sent and two received. The transaction ledger should contain one welcome bonus and three gift debits, and the purchase list should be empty. Open `/gifts`: the shop should show 11 gifts across Basic and Premium, with the cheapest rose at 10 coins. Send a rose to an active match, watch the celebration, and confirm the balance falls by exactly 10; repeating the same request key through the API must return the original gift without a second debit. Open **The Lagos Supper Club → Gifts**: the wall should show three community gifts worth 800 coins from three supporters, and Kemi should be the top supporter at 750 coins. Signed in as a Faith & Purpose member, that wall should show two gifts worth 1,750 coins. The recipient's gift history and notification should link back correctly, and a non-member (Kemi, for Faith & Purpose) must receive `403` from the gift wall endpoint. As the administrator, open `/admin/gifts`, change a price, and confirm the member shop reflects the new price after refresh.

For payments, leave the Paystack keys blank and confirm `POST /api/wallet/purchases` returns `503 PAYMENTS_NOT_CONFIGURED` rather than a fake success. To exercise the development checkout, set `PAYSTACK_SANDBOX=true` outside production, create a sandbox purchase, and complete it with the explicit sandbox action; the wallet should be credited once even if completion is retried. Never enable sandbox mode in production. With real or test Paystack keys, the callback verification and signed webhook are the only paths that credit coins.

Demo data is intentionally realistic but fictional. The people, conversations, gifts, and reports exist only to exercise the product locally.
