#!/bin/bash
# PreToolUse hook (Bash): stop Claude from committing, pushing or merging.
# The user makes all commits, pushes and PR merges (see CLAUDE.md).
# Claude Code sends the tool call as JSON on stdin; take the shell command out of it.
command=$(jq -r '.tool_input.command // ""')

# Does the command contain "git ... commit" or "git ... push"?
if echo "$command" | grep -Eq 'git[[:space:]].*(commit|push)'; then
  # Exit code 2 blocks the command; the text on stderr is shown to Claude.
  echo "Blocked: the user makes all commits, pushes and PR merges (see CLAUDE.md). Stop and let the user review." >&2
  exit 2
fi

# Does the command contain "gh pr merge"? (gh pr create is allowed.)
if echo "$command" | grep -Eq 'gh[[:space:]]+pr[[:space:]]+merge'; then
  echo "Blocked: the user makes all commits, pushes and PR merges (see CLAUDE.md). Merging a PR is the user's decision: leave the PR open and let the user merge it." >&2
  exit 2
fi

# Any other command is allowed.
exit 0
