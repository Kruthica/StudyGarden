# Contributing to StudyGarden

You can work on the timer, garden, history, accessibility and documentation without a Supabase account. Please follow our [Code of Conduct](CODE_OF_CONDUCT.md). For sensitive reports, use [SECURITY.md](SECURITY.md).

## Choose an issue

**Elite Coders Winter of Code 2027** contributions start **January 16, 2027**. You can explore the app and set up your fork ahead of time. Follow the organizers’ rules for participation and eligibility.

1. Browse [unassigned event issues](https://github.com/Kruthica/StudyGarden/issues?q=is%3Aopen+is%3Aissue+label%3Awoc-2027+no%3Aassignee). New to the project? Look for **good first issue**. **Help wanted** tasks may involve several components or more testing.
2. From the start date, comment on an open task with a short plan. For example, “I’d like to take this. I’ll check the volume label with the arrow keys and verify the saved value after reload.”
3. Wait for assignment by [@Kruthica](https://github.com/Kruthica) before working on an event task. If you get stuck or need to step away, leave a comment so someone can help or take over.

For a new idea or bug, [search existing issues](https://github.com/Kruthica/StudyGarden/issues) first. Use the issue forms to describe the problem and discuss scope before making a large change. Maintainers apply the event label.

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
- **Optional features** — For sign-in or room work, follow the [README setup](README.md) using a separate development Supabase project. Treat every `VITE_` variable as public. Never include a service role key, private tokens, real invite links or user data in a change or screenshot.
- **Audio** — The MP3 is optional. See [local audio setup](public/audio/README.md). Keep local recordings out of commits.

## Check your change

- Run `npm run build` and the relevant [manual checks](README.md#manual-test-checklist). Use a fresh browser profile for tests that alter storage. Report any checks you could not run.
- For UI changes, try a narrow screen and keyboard navigation. Include a screenshot or a short description of the before and after behavior.
- For new Node tests, run `node --test` and check that the intended tests actually ran. There is no `npm test` script.
- Match the existing React and JavaScript style. Keep the diff focused and explain any new dependencies. Run `git diff --check` and review `git status` before committing.

## Open a pull request

Stage only your intended files, commit with a descriptive message and push your branch with `git push -u origin HEAD`. Open a pull request against **Kruthica/StudyGarden → main**. Write `Closes #123` using the actual issue number, explain the change, and include your test results. Push review fixes to the same branch.

Only submit work you have permission to share under the [MIT License](LICENSE). Credit any third-party material and include its applicable license terms.
