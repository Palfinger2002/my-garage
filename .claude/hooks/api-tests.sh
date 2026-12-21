#!/bin/bash
# PostToolUse hook (Edit/Write): after Claude edits a file in api/ or shared/, run the API typecheck and tests.
# Take the path of the edited file out of the JSON on stdin.
file=$(jq -r '.tool_input.file_path // ""')

# Only files inside api/ and shared/ (the API uses its schemas) matter; for any other file, do nothing.
case "$file" in
  "$CLAUDE_PROJECT_DIR"/api/*|"$CLAUDE_PROJECT_DIR"/shared/*) ;;
  *) exit 0 ;;
esac

# Run both from the api folder and keep all their output.
cd "$CLAUDE_PROJECT_DIR/api" || exit 0

# Typecheck first: Node strips the types without checking them, so the tests can't catch type errors.
if ! output=$(npm run --silent typecheck 2>&1); then
  # Failed: exit code 2 sends the errors (stderr) to Claude so it can fix them.
  echo "API typecheck failed after editing $file:" >&2
  echo "$output" >&2
  exit 2
fi

if ! output=$(npm test --silent 2>&1); then
  echo "API tests failed after editing $file:" >&2
  echo "$output" >&2
  exit 2
fi

# Both passed: stay quiet.
exit 0
