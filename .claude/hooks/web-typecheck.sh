#!/bin/bash
# PostToolUse hook (Edit/Write): after Claude edits a file in web/ or shared/, run the web typecheck.
# Take the path of the edited file out of the JSON on stdin.
file=$(jq -r '.tool_input.file_path // ""')

# Only files inside web/ and shared/ (the web app uses its types) matter; for any other file, do nothing.
case "$file" in
  "$CLAUDE_PROJECT_DIR"/web/*|"$CLAUDE_PROJECT_DIR"/shared/*) ;;
  *) exit 0 ;;
esac

# Run the typecheck from the web folder and keep all its output.
cd "$CLAUDE_PROJECT_DIR/web" || exit 0
if ! output=$(npm run --silent typecheck 2>&1); then
  # Failed: exit code 2 sends the errors (stderr) to Claude so it can fix them.
  echo "Web typecheck failed after editing $file:" >&2
  echo "$output" >&2
  exit 2
fi

# Typecheck passed: stay quiet.
exit 0
