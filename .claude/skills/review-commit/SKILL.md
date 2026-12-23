---
name: review-commit
description: Review uncommitted changes before a commit with my six-question checklist
argument-hint: "[what this commit should do]"
disable-model-invocation: true
allowed-tools: Bash(git status *) Bash(git diff *) Bash(git log *) Bash(npm test *) Bash(npm run typecheck *)
---

Review my uncommitted changes before I commit. I'm learning, so explain simply.
Don't change any files, and don't stage, restore or commit anything. I decide.

What this commit should do: $ARGUMENTS

## Current state

!`git branch --show-current`

!`git status --short -uall`

!`git diff HEAD --stat`

## Tests

!`npm test --prefix api 2>&1 | grep -E "(tests|pass|fail) [0-9]+|✖" || true`

!`npm test --prefix web 2>&1 | grep -E "(tests|pass|fail) [0-9]+|✖" || true`

!`npm run typecheck --prefix api 2>&1 | tail -n 20 || true`

!`npm run typecheck --prefix web 2>&1 | tail -n 20 || true`

If the typecheck output shows any error, the verdict is "needs changes".

If there are no pass/fail counts above, the tests did not run: the verdict is "needs changes".

## Before answering

Read the full `git diff HEAD` and every new file. Don't judge the change by the stats alone.

## Answer these six questions

1. **Files:** Are the changed and new files the ones this commit should touch? Flag anything unexpected. If the branch is main, say so first.
2. **Size:** Does the size of the change match the task?
3. **Old tests:** Run `git diff HEAD -- api/test` and list every existing test that was changed or removed. For each one, say whether the change is justified.
4. **Tests:** Pass and fail counts from the output above. If any test failed, name it.
5. **Break it on purpose:** Pick the most important new rule. Give me the file, the exact line, what to change, and which test should fail. Don't do it yourself. If the change adds no rule, say so.
6. **Try it by hand:** One Postman request: method, URL, body and the expected response. If the API didn't change, say so.

Then list separately what you checked and what you only assume.
End with a verdict (ready to commit / needs changes) and a suggested commit message.

Reply in Ukrainian. Keep code, file names and commit messages in English.
