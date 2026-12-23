// How a service says no. The message is shown to the user. Services know nothing about HTTP:
// app.ts turns these errors into status codes.

// There is no such vehicle or task.
export class NotFoundError extends Error {}

// The body is invalid, or the change would break a business rule. Nothing is saved.
export class RuleError extends Error {}
