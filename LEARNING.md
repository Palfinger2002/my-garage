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
