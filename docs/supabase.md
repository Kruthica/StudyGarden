# Run StudyGarden with your own Supabase project

**Working on the timer, plants, accessibility or docs?** Follow [Run your fork](../CONTRIBUTING.md#run-your-fork) and choose **Continue as guest → Study Solo**. Guest mode and `npm test` work without Supabase.

For sign-in, cloud sync or shared rooms, use a separate development project. You can run the app on your computer with a hosted Supabase backend. You do not need a Vercel account, Docker, a Supabase personal access token or access to the maintainer’s database.

## 1. Create a development database

1. [Create a Supabase project](https://supabase.com/dashboard/new) in your own organization. Give it a distinct name such as `studygarden-dev` and wait for it to finish provisioning. Keep the database password private.
2. Open **SQL Editor → New query** in that project. Copy the complete [supabase/schema.sql](../supabase/schema.sql) from your checkout, paste it into the editor and click **Run**. Use a fresh project because the script defines tables, functions and access policies.
3. Check **Table Editor** for `profiles`, `solo_plants`, `rooms`, `room_members` and `room_plants`. The script also sets up row-level security and Realtime for the room tables. Keep row-level security enabled.

## 2. Set the local sign-in destination

In **Authentication → URL Configuration**, save these settings for your development project.

| Setting | Value |
| --- | --- |
| Site URL | `http://localhost:5173` |
| Redirect URLs, first entry | `http://localhost:5173` |
| Redirect URLs, second entry | `http://localhost:5173/**` |

The second entry covers room invitations. If Vite uses another port, replace `5173` everywhere above. Use the same hostname in your browser and Supabase.

## 3. Connect your checkout

In the folder containing `package.json`, make a local copy of [the example file](../.env.example). If you already have `.env.local`, edit it instead of copying over it.

| Terminal | Command |
| --- | --- |
| macOS, Linux or Git Bash | `cp .env.example .env.local` |
| Windows PowerShell | `Copy-Item .env.example .env.local` |

Open **Connect** in your Supabase project to find the **Project URL** and **Publishable key**. Keys are also listed under **Project Settings → API Keys**. Replace both placeholders in `.env.local` with values from the same project.

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_KEY
```

- Use the base project URL without an API path. Keep the variable name `VITE_SUPABASE_ANON_KEY` even when using a publishable key (`sb_publishable_…`). A legacy `anon` key also works.
- Vite exposes `VITE_` values in the browser. Never put a secret key, `service_role` key, database password, OAuth client secret or personal access token there.
- Git ignores `.env.local`. Keep your project values out of `.env.example`, commits, screenshots and issue reports.

Stop any running dev server with Ctrl+C. Run `npm ci` once if you have not installed dependencies, then start the app with `npm run dev -- --port 5173 --strictPort`.

## 4. Verify sign-in and sync

1. Open `http://localhost:5173` and select **Sign in**. Click **Send link** with the field empty. A request for a valid email confirms the app detected both variables.
2. Enable the **Email** provider in Supabase Authentication. Enter your own email, request a magic link and open the latest link in the same browser profile that requested it. The default Supabase mail service restricts recipients to project team members and limits delivery. Use a team member address or configure custom SMTP for other recipients.
3. Complete your profile, finish a **10 sec test** in Study Solo and refresh. Check that the plant is still there and that your development project has a row in `solo_plants`.
4. For room changes, sign in with two test accounts in separate browser profiles pointing at the same development project. Create a room, join by invite and follow the [manual checklist](../README.md#manual-test-checklist).

### Optional Google sign-in

Create a **Web application** OAuth client in Google Cloud. Copy the callback URL shown in **Supabase → Authentication → Providers → Google** into Google’s **Authorized redirect URIs**. It usually looks like `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`. Enter the Google client ID and client secret in the Supabase Google provider settings, enable the provider and save. If your Google app is in testing, add the accounts you plan to use as test users.

### Optional deployment of your fork

Import your fork into Vercel using the Vite preset. In your Vercel project's **Settings → Environment Variables**, add the two public variables above for Production and redeploy. In your Supabase project, set **Site URL** to the deployed origin and add that origin and its `/**` redirect entry while retaining the local entries. Only allow domains you control. Do not give untrusted pull request previews access to a production backend.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| “Supabase is not configured yet” | Confirm the filename is `.env.local` beside `package.json`, both names match exactly and both values are filled in. Restart Vite. On Vercel, redeploy after saving the variables. |
| Sign-in takes you to the wrong site | Compare the browser origin and port with **Site URL** and **Redirect URLs**. Request a fresh link after saving changes. |
| No magic link arrives | Check the recipient restrictions above, your spam folder and the Supabase Auth logs. Wait before requesting another link. |
| Sign-in works but data is missing | Check that the URL and key identify the project where you ran the full SQL script. Check the tables and the error message before changing policies. |

Still stuck? [Ask for setup help](https://github.com/Kruthica/StudyGarden/issues/new?template=question.yml) with the failed step and a redacted error.
