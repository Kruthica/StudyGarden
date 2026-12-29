# StudyGarden event checklist

Project admin [@Kruthica](https://github.com/Kruthica) · [Winter of Code milestone](https://github.com/Kruthica/StudyGarden/milestone/1) · [Unassigned tasks](https://github.com/Kruthica/StudyGarden/issues?q=is%3Aissue+is%3Aopen+label%3Awoc-2027+no%3Aassignee) · [Pull requests](https://github.com/Kruthica/StudyGarden/pulls)

## Before January 16, 2027

- Check the organizer’s latest eligibility, start time and reporting instructions. Share the contribution guide and milestone with participants.
- Check that each event task has a starting file, acceptance criteria, a verification step, the milestone and `woc-2027`. Use `good first issue` for small, self-contained tasks. Use `help wanted` for broader ones.
- Check **Settings → Code security** for private vulnerability reporting. Confirm the reporting path in [SECURITY.md](../SECURITY.md) works.

## Repository settings

Use the gear next to **About** on the [repository home page](https://github.com/Kruthica/StudyGarden) for the description and topics. Use [Code security settings](https://github.com/Kruthica/StudyGarden/settings/security_analysis) for private vulnerability reporting.

Alternatively, run these commands in a terminal with GitHub CLI signed in as a repository admin with permission to change repository settings. The first command replaces the description and adds topics while preserving existing topics.

```sh
gh repo edit Kruthica/StudyGarden --description "Grow a virtual garden with every focus session. A React timer for solo study and live study rooms, built with Vite and Supabase." --add-topic react,vite,supabase,focus-timer,study-groups,woc-2027
gh api --method PUT repos/Kruthica/StudyGarden/private-vulnerability-reporting
```

Verify the description and topics on the repository home page. Confirm that the following command prints `true` before directing reporters to the private form.

```sh
gh api repos/Kruthica/StudyGarden/private-vulnerability-reporting --jq .enabled
```

## During contributions

1. Check existing comments and linked pull requests before assigning a volunteer. Confirm scope on the issue. If several people ask, point others to unassigned work.
2. If progress stalls, check in before reassigning. Record any handoff in the thread.
3. Review the linked issue and diff. Check for leaked data, unexpected dependencies and licensing concerns. Inspect workflow and install script changes before running outside code. Use a disposable environment without credentials for untrusted changes.
4. Check the build and relevant manual or automated results. Give specific feedback and thank the contributor. After merging, verify that the linked issue closed and the milestone reflects progress.
5. Follow organizer instructions for any required contribution tracking. Keep issue and PR links as evidence.
