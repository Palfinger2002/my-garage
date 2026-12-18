// An empty number input means "not set": return undefined so the field is left out of the request.
// uk-UA writes "12,5", so one comma is read as the decimal separator. Anything else is passed to
// Number(); text gives NaN, which the API rejects with a readable 400 (JSON.stringify turns NaN
// into null). No validation is duplicated here.
export function parseOptionalNumber(text: string): number | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  return Number(trimmed.replace(',', '.'));
}

// For edit forms (PATCH), where null removes an optional field. An empty input means "remove it":
// return null. Text that is not a number throws, so the form can show "<label> must be a number".
// It must not become NaN or Infinity here: JSON.stringify turns both into null, which would silently
// remove the field. The range (>= 0, year 1900..) is still left to the API.
export function parseClearableNumber(text: string, label: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const value = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(value)) throw new Error(`${label} must be a number`);
  return value;
}

// For edit forms: empty or whitespace-only text means "remove it" (null); otherwise the text, trimmed.
export function clearableText(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === '' ? null : trimmed;
}

// The value for a date input, which only holds YYYY-MM-DD. completedAt may be a full timestamp, so
// only its date part is kept; no date gives "".
export function dateInputValue(date: string | undefined): string {
  return date?.slice(0, 10) ?? '';
}
