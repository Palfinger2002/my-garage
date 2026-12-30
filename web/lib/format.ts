// Display formatting. Hardcoded on purpose: hryvnia, uk-UA numbers, English units. No settings.

// currencyDisplay 'code' writes "UAH" instead of "₴".
const money = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH', currencyDisplay: 'code' });

// uk-UA can only write the unit as "км", so only the number is formatted here.
const mileage = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 });

export function formatMoney(amount: number): string {
  return money.format(amount);
}

export function formatMileage(km: number): string {
  // A no-break space, as before "UAH": the unit never wraps to the next line alone.
  return `${mileage.format(km)}\u00a0km`;
}

// "YYYY-MM-DD" from the LOCAL date parts. toISOString() would use UTC and
// give the wrong day for a few hours around midnight.
export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
