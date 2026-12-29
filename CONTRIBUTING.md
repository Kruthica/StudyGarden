# Contributing to StudyGarden

You can work on the timer, garden, history, accessibility and documentation without a Supabase account. Please follow our [Code of Conduct](CODE_OF_CONDUCT.md). For sensitive reports, use [SECURITY.md](SECURITY.md).

Try the [live demo](https://studygarden-inky.vercel.app/) before installing anything. Use the 10-second timer to see a session from start to finish. You can compare the published app with your local changes in separate tabs.

## Choose an issue

**Elite Coders Winter of Code 2027** contributions start **January 16, 2027**. You can explore the app and set up your fork ahead of time. Follow the organizers’ rules for participation and eligibility.

1. Browse [unassigned event issues](https://github.com/Kruthica/StudyGarden/issues?q=is%3Aopen+is%3Aissue+label%3Awoc-2027+no%3Aassignee). New to the project? Look for **good first issue**. **Help wanted** tasks may involve several components or more testing.
2. From the start date, comment on an open task with a short plan. For example, “I’d like to take this. I’ll check the volume label with the arrow keys and verify the saved value after reload.”
3. Wait for assignment by [@Kruthica](https://github.com/Kruthica) before working on an event task. If you get stuck or need to step away, leave a comment so someone can help or take over.

For a new idea or bug, [search existing issues](https://github.com/Kruthica/StudyGarden/issues) first. Use the [issue forms](https://github.com/Kruthica/StudyGarden/issues/new/choose) to describe the problem and discuss scope before making a large change. Maintainers apply the event label.

## Run your fork

Install Git and Node.js 24 with npm. [Fork StudyGarden](https://github.com/Kruthica/StudyGarden/fork), replace `YOUR-USERNAME` with your GitHub username, and choose a branch name for your issue.

```sh
git clone https://github.com/YOUR-USERNAME/StudyGarden.git
cd StudyGarden
git remote add upstream https://github.com/Kruthica/StudyGarden.git
git switch -c docs/plant-preview
npm ci
npm run dev
```

Open the URL printed by Vite. Choose **Continue as guest → Study Solo → 10 sec test → Start Focus**. After ten seconds, look for one new full bloom in **Your Garden** and a completed session in **Streak & History**.

- **App structure** — UI lives in `src/components/`, styles in `src/styles/`, helpers in `src/utils/`, and plant illustrations in `public/plants/`.
- **Optional features** — For sign-in or room work, follow [Run StudyGarden with your own Supabase project](docs/supabase.md). Treat every `VITE_` variable as public. Never include a service role key, private tokens, real invite links or user data in a change or screenshot.
- **Audio** — The MP3 is optional. See [local audio setup](public/audio/README.md). Keep local recordings out of commits.

## Setup help

- **Wrong Node version** — Check `node -v`. If you use nvm, run `nvm install` and `nvm use` from the checkout. The [.nvmrc](.nvmrc) file selects the same Node version as CI.
- **Vite opens a different port** — Use the address printed in your terminal. Update the redirect URL in your own Supabase project if you are testing sign-in.
- **Missing audio or sign-in configuration** — Guest Solo works without either. For sign-in problems, see [Supabase troubleshooting](docs/supabase.md#troubleshooting).
- **Still stuck?** [Ask for setup help](https://github.com/Kruthica/StudyGarden/issues/new?template=question.yml). Share the failing step and a redacted error message.

## Check your change

GitHub Actions installs dependencies, runs the tests and builds the app on pull requests into `main` and on pushes to `main`. If a check fails, open **Checks** in your pull request and expand the failed step to see the error. Vercel publishes the live demo from `main`.

To run the checks locally after `npm ci`, use these commands from the project root.

```sh
npm test
npm run build
```

- Run the relevant [manual checks](README.md#manual-test-checklist). Use a fresh browser profile for tests that alter storage. Report any checks you could not run.
- For UI changes, try a narrow screen and keyboard navigation. Include a screenshot or a short description of the before and after behavior.
- Add tests as `test/*.test.js` using Node’s built-in test runner. See [the storage tests](test/storage.test.js) for examples. To run a single file, use `node --test test/storage.test.js`.
- Match the existing React and JavaScript style. Keep the diff focused and explain any new dependencies. Run `git diff --check` and review `git status` before committing.

## Open a pull request

Stage only your intended files, commit with a descriptive message and push your branch with `git push -u origin HEAD`. Open a pull request against **Kruthica/StudyGarden → main**. Write `Closes #123` using the actual issue number, explain the change, and include your test results. Push review fixes to the same branch.

Only submit work you have permission to share under the [MIT License](LICENSE). Credit any third-party material and include its applicable license terms.

## Start another issue

After your previous changes are committed and your working tree is clean, start a fresh branch from the latest upstream commit. Replace `fix/issue-123` with your own branch name.

```sh
git fetch upstream
git switch --no-track -c fix/issue-123 upstream/main
```
