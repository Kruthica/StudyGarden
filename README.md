# StudyGarden

[![StudyGarden checks](https://github.com/Kruthica/StudyGarden/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/Kruthica/StudyGarden/actions/workflows/checks.yml)

> *Study together, grow together.*

StudyGarden is a calm, sketchbook-inspired focus timer for college students. Finish focus sessions to grow hand-drawn plants in your personal garden—solo as a guest or synced with an account—or join a live study room with friends via Supabase.

**[Try the live demo](https://studygarden-inky.vercel.app/)** · [Find a starter issue](https://github.com/Kruthica/StudyGarden/issues?q=is%3Aissue+is%3Aopen+label%3Awoc-2027+label%3A%22good+first+issue%22+no%3Aassignee) · [Contribution guide](CONTRIBUTING.md)

Choose **Continue as guest → Study Solo → 10 sec test → Start Focus** to grow your first plant. The demo saves your garden in this browser. Sign-in and shared rooms require a separate Supabase setup.

---

## Contribute to StudyGarden

**Elite Coders Winter of Code 2027** contributions start **January 16, 2027**.
Project admin [@Kruthica](https://github.com/Kruthica) maintains the
[event milestone](https://github.com/Kruthica/StudyGarden/milestone/1).

- [Browse all woc-2027 issues](https://github.com/Kruthica/StudyGarden/issues?q=is%3Aissue+is%3Aopen+label%3Awoc-2027).
- [Read the contribution guide](CONTRIBUTING.md) for assignment, setup, checks and pull requests.
- Review the [Code of Conduct](CODE_OF_CONDUCT.md) and [security reporting instructions](SECURITY.md).

## Features

### Welcome, Auth & Mode Selection
- **Welcome screen**: Choose **Continue as guest** or **Sign in** (Email Magic Link or Google OAuth).
- **First sign-in onboarding**: Asks only for a display name and a plant avatar.
- **Guest garden migration**: On login, offers to move any plants grown as a guest into your synced account.
- **Account lifecycle**: Persistent sessions, sign out, permanent account deletion (`delete_own_account` RPC), and clear messages for expired links or failed sign-ins.
- **Mode selection**: Switch freely between **Study Solo** and **Study Together**.

### Study Solo (Guests & Signed-In Users)
- **Focus timer**: 25-minute default + **10 sec test** mode, start/pause/resume/give up, background-tab accurate (`Date.now()`), and persists across refresh.
- **Live plant growth**: Sprout (`0–49%`), half-grown (`50–99%`), full bloom (`100%`). Giving up leaves a sprout.
- **Garden, Streak & History**: Click any plant to inspect its date and length; track current streak, best streak, and session history. Guest data stays in `localStorage`; signed-in data syncs via Supabase.

### Study Together (Sign-In Required)
- **Rooms (up to 10 members)**: Create a room with a name or join via invite link (`?room=123456`) or 6-digit code. Guests opening an invite link are prompted to sign in and returned directly to that room.
- **Synchronized group timer**: Host starts the shared timer; late joiners automatically see exact remaining time using server UTC offset.
- **Live member presence**: Shows each member's avatar and live status (**Studying**, **On break**, **Away**).
- **Shared garden & independent early leave**: Completed sessions add each participating member's plant to the shared room garden and count toward their own streak. Leaving a session early plants a sprout only for that member without interrupting the group timer.
- **Host & member controls**: Members can leave anytime; if the host leaves, host role transfers automatically to the next member. Hosts can remove members and reset the 6-digit invite code.

---

## Setup & Running Locally

### 1. Install and run (Guest Solo mode works immediately)

Use Node.js 24 with npm. Guest Solo needs no account or environment variables.

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

### 2. Enable Sign-In, Cloud Sync & Study Together (Supabase)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard and run the entire contents of `supabase/schema.sql`.
3. In **Authentication → URL Configuration**, add your local/production URL (e.g., `http://localhost:5173/**`) to **Redirect URLs**.
4. *(Optional)* In **Authentication → Providers**, enable **Google** if you want Google sign-in alongside Email Magic Links:
   - In Google Cloud Console (**APIs & Services → Credentials → OAuth client ID → Web application**), add `https://<your-project-ref>.supabase.co/auth/v1/callback` under **Authorized redirect URIs**.
   - Paste the Google **Client ID** and **Client Secret** into **Authentication → Providers → Google** in Supabase and save.
5. Copy `.env.example` to `.env` and fill in your project URL and anon key:

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

6. Restart `npm run dev`.

---

## Customizing Plants & Music

- **Plant SVGs**: Located in `public/plants/` as `<type>-{sprout,half,full}.svg`. Add new plant types in `src/config/plants.js`.
- **Lo-Fi Music**: Place your royalty-free MP3 at `public/audio/lofi-study.mp3` (or update `src/config/audio.js`).

---

## Tests and production build

Run `npm test` for the Node.js test suite. The tests run locally without a Supabase account. Use the following commands to build and preview the production app.

```bash
npm run build
npm run preview
```

---

## Manual Test Checklist

### Solo & Guest Mode (No Account Needed)
- [ ] **Welcome & Guest Flow**: Click `Continue as guest` -> `Study Solo`.
- [ ] **10-Second Growth & Completion**: Run `10 sec test`, confirm `Sprout` -> `Growing` (at 5s) -> `Full bloom` in Your Garden and `1 day` current streak.
- [ ] **Pause, Refresh & Corrupted Storage**: Pause mid-session, refresh, confirm timer + garden persist. Set `studygarden_garden_v1` to `{bad-json`, reload, confirm clean recovery.
- [ ] **Give Up**: Start a session, click `Give Up`, verify a `Sprout` appears in the garden and history without incrementing the completed streak.
- [ ] **Music Player**: Confirm no autoplay on load and working volume persistence.

### Auth, Onboarding & Migration
- [ ] **First Sign-In**: Sign in via Magic Link or Google; verify onboarding asks only for display name and plant avatar.
- [ ] **Guest Garden Migration**: If guest plants existed, verify the prompt offers to move them into your account and syncs them.
- [ ] **Expired Link**: Open `http://localhost:5173/?error=access_denied&error_code=otp_expired` and confirm a friendly expired-link message appears.
- [ ] **Sign Out & Delete Account**: Test Sign Out (session ends cleanly) and Delete Account (confirmation prompt -> account & profile deleted).

### Study Together (Two Different Browsers)
- [ ] **Create & Invite**: User A (Browser 1) creates a room and copies the invite link (`/?room=XXXXXX`).
- [ ] **Guest Invite Redirect**: User B (Browser 2, not signed in) opens the invite link, signs in, completes onboarding if new, and automatically lands in User A's room.
- [ ] **Synced Group Timer & Late Joiner**: Host starts `10 sec test`; Browser 2 sees the same countdown (and if joining 4s late, sees ~`00:06` remaining).
- [ ] **Shared Garden & Streak**: When the timer reaches `00:00`, both users' avatar plants appear in Shared Room Garden and count toward each user's personal streak.
- [ ] **Early Leave Isolation**: Start another session; User B clicks `Leave session early`. Verify User B gets a sprout while User A's timer finishes normally.
- [ ] **Host Transfer, Kick & Code Reset**: Host resets invite code (old code stops working), removes a member, and leaves room (host role transfers to another member).

## License

StudyGarden is available under the [MIT License](LICENSE).
