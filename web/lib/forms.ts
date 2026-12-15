// An empty number input means "not set": return undefined so the field is left out of the request.
// uk-UA writes "12,5", so one comma is read as the decimal separator. Anything else is passed to
// Number(); text gives NaN, which the API rejects with a readable 400 (JSON.stringify turns NaN
// into null). No validation is duplicated here.
export function parseOptionalNumber(text: string): number | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  return Number(trimmed.replace(',', '.'));
}
