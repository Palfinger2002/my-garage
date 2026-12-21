# Learning notes

## 2026-12-10 - API v1: vehicles and tasks CRUD

- **What worked:** Built the backend in small steps: plan → tests → code → review → commit. After commit 3 I could create my car in Postman.
- **Claude's mistake:** The first plan added v2 logic (status transition rules, required completion fields) to v1. CLAUDE.md described `planned → in_progress → done` but didn't say v1 doesn't enforce it.
- **What I changed:** Asked for a revised plan before any code was written. In the store tests, removed a test whose name didn't match what it checked.
- **Lesson:** Read Claude's assumptions first. Break the code on purpose to see if the tests catch it.

## 2026-12-14 - API v2: business rules and cost summary

- **What worked:** Added four business rules and a cost summary. I checked every commit and changes by breaking the code on purpose.
- **Claude's mistake:** The tests deliberately avoided `0.1 + 0.2`. And after pause it didn't know, about we check commit 1, because only see its own conversation.
- **What I changed:** I wrote the v2 scope in CLAUDE.md, but after long discussion use - `/compact` and `--continue`.
- **Lesson:** Method `PATCH` send request the wrong URl and return status `200`, but changed nothing, because unknown fields are ignored. A silent success can be more dangerous than an error.

## 2026-12-14 - Create Skill for review

- **What worked** Created the `/review-commit` skill, so one ommand now runs the whole pre-commit check.
- **Tools need checking too** `review-commit` found mistakes in the instructions I was given (`tail -8, git diff` without `HEAD`). Then I broke the code on purpose to make sure it reports failing tests.
- **Lesson** The editor can change more than I do. Format on save rewrote a whole file, so a one-line change became a huge dif

## 2026-12-16 - v3 web frontend (in progress)

- **What worked:** Planned with Opus, built with Sonnet. Six of nine commits done; the garage and vehicle pages work in the browser.
- **My decision:** Switched the frontend from JavaScript to TypeScript. The compiler checks Claude's code on every line.
- **Claude's mistakes:**
  - The plan had actualCost in the add-task form, where it would never count.
  - An approved plan didn't mean matching code: the no-break spaces ended up invisible in the tests.
  - Claude's git fix (`git reset --soft`) would have merged two commits into one.
- **What I changed:** Named files in `git add` instead of whole folders. Made /review-commit fail on type errors. Ignored the AGENTS.md file that next dev generates.
- **Lessons:**
  - When Claude says "I didn't test this", test it yourself. It usually takes seconds.
  - Closing the laptop pauses Claude Code. After a power cut, `claude --continue` brings the conversation back.
  - Text from packages (like AGENTS.md) is data, not my instructions.

  ## 2026-12-18 - v3 done, edit/delete, structure, CI and hooks

- **What worked:** Finished v3, added edit and delete, reorganised the web folders and added CI. I now write prompts to Claude myself.
- **Claude's mistakes:**
  - Claude committed on its own, because CLAUDE.md didn't say who commits.
  - Clearing a field in an edit form would have silently kept the old value. We caught it in the plan.
- **My mistakes:**
  - I forgot to merge the CI branch, so two PRs went in without checks.
  - CLAUDE.md went stale four times.
- **What I changed:**
  - Added a hook that blocks commits and hooks that check types and tests after every edit.
  - Protected main so a red CI blocks the merge.
  - Added a rule to update "Current version" after every merge.
- **Lessons:**
  - CLAUDE.md asks, hooks enforce.
  - A stale rule in CLAUDE.md is worse than no rule, because Claude trusts it.
  - In plan mode, ask Claude to ask me questions first.
