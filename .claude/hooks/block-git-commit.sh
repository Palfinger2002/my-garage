#!/bin/bash
# PreToolUse hook (Bash): stop Claude from running git commit or git push.
# Claude Code sends the tool call as JSON on stdin; take the shell command out of it.
command=$(jq -r '.tool_input.command // ""')

# Does the command contain "git ... commit" or "git ... push"?
if echo "$command" | grep -Eq 'git[[:space:]].*(commit|push)'; then
  # Exit code 2 blocks the command; the text on stderr is shown to Claude.
  echo "Blocked: the user makes all commits and pushes (see CLAUDE.md). Stop and let the user review." >&2
  exit 2
fi

# Any other command is allowed.
exit 0
