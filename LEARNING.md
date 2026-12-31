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

## 2026-12-16 - v3 web frontend in progress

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

## 2026-12-18 - Edit and delete, web structure, CI and hooks

- **What worked:** Edit and delete in the UI, the @/ alias and shared form fields, CI on every PR, main protected by CI.
- **Claude's mistakes:** Claude committed and later merged a PR on its own, because nothing forbade it.
- **My mistakes:** I forgot to merge the CI branch, so two PRs went in without checks. CLAUDE.md went stale several times.
- **What I changed:** Hooks that block git commit, git push and gh pr merge, and run typecheck and tests after every edit.
- **Lessons:** CLAUDE.md asks, hooks enforce. A stale rule in CLAUDE.md is worse than no rule, because Claude trusts it.

## 2026-12-21 - API in TypeScript, Zod and shared types, async store

- **What worked:** The same 318 tests passed after the move to TypeScript; I proved it by comparing test names before and after.
- **Claude's mistakes:** It suggested a git reset that would have merged two commits into one.
- **What I changed:** Before switching to Zod, Claude first wrote tests that locked the exact error texts, because the old tests only checked that error was a string.
- **Lessons:** Before a refactor, lock the current behaviour with tests. Ask Claude to check, not assume: it checked how Express 5 handles async errors by running it.

## 2026-12-23 - PostgreSQL with Prisma, service layer

- **What worked:** Data survives a restart. 401 tests run on a real test database; with Docker stopped they fail, which proves it.
- **Claude's mistakes:** None serious. It found a contradiction in my CLAUDE.md (no rules in the store vs. tests that need one) and asked me instead of guessing.
- **My mistakes:** A plain npm install prisma would have installed Prisma 8, a release candidate; I pinned version 7.
- **Lessons:** Column types decide the API responses (Decimal becomes a string, a date column changes the format). Two requests at once can break a rule; a transaction with a lock prevents it.

## 2026-12-31 - Known limitations, Playwright MCP, Server Actions, polish, deploy

- **What worked:** Pages load on the server, forms use Server Actions, the API is hidden behind the Next.js server. Live demo on Vercel, Render and Neon.
- **Claude's mistakes:** It reviewed its own code in the same session, which is not an independent review.
- **My mistakes:** The API key differed between Vercel and Render, so the live site showed only "Can't load this page".
- **What I changed:** /clear before /review-commit. Found the key problem in the Vercel logs, not on the page.
- **Lessons:** The Playwright MCP lets Claude see the UI; it found mixed units and a missing icon that no test caught. An error page says "something is wrong"; the server log says what.
