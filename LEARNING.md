## Learning notes

## API v1: vehicles and tasks CRUD

- **What worked:** Built the backend in small steps: plan → tests → code → review → commit. After commit 3 I could create my car in Postman.
- **Claude's mistake:** The first plan added v2 logic (status transition rules, required completion fields) to v1. CLAUDE.md described `planned → in_progress → done` but didn't say v1 doesn't enforce it.
- **What I changed:** Asked for a revised plan before any code was written. In the store tests, removed a test whose name didn't match what it checked.
- **Lesson:** Read Claude's assumptions first. Break the code on purpose to see if the tests catch it.
